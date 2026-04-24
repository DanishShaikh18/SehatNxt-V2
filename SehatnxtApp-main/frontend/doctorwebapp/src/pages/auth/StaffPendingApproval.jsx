import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Clock, ShieldCheck } from 'lucide-react';
import { fetchUserProfile } from '@/services/userProfile';
import { applyProfileToSession, resolveLifecycleDestination, logoutDoctorSession, LS } from '@/lib/approvalPipeline';
import { fetchClinicById } from '@/services/clinicApi';
import { getAccessToken } from '@/services/api';
import ClinicFlowTopBar from '@/components/clinic/ClinicFlowTopBar';

export default function StaffPendingApproval() {
  const navigate = useNavigate();
  const [clinicName, setClinicName] = useState('');
  const [hint, setHint] = useState(null);

  const poll = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const p = await fetchUserProfile({ force: true });
      applyProfileToSession(p);
      const cid = p.clinic_id != null ? Number(p.clinic_id) : null;
      if (Number.isFinite(cid)) {
        try {
          const c = await fetchClinicById(cid);
          setClinicName(c?.name || `Clinic #${cid}`);
        } catch {
          setClinicName(`Clinic #${cid}`);
        }
      }
      const dest = resolveLifecycleDestination();
      if (dest.to === '/dashboard') {
        navigate('/dashboard', { replace: true });
      }
    } catch (e) {
      setHint(e?.detail || e?.message || null);
    }
  }, [navigate]);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 10_000);
    return () => clearInterval(id);
  }, [poll]);

  const cid = typeof window !== 'undefined' ? localStorage.getItem(LS.clinic_id) : null;
  const appRole = typeof window !== 'undefined' ? localStorage.getItem(LS.user_role) : null;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F9FAFB] p-6 font-jakarta">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-violet-50/60 via-transparent to-transparent opacity-80" />

      <div className="z-10 w-full max-w-lg px-2">
        <div className="mb-6">
          <ClinicFlowTopBar />
        </div>

        <div className="rounded-[56px] border border-slate-100 bg-white/95 p-10 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.12)] backdrop-blur-sm md:p-12">
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-[28px] bg-violet-50 shadow-inner">
            <Building2 className="h-10 w-10 text-violet-600" />
          </div>

          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-700">
            <ShieldCheck size={14} /> Awaiting main doctor
          </div>

          <h1 className="text-3xl font-black italic tracking-tighter text-slate-950 md:text-4xl">
            Waiting for Clinic Owner Approval
          </h1>
          <p className="mt-3 text-sm font-medium leading-relaxed text-slate-500">
            {appRole === 'receptionist'
              ? 'The main doctor must activate your account before you can use the front-desk dashboard.'
              : 'Your hospital owner must activate your account before you can access the clinic dashboard.'}
          </p>

          <div className="mt-8 rounded-2xl border border-slate-100 bg-slate-50/90 px-5 py-4 text-left">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Facility</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{clinicName || (cid ? `Clinic #${cid}` : '—')}</p>
          </div>

          {hint && <p className="mt-4 text-sm text-red-600">{hint}</p>}

          <div className="mt-10 flex items-center justify-center gap-2 rounded-2xl bg-slate-950 py-4 text-[10px] font-black uppercase tracking-[0.25em] text-white">
            <Clock className="h-4 w-4 text-violet-300" />
            Checking status every 10s
          </div>

          <button
            type="button"
            onClick={() => {
              logoutDoctorSession();
              navigate('/login', { replace: true });
            }}
            className="mt-8 w-full text-center text-sm font-bold text-blue-600 hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
