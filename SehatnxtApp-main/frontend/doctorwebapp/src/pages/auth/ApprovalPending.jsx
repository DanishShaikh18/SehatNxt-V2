import { useEffect, useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, ShieldAlert, CheckCircle2 } from 'lucide-react';
import {
  resolveLifecycleDestination,
  readUserData,
  isEmailClinicApproved,
  syncPlatformApprovalIntoSession,
  getClinicById,
  applyProfileToSession,
  logoutDoctorSession,
  LS,
} from '../../lib/approvalPipeline';
import { fetchUserProfile } from '@/services/userProfile';
import { getAccessToken } from '@/services/api';

export default function ApprovalPending() {
  const navigate = useNavigate();
  const location = useLocation();
  const stage = location.state?.stage || 'platform';
  const clinicId = localStorage.getItem(LS.clinic_id);
  const hospital = clinicId ? getClinicById(clinicId) : null;
  const [me, setMe] = useState(null);
  const [pollError, setPollError] = useState(null);

  const appRole = (me?.role || localStorage.getItem(LS.user_role) || '').toLowerCase();

  const advanceIfReady = useCallback(() => {
    const data = localStorage.getItem(LS.user_data);
    if (!data) {
      navigate('/login', { replace: true });
      return;
    }
    syncPlatformApprovalIntoSession();
    const u = readUserData();
    const email = (u.email || '').trim().toLowerCase();
    if (email && isEmailClinicApproved(email)) {
      localStorage.setItem(LS.is_clinic_approved, 'true');
    }
    const dest = resolveLifecycleDestination();
    if (dest.to !== '/approval-pending') {
      navigate(dest.to, { replace: true, state: dest.state });
    }
  }, [navigate]);

  const syncFromApiAndRoute = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const p = await fetchUserProfile({ force: true });
      setMe(p);
      setPollError(null);
      applyProfileToSession(p);

      const st = (p.status || p.raw?.status || '').toString().toLowerCase();
      const platformOk =
        p.is_platform_verified === true || st === 'approved' || st === 'active';
      if (platformOk) {
        const r = (p.role || localStorage.getItem(LS.user_role) || '').toLowerCase();
        if (r === 'receptionist') {
          navigate('/onboarding/find-clinic', { replace: true });
          return;
        }
        if (r === 'doctor' || r === 'owner') {
          navigate('/onboarding/path-selector', { replace: true });
          return;
        }
      }

      const dest = resolveLifecycleDestination();
      if (dest.to !== '/approval-pending') {
        navigate(dest.to, { replace: true, state: dest.state });
      }
    } catch {
      setPollError('Could not reach the server. Retrying on the next check.');
    }
  }, [navigate]);

  useEffect(() => {
    syncFromApiAndRoute();
    advanceIfReady();
  }, [advanceIfReady, syncFromApiAndRoute]);

  useEffect(() => {
    const id = setInterval(() => {
      void syncFromApiAndRoute();
      advanceIfReady();
    }, 10_000);
    return () => clearInterval(id);
  }, [advanceIfReady, syncFromApiAndRoute]);

  const isClinicStage = stage === 'clinic';

  const subtitle = isClinicStage
    ? hospital
      ? `Connecting you to ${hospital.name}. Your request is with the Hospital Owner (${hospital.owner}).`
      : 'Waiting for Hospital Owner approval'
    : appRole === 'receptionist'
      ? 'Sehat Nxt Admin is verifying your account before you can join a clinic with your code.'
      : 'Sehat Nxt Admin is verifying your medical license.';

  const stage1Label = 'Stage 1: Platform audit';
  const stage2Label = 'Stage 2: Clinic onboarding';

  const st = (me?.status ?? me?.raw?.status ?? '').toString().toLowerCase();
  const stage1Done = !!(
    me?.is_platform_verified ||
    st === 'approved' ||
    st === 'active'
  );
  const stage2Done = !!me?.is_clinic_approved;

  let barPct = 18;
  if (stage1Done) barPct = isClinicStage ? 52 : 100;
  if (isClinicStage && stage2Done) barPct = 100;
  if (!stage1Done) barPct = 33;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F9FAFB] p-6 text-center font-jakarta">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-50/50 via-transparent to-transparent opacity-70" />

      <div className="animate-spring-pop z-10 w-full max-w-lg rounded-[56px] border border-slate-100 bg-white/95 p-10 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.08)] backdrop-blur-sm md:p-12">
        <div className="mx-auto mb-10 flex h-24 w-24 items-center justify-center rounded-[32px] bg-blue-50 shadow-[0_30px_90px_-20px_rgba(37,99,235,0.15)]">
          <Clock className="animate-pulse text-blue-600" size={40} />
        </div>

        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-emerald-600">
          <CheckCircle2 size={14} /> Identity capsule secured
        </div>

        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Verification stream</p>
        <h1 className="mb-4 text-5xl font-[900] italic tracking-tighter text-slate-950 md:text-[84px] md:leading-[0.95]">
          Verification Pending
        </h1>

        <p className="mb-8 text-sm font-semibold leading-relaxed text-slate-500">{subtitle}</p>

        <div className="mb-6 text-left">
          <div className="mb-2 flex justify-between text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">
            <span className={stage1Done ? 'text-emerald-600' : ''}>{stage1Label}</span>
            {isClinicStage && (
              <span className={stage2Done ? 'text-emerald-600' : ''}>{stage2Label}</span>
            )}
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-slate-950 transition-[width] duration-700 ease-out"
              style={{ width: `${barPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-slate-400">
            {!stage1Done && 'Awaiting platform clearance'}
            {stage1Done && isClinicStage && !stage2Done && 'Hospital owner must approve your join'}
            {stage1Done && (!isClinicStage || stage2Done) && 'Routing updates as soon as status changes'}
          </p>
        </div>

        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <div className="flex w-full items-center justify-center gap-3 rounded-[48px] bg-slate-950 py-5 text-xs font-[900] uppercase tracking-[0.2em] text-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.12)] sm:w-auto sm:min-w-[240px]">
            <ShieldAlert size={18} className="text-blue-400" />
            Auto check • 10s
          </div>
          <button
            type="button"
            onClick={() => void syncFromApiAndRoute()}
            className="w-full rounded-[48px] border border-slate-200 bg-white py-4 text-xs font-bold uppercase tracking-[0.2em] text-slate-700 shadow-sm transition hover:bg-slate-50 sm:w-auto sm:px-8"
          >
            Refresh status now
          </button>
        </div>
        {pollError && (
          <p className="mt-4 text-[11px] font-medium text-amber-700">{pollError}</p>
        )}
        <p className="mt-4 text-[11px] font-medium text-slate-500">
          Account status from server:{' '}
          <span className="font-semibold text-slate-700">
            {me?.raw?.status ?? me?.status ?? readUserData()?.status ?? '—'}
          </span>
        </p>

        <button
          type="button"
          onClick={() => {
            logoutDoctorSession();
            navigate('/login', { replace: true });
          }}
          className="mt-10 inline-block text-sm font-bold text-blue-600 transition-transform hover:underline active:scale-95"
        >
          Back to login
        </button>

        <p className="mt-8 text-[10px] font-black uppercase tracking-[0.45em] text-slate-400">
          Sehat Nxt+ credential mesh • live verification stream
        </p>
      </div>
    </div>
  );
}
