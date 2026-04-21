import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut } from 'lucide-react';
import { LS, logoutDoctorSession } from '@/lib/approvalPipeline';

function subscribe(cb) {
  window.addEventListener('sehatnxt-session', cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener('sehatnxt-session', cb);
    window.removeEventListener('storage', cb);
  };
}

function hasClinicSnap() {
  return !!localStorage.getItem(LS.clinic_id);
}

/**
 * Log out → login, optional My dashboard when already linked to a clinic.
 */
export default function ClinicFlowTopBar({ children }) {
  const navigate = useNavigate();
  const linked = useSyncExternalStore(subscribe, hasClinicSnap, () => false);

  const goLogin = () => {
    logoutDoctorSession();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
      <button
        type="button"
        onClick={goLogin}
        className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition-colors hover:text-slate-900"
      >
        <LogOut className="h-4 w-4" />
        Log out
      </button>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        {linked && (
          <button
            type="button"
            onClick={() => navigate('/dashboard', { replace: true })}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#2563eb] px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <LayoutDashboard className="h-4 w-4" />
            My dashboard
          </button>
        )}
      </div>
    </div>
  );
}
