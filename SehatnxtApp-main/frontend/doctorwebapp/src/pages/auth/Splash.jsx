import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ClinicBrand from '../../components/brand/ClinicBrand';
import { resolveLifecycleDestination } from '../../lib/approvalPipeline';

const SPLASH_MS = 900;

export default function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    const t = window.setTimeout(() => {
      const { to, state } = resolveLifecycleDestination();
      navigate(to, { replace: true, ...(state != null ? { state } : {}) });
    }, SPLASH_MS);
    return () => window.clearTimeout(t);
  }, [navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-gradient-to-b from-slate-50 to-slate-100 px-6">
      <ClinicBrand />
      <p className="text-center text-sm font-medium text-slate-500">Doctor &amp; clinic portal</p>
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-600"
        aria-hidden
      />
    </div>
  );
}
