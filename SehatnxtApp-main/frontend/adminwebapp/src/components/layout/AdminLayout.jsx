import { Outlet, Navigate } from 'react-router-dom';
import AdminSidebar from '@/components/layout/AdminSidebar';
import AdminNavbar from '@/components/layout/AdminNavbar';
import { useAdminAuth } from '@/hooks/useAdminAuth';

export default function AdminLayout() {
  const { isAuthed } = useAdminAuth();

  if (!isAuthed) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="admin-app-shell">
      <AdminSidebar />
      <div className="admin-main-scroll">
        <AdminNavbar />
        <main className="admin-main-inner">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
