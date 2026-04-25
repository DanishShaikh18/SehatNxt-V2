import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Settings,
  UserCircle,
  ListOrdered,
  CalendarClock,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUserRole } from '@/context/UserRoleContext';

function navItems(role, isOwner, isClinicOwner) {
  if (role === 'receptionist') {
    return [
      { label: 'Home', href: '/dashboard', icon: LayoutDashboard, end: true },
      { label: 'Queue', href: '/dashboard/queue', icon: ListOrdered },
      { label: 'Breaks', href: '/dashboard/breaks', icon: CalendarClock, match: 'breaks' },
      { label: 'Clinic', href: '/dashboard/clinic', icon: Building2, match: 'clinic' },
      { label: 'Patients', href: '/dashboard/patients', icon: Users, match: 'patients' },
    ];
  }
  const items = [{ label: 'Home', href: '/dashboard', icon: LayoutDashboard, end: true }];
  if (role === 'owner' || isClinicOwner) {
    items.push({ label: 'Queue', href: '/dashboard/queue', icon: ListOrdered });
  }
  items.push(
    { label: 'Breaks', href: '/dashboard/breaks', icon: CalendarClock, match: 'breaks' },
    { label: 'Clinic', href: '/dashboard/clinic', icon: Building2, match: 'clinic' },
    { label: 'Patients', href: '/dashboard/patients', icon: Users, match: 'patients' },
    { label: 'Profile', href: '/dashboard/profile', icon: UserCircle }
  );
  if (isOwner) {
    items.push({ label: 'Settings', href: '/dashboard/settings', icon: Settings });
  }
  return items.slice(0, 6);
}

function isActivePath(location, { href, end, match }) {
  if (match === 'breaks') return location.pathname.startsWith('/dashboard/breaks');
  if (match === 'clinic') return location.pathname === '/dashboard/clinic';
  if (match === 'patients') {
    return (
      location.pathname.startsWith('/dashboard/patients') &&
      location.pathname !== '/dashboard/patients/add'
    );
  }
  if (end) return location.pathname === '/dashboard' || location.pathname === '/dashboard/';
  return location.pathname === href || location.pathname.startsWith(`${href}/`);
}

export default function BottomNav() {
  const location = useLocation();
  const { role, isOwner, isClinicOwner } = useUserRole();
  const visible = navItems(role, isOwner, isClinicOwner);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-between border-t border-slate-200 bg-white px-2 py-3 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] md:hidden">
      {visible.map(({ label, href, icon: Icon, end, match }) => {
        const isActive = isActivePath(location, { href, end, match });

        return (
          <Link key={href + label} to={href} className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1">
            <div
              className={cn(
                'rounded-xl p-1.5 transition-all',
                isActive ? 'bg-blue-50 text-blue-600' : 'text-slate-400'
              )}
            >
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
            </div>
            <span
              className={cn(
                'truncate text-center text-[9px] font-medium',
                isActive ? 'text-blue-600' : 'text-slate-400'
              )}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
