import { X, ShieldCheck, Stethoscope, UserRound } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export default function VerificationModal({ entry, onClose, onApprove, onReject }) {
  if (!entry) return null;

  const isDoctor = entry.role === 'doctor';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl shadow-blue-950/50 overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 p-6 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600/20 text-blue-400">
              {isDoctor ? <Stethoscope size={24} /> : <UserRound size={24} />}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">{entry.name}</h2>
              <p className="text-xs text-slate-500 font-mono truncate">{entry.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-400">
            <ShieldCheck size={14} /> Credential review
          </div>

          <dl className="grid grid-cols-1 gap-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
              <dt className="text-slate-500">Role</dt>
              <dd className="text-slate-200 font-semibold capitalize">{entry.role || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
              <dt className="text-slate-500">Phone</dt>
              <dd className="text-slate-200 font-mono text-right">{entry.phone || '—'}</dd>
            </div>
            {isDoctor && (
              <>
                <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
                  <dt className="text-slate-500">Registration no.</dt>
                  <dd className="text-slate-200 font-mono text-right">{entry.registrationNumber || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
                  <dt className="text-slate-500">Registration year</dt>
                  <dd className="text-slate-200 text-right">{entry.registrationYear || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
                  <dt className="text-slate-500">Qualification</dt>
                  <dd className="text-slate-200 text-right">{entry.qualification || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-800/80 pb-2">
                  <dt className="text-slate-500">Specialization</dt>
                  <dd className="text-slate-200 text-right">{entry.specialization || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 pb-1">
                  <dt className="text-slate-500">Experience</dt>
                  <dd className="text-slate-200 text-right">
                    {entry.experienceYears ? `${entry.experienceYears} yrs` : entry.experience || '—'}
                  </dd>
                </div>
              </>
            )}
            <div className="flex justify-between gap-4 pt-2">
              <dt className="text-slate-500">Requested on</dt>
              <dd className="text-slate-400 text-xs">{formatDate(entry.requestedAt)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 p-6 bg-slate-950/50 border-t border-slate-800">
          <button
            type="button"
            onClick={() => onReject(entry)}
            className="flex-1 rounded-2xl border border-slate-600 py-3.5 text-sm font-bold text-slate-300 hover:bg-slate-800 transition-colors"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => onApprove(entry)}
            className="flex-1 rounded-2xl bg-blue-600 py-3.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-900/40 transition-colors"
          >
            Approve platform access
          </button>
        </div>
      </div>
    </div>
  );
}
