import { useLocation } from 'react-router-dom';
import { Bell, Shield } from 'lucide-react';

function titleForPath(path) {
  if (path === '/admin' || path === '/admin/') return 'Network overview';
  if (path.startsWith('/admin/queue')) return 'Medical registry';
  if (path.startsWith('/admin/audit')) return 'Professional audit';
  if (path.startsWith('/admin/clinics')) return 'Hospital directory';
  if (path.startsWith('/admin/professionals')) return 'Verified professionals';
  return 'Administration';
}

export default function AdminNavbar() {
  const { pathname } = useLocation();
  const title = titleForPath(pathname);

  return (
    <header className="admin-topbar">
      <div className="flex min-w-0 items-center gap-3">
        <Shield className="shrink-0 text-blue-600" size={22} aria-hidden />
        <h1 className="admin-topbar-title truncate">{title}</h1>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="relative rounded-xl p-2.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white" />
        </button>
      </div>
    </header>
  );
}
