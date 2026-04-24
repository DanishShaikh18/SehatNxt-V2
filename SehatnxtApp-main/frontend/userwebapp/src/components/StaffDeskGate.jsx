import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useGlobalData } from '@/context/GlobalDataContext';

function deskRole(me) {
  if (!me || typeof me !== 'object') return '';
  return String(me.user_role ?? me.role ?? me.user?.role ?? '').toLowerCase();
}

export default function StaffDeskGate({ children }) {
  const { currentUser, loading } = useGlobalData();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
      </div>
    );
  }
  if (deskRole(currentUser) !== 'receptionist') {
    return <Navigate to="/" replace />;
  }
  return children;
}
