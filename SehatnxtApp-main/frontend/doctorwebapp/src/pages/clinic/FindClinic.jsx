import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ChevronRight, KeyRound, Search } from 'lucide-react';
import { toast } from 'sonner';
import ClinicFlowTopBar from '@/components/clinic/ClinicFlowTopBar';
import { joinClinicByCodeRequest } from '@/services/clinicApi';
import { normalizeUserProfile, fetchUserProfile } from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import { getApiErrorDetail } from '@/lib/apiError';

export default function FindClinic() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const raw = code.trim();
    if (raw.length < 3) {
      toast.error('Enter the clinic code from your hospital owner.');
      return;
    }
    setBusy(true);
    try {
      const me = await joinClinicByCodeRequest({ code: raw });
      if (me && typeof me === 'object' && me.id) {
        applyProfileToSession(normalizeUserProfile(me));
      } else {
        const p = await fetchUserProfile();
        applyProfileToSession(p);
      }
      toast.success('Join request sent. Waiting for hospital owner approval.');
      navigate('/staff-pending', { replace: true });
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Invalid code or could not join clinic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] px-4 py-8 font-jakarta md:px-8">
      <div className="mx-auto max-w-xl">
        <ClinicFlowTopBar />
        <div className="mt-8 rounded-[32px] border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Search size={28} strokeWidth={2} />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Clinic selection</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Find your clinic</h1>
          <p className="mt-2 text-sm font-medium text-slate-500">
            Use your invite code to select your hospital and send a staff request to the main doctor.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Clinic invite code</span>
              <div className="relative mt-2">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={code}
                  onChange={(ev) => setCode(ev.target.value)}
                  placeholder="SHN-XXXXXX"
                  autoComplete="off"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-semibold uppercase tracking-wide text-slate-900 outline-none focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563eb] py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? 'Submitting…' : 'Join clinic'}
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          </form>

          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-left">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
            <p className="text-xs font-medium leading-relaxed text-slate-500">
              After joining, you are moved to the owner approval gate until your hospital owner activates your
              receptionist access.
            </p>
          </div>

          <Link
            to="/login"
            className="mt-6 inline-flex text-xs font-semibold text-[#2563eb] hover:underline"
          >
            ← Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
