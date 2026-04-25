import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Building2,
  UserCheck,
  LogOut,
} from 'lucide-react';
import { adminLogout } from '@/services/authService';

const menuItems = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
  { name: 'Medical registry', icon: ClipboardList, path: '/admin/queue' },
  { name: 'All clinics', icon: Building2, path: '/admin/clinics' },
  { name: 'Verified professionals', icon: UserCheck, path: '/admin/professionals' },
];

export default function AdminSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    adminLogout();
    navigate('/login', { replace: true });
  };

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-brand">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-lg font-black text-white shadow-lg shadow-blue-600/25">
            S
          </div>
          <div>
            <p className="text-sm font-black tracking-tight text-slate-950">Sehat Nxt+</p>
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Platform admin</p>
          </div>
        </div>
      </div>

      <nav className="admin-sidebar-nav">
        {menuItems.map((item) => {
          const active =
            item.path === '/admin'
              ? location.pathname === '/admin' || location.pathname === '/admin/'
              : item.path === '/admin/queue'
                ? location.pathname.startsWith('/admin/queue') || location.pathname.startsWith('/admin/audit')
                : location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`admin-nav-link ${active ? 'admin-nav-link--active' : ''}`}
            >
              <item.icon size={20} className="shrink-0 opacity-90" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="admin-sidebar-footer">
        <button type="button" onClick={handleLogout} className="admin-logout-btn">
          <LogOut size={20} />
          Log out
        </button>
      </div>
    </aside>
  );
}
