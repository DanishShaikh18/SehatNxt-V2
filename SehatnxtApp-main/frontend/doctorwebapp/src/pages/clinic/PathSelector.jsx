import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Search, ArrowRight, MapPinned, Building2, Users } from 'lucide-react';
import { useUserRole } from '@/context/UserRoleContext';
import { LS, applyProfileToSession } from '@/lib/approvalPipeline';
import ClinicFlowTopBar from '@/components/clinic/ClinicFlowTopBar';
import { fetchUserProfile } from '@/services/userProfile';
import { getAccessToken } from '@/services/api';
import { ClinicMapPreview } from '@/components/maps/ClinicMap';
import { INDIA_OVERVIEW } from '@/components/maps/mapDefaults';
import { hasGoogleMapsApiKey } from '@/lib/mapsEnv';

export default function PathSelector() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isReceptionist } = useUserRole();
  const hasClinic = typeof window !== 'undefined' && !!localStorage.getItem(LS.clinic_id);
  const [showWelcome, setShowWelcome] = useState(() => !!location.state?.fromRegister);

  useEffect(() => {
    if (!getAccessToken()) return;
    (async () => {
      try {
        const profile = await fetchUserProfile();
        applyProfileToSession(profile);
        if (profile.clinic_id != null) {
          navigate('/dashboard', { replace: true });
        }
      } catch {
        /* session cleared by interceptor */
      }
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#F9FAFB] px-4 py-8 font-jakarta md:px-8">
      <div className="mx-auto max-w-6xl">
        <ClinicFlowTopBar />

        {showWelcome && !isReceptionist && (
          <div className="mb-8 rounded-[32px] border border-emerald-200 bg-emerald-50/90 px-5 py-4 text-left shadow-[0_20px_60px_-24px_rgba(16,185,129,0.35)] md:px-8 md:py-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-700">Platform verified</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  Choose whether to register a new hospital or join an existing one.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowWelcome(false);
                  navigate('/onboarding', { replace: true, state: {} });
                }}
                className="shrink-0 rounded-2xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <header className="mb-10 text-center md:mb-14">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Clinic path</p>
          <h1 className="mt-4 text-5xl font-black italic tracking-tighter text-slate-950 md:text-6xl">
            Choose your path
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-slate-500">
            {isReceptionist
              ? 'Use the clinic code from your hospital owner to join the front desk.'
              : hasClinic
                ? 'You are already linked to a facility. Open the dashboard or join another team.'
                : 'Build a new hospital as Main Doctor, or join an existing team.'}
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-2 lg:items-stretch lg:gap-10">
          <div className="order-2 flex flex-col justify-center space-y-6 lg:order-1">
            {!isReceptionist && (
              <button
                type="button"
                onClick={() => navigate('/onboarding/create-clinic')}
                className="group rounded-[56px] border border-slate-200/90 bg-white p-10 text-left shadow-[0_40px_100px_-24px_rgba(15,23,42,0.08)] transition-all hover:border-blue-200 hover:shadow-[0_48px_120px_-28px_rgba(37,99,235,0.15)] md:p-12"
              >
                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-[22px] bg-blue-50 text-[#2563eb] shadow-inner transition-transform group-hover:scale-[1.02]">
                  <Building2 size={30} strokeWidth={2} />
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">New facility</p>
                <h2 className="mt-2 text-3xl font-black italic tracking-tighter text-slate-900 md:text-4xl">
                  Build my clinic
                </h2>
                <p className="mt-3 text-xs font-bold uppercase leading-relaxed tracking-wider text-slate-500">
                  Register a new hospital — you become the main doctor (owner). Requires platform verification.
                </p>
                <div className="mt-10 flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-[#2563eb]">
                  Start onboarding <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigate(isReceptionist ? '/onboarding/find-clinic' : '/onboarding/join-clinic')
              }
              className={`group rounded-[56px] border border-slate-100/80 p-10 text-left shadow-[0_40px_100px_-24px_rgba(15,23,42,0.12)] transition-all hover:shadow-[0_48px_120px_-28px_rgba(37,99,235,0.18)] md:p-12 ${
                isReceptionist ? 'bg-white ring-2 ring-emerald-100' : 'bg-slate-900 text-white'
              }`}
            >
              <div
                className={`mb-6 flex h-16 w-16 items-center justify-center rounded-[22px] transition-transform group-hover:scale-[1.02] ${
                  isReceptionist ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/25' : 'bg-white/10 text-white'
                }`}
              >
                <Users size={30} strokeWidth={2} />
              </div>
              <p
                className={`text-[10px] font-black uppercase tracking-[0.35em] ${
                  isReceptionist ? 'text-slate-400' : 'text-white/50'
                }`}
              >
                Existing facility
              </p>
              <h2
                className={`mt-2 text-3xl font-black italic tracking-tighter md:text-4xl ${
                  isReceptionist ? 'text-slate-900' : 'text-white'
                }`}
              >
                Join a hospital
              </h2>
              <p
                className={`mt-3 text-xs font-bold uppercase leading-relaxed tracking-wider ${
                  isReceptionist ? 'text-slate-500' : 'text-white/45'
                }`}
              >
                {isReceptionist
                  ? 'Use your invite code, then wait for the owner to approve you in Staff requests.'
                  : 'Search, apply, and wait for the main doctor to activate your access.'}
              </p>
              <div
                className={`mt-10 flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] ${
                  isReceptionist ? 'text-emerald-600' : 'text-blue-300'
                }`}
              >
                Continue <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          </div>

          <div className="order-1 min-h-[300px] lg:order-2">
            <ClinicMapPreview
              center={INDIA_OVERVIEW.center}
              zoom={INDIA_OVERVIEW.zoom}
              height={380}
              className="h-full min-h-[300px]"
            >
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-slate-900/50 via-transparent to-slate-900/10 p-6">
                <div className="flex items-start gap-3 text-white drop-shadow-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                    <MapPinned className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/90">Coverage</p>
                    <p className="mt-1 text-sm font-semibold leading-snug">
                      Search clinics by name or city on the next step.
                    </p>
                  </div>
                </div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
                  {hasGoogleMapsApiKey()
                    ? 'India overview · maps on join flow'
                    : 'Add VITE_GOOGLE_MAPS_API_KEY in doctorwebapp/.env'}
                </p>
              </div>
            </ClinicMapPreview>
          </div>
        </div>

        <p className="mt-14 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
          Sehat Nxt+ · Hospital panel
        </p>
      </div>
    </div>
  );
}
