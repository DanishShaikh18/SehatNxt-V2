import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  getRegisteredUsers,
  rejectPlatformUser,
  verifyPlatformUserRemote,
} from '@/services/adminApi';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ProfileAudit() {
  const { email: emailParam } = useParams();
  const navigate = useNavigate();
  const email = useMemo(() => decodeURIComponent(emailParam || ''), [emailParam]);

  const [entry, setEntry] = useState(() => {
    const list = getRegisteredUsers();
    return list.find((u) => (u.email || '').toLowerCase() === email.toLowerCase()) || null;
  });
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);

  const refresh = useCallback(() => {
    const list = getRegisteredUsers();
    const found = list.find((u) => (u.email || '').toLowerCase() === email.toLowerCase());
    setEntry(found || null);
  }, [email]);

  const schedule = entry?.schedule || {};
  const workingDays = entry?.workingDays || DAYS;

  const handleApprove = async () => {
    if (!email) return;
    setBusy(true);
    try {
      await verifyPlatformUserRemote(email);
      setSuccess(true);
      toast.success('Verified — platform access granted');
      setTimeout(() => navigate('/admin/queue', { replace: true }), 1800);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = () => {
    if (!email) return;
    setBusy(true);
    try {
      rejectPlatformUser(email);
      toast.success('Registration flagged and removed from queue');
      navigate('/admin/queue', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  if (!entry) {
    return (
      <div className="rounded-[48px] border border-slate-200 bg-white p-16 text-center shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)]">
        <p className="text-slate-500 font-bold">Profile not found in registry.</p>
        <button
          type="button"
          onClick={() => navigate('/admin/queue')}
          className="mt-6 text-blue-600 font-black hover:underline"
        >
          Back to Medical Registry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={() => navigate('/admin/queue')}
        className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft size={16} />
        Registry
      </button>

      <div
        className={`relative rounded-[48px] border border-slate-200/80 bg-white p-8 md:p-10 lg:p-12 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] transition-all duration-500 ${
          success ? 'ring-2 ring-emerald-400 ring-offset-4 ring-offset-[#F9FAFB]' : ''
        }`}
      >
        {success && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-[48px] bg-white/95 backdrop-blur-sm transition-opacity duration-300">
            <div className="relative">
              <div className="absolute inset-0 animate-ping rounded-full bg-emerald-400/30" />
              <CheckCircle2 className="relative text-emerald-500" size={80} strokeWidth={1.5} />
            </div>
            <p className="mt-6 text-2xl font-black italic tracking-tight text-slate-950">Verified</p>
            <p className="mt-2 text-sm font-bold text-slate-500">Session updated across the network</p>
          </div>
        )}

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Professional audit</p>
            <h1 className="mt-4 text-4xl font-black italic tracking-tighter text-slate-950 md:text-5xl lg:text-[56px] leading-[0.95]">
              {entry.name || '—'}
            </h1>
            <p className="mt-2 text-sm font-bold text-slate-500 capitalize">{entry.role || '—'}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || success}
              onClick={handleApprove}
              className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-8 py-4 text-xs font-black uppercase tracking-wider text-white shadow-xl shadow-blue-600/25 transition hover:bg-blue-500 disabled:opacity-50"
            >
              <ShieldAlert size={18} />
              Approve & verify
            </button>
            <button
              type="button"
              disabled={busy || success}
              onClick={handleReject}
              className="inline-flex items-center gap-2 rounded-full border-2 border-red-200 bg-red-50 px-8 py-4 text-xs font-black uppercase tracking-wider text-red-700 transition hover:bg-red-100 disabled:opacity-50"
            >
              <XCircle size={18} />
              Reject / flag
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <section className="rounded-[32px] border border-slate-100 bg-slate-50/80 p-6">
            <h2 className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Identity</h2>
            <dl className="mt-6 space-y-4">
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Full name</dt>
                <dd className="mt-1 font-bold text-slate-950">{entry.name}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Email</dt>
                <dd className="mt-1 font-mono text-sm text-slate-700">{entry.email}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Phone</dt>
                <dd className="mt-1 font-mono text-sm text-slate-700">{entry.phone || '—'}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[32px] border border-slate-100 bg-slate-50/80 p-6">
            <h2 className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Credentials</h2>
            <dl className="mt-6 space-y-4">
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Registration number</dt>
                <dd className="mt-1 font-mono text-sm text-slate-700">{entry.registrationNumber || entry.regNo || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Qualification</dt>
                <dd className="mt-1 font-bold text-slate-950">{entry.qualification || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Specialization</dt>
                <dd className="mt-1 font-bold text-slate-950">{entry.specialization || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Experience (years)</dt>
                <dd className="mt-1 font-bold text-slate-950">{entry.experienceYears ?? entry.experience ?? '—'}</dd>
              </div>
            </dl>
          </section>
        </div>

        {(entry.role === 'doctor' || Object.keys(schedule).length > 0) && (
          <section className="mt-8 rounded-[32px] border border-slate-100 bg-slate-50/80 p-6">
            <h2 className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Submitted schedule</h2>
            <p className="mt-2 text-xs text-slate-500 font-bold">
              Working days:{' '}
              {Array.isArray(workingDays) && workingDays.length ? workingDays.join(', ') : '—'}
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {DAYS.map((day) => {
                const slot = schedule[day];
                const active = Array.isArray(workingDays) && workingDays.includes(day);
                return (
                  <div
                    key={day}
                    className={`rounded-2xl border px-4 py-3 ${
                      active ? 'border-blue-200 bg-white shadow-sm' : 'border-slate-100 bg-slate-100/50 opacity-60'
                    }`}
                  >
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{day}</p>
                    <p className="mt-2 text-sm font-bold text-slate-950">
                      {slot ? `${slot.start} – ${slot.end}` : '—'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <button type="button" onClick={refresh} className="mt-8 text-xs font-bold text-blue-600 hover:underline">
          Refresh from registry
        </button>
      </div>
    </div>
  );
}
