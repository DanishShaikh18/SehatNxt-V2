import { useLocation, useNavigate, Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import logo from '../../../assets/public/Sehatnxtlogo.png';
import {
  LayoutDashboard,
  Users,
  LogOut,
  Settings,
  ListOrdered,
  UserCircle,
  CalendarClock,
  Building2,
  Video,
} from 'lucide-react';
import { clearSession } from '@/lib/approvalPipeline';
import { useUserRole } from '@/context/UserRoleContext';

const IconMap = {
  LayoutDashboard,
  Users,
  Settings,
  ListOrdered,
  UserCircle,
  CalendarClock,
  Building2,
  Video,
};

function useLinkActive(to, { end, match }) {
  const { pathname } = useLocation();
  if (match === 'breaks') return pathname === '/dashboard/breaks' || pathname.startsWith('/dashboard/breaks/');
  if (match === 'clinic') return pathname === '/dashboard/clinic';
  if (match === 'online-consultations') return pathname.startsWith('/doctor/online-consultations');
  if (match === 'patients') {
    return pathname.startsWith('/dashboard/patients') && pathname !== '/dashboard/patients/add';
  }
  if (end) return pathname === '/dashboard' || pathname === '/dashboard/';
  return pathname === to || pathname.startsWith(`${to}/`);
}

function SidebarLink({ to, label, iconName, end, match }) {
  const Icon = IconMap[iconName] || LayoutDashboard;
  const active = useLinkActive(to, { end, match });

  return (
    <Link
      to={to}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all',
        active
          ? 'bg-[#2563eb] text-white shadow-sm'
          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
      )}
    >
      <Icon
        size={18}
        className={cn(
          'transition-colors',
          active ? 'text-white' : 'text-slate-300 group-hover:text-slate-500'
        )}
      />
      {label}
    </Link>
  );
}

export default function Sidebar({ className }) {
  const navigate = useNavigate();
  const { role, isClinicOwner } = useUserRole();

  const getRoleBasedMenuItems = () => {
    const queueItem = { label: 'Queue Management', to: '/dashboard/queue', icon: 'ListOrdered' };
    const breaksAndClinic = [
      { label: 'Create Break', to: '/dashboard/breaks', icon: 'CalendarClock', match: 'breaks' },
      { label: 'Clinic', to: '/dashboard/clinic', icon: 'Building2', match: 'clinic' },
    ];
    if (role === 'owner') {
      return [
        { label: 'Dashboard', to: '/dashboard', icon: 'LayoutDashboard', end: true },
        queueItem,
        ...breaksAndClinic,
        { label: 'Online Consultations', to: '/doctor/online-consultations', icon: 'Video', match: 'online-consultations' },
        { label: 'Patients', to: '/dashboard/patients', icon: 'Users', match: 'patients' },
        { label: 'Profile', to: '/dashboard/profile', icon: 'UserCircle' },
        { label: 'Settings', to: '/dashboard/settings', icon: 'Settings' },
      ];
    }
    if (role === 'doctor') {
      const base = [
        { label: 'Dashboard', to: '/dashboard', icon: 'LayoutDashboard', end: true },
        ...breaksAndClinic,
        { label: 'Online Consultations', to: '/doctor/online-consultations', icon: 'Video', match: 'online-consultations' },
        { label: 'Patients', to: '/dashboard/patients', icon: 'Users', match: 'patients' },
        { label: 'Profile', to: '/dashboard/profile', icon: 'UserCircle' },
        { label: 'Settings', to: '/dashboard/settings', icon: 'Settings' },
      ];
      if (isClinicOwner) {
        return [
          { label: 'Dashboard', to: '/dashboard', icon: 'LayoutDashboard', end: true },
          queueItem,
          ...breaksAndClinic,
          { label: 'Online Consultations', to: '/doctor/online-consultations', icon: 'Video', match: 'online-consultations' },
          { label: 'Patients', to: '/dashboard/patients', icon: 'Users', match: 'patients' },
          { label: 'Profile', to: '/dashboard/profile', icon: 'UserCircle' },
          { label: 'Settings', to: '/dashboard/settings', icon: 'Settings' },
        ];
      }
      return base;
    }
    if (role === 'receptionist') {
      return [
        { label: 'Dashboard', to: '/dashboard', icon: 'LayoutDashboard', end: true },
        { label: 'Queue Management', to: '/dashboard/queue', icon: 'ListOrdered' },
        ...breaksAndClinic,
        { label: 'Patients', to: '/dashboard/patients', icon: 'Users', match: 'patients' },
        { label: 'Profile', to: '/dashboard/profile', icon: 'UserCircle' },
      ];
    }
    return [];
  };

  const items = getRoleBasedMenuItems();
  const panelLabel = role === 'receptionist' ? 'RECEPTIONIST PANEL' : 'HOSPITAL PANEL';

  const handleLogout = () => {
    clearSession();
    window.dispatchEvent(new Event('sehatnxt-session'));
    navigate('/login');
  };

  return (
    <aside className={cn('flex h-full flex-col border-r border-slate-100 bg-white', className)}>
      <div className="flex min-h-[4.5rem] shrink-0 items-center border-b border-slate-100 px-5 py-4">
        <Link to="/dashboard" className="flex flex-col gap-1 outline-none ring-blue-200 focus-visible:ring-2">
          <img
            src={logo}
            alt="Sehat Nxt+"
            className="h-10 w-auto max-w-[220px] object-contain object-left md:h-11"
          />
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
            {panelLabel}
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 py-6">
        {items.map((item) => (
          <SidebarLink
            key={`${item.to}-${item.label}`}
            to={item.to}
            label={item.label}
            iconName={item.icon}
            end={item.end}
            match={item.match}
          />
        ))}

      </nav>

      <div className="border-t border-slate-50 p-6">
        <button
          type="button"
          onClick={handleLogout}
          className="group flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-red-500 transition-all hover:bg-red-50"
        >
          <LogOut size={18} className="text-red-400 group-hover:text-red-600" />
          Logout
        </button>
      </div>
    </aside>
  );
}
