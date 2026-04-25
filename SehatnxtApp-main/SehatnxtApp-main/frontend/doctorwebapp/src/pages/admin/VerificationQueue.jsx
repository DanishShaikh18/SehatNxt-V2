import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle,
  XCircle,
  Mail,
  Phone,
  Stethoscope,
  UserRound,
  LogOut,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getPendingPlatformQueue,
  removePendingPlatformUser,
  markEmailPlatformApproved,
  LS,
} from '../../lib/approvalPipeline';

export default function VerificationQueue() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);

  const load = () => setRows(getPendingPlatformQueue().filter((r) => r.status === 'pending'));

  useEffect(() => {
    if (localStorage.getItem(LS.admin_session) !== 'true') {
      navigate('/platform-admin', { replace: true });
      return;
    }
    load();
  }, [navigate]);

  const approve = (email) => {
    markEmailPlatformApproved(email);
    removePendingPlatformUser(email);
    toast.success(`Platform verification granted: ${email}`);
    load();
  };

  const reject = (email) => {
    removePendingPlatformUser(email);
    toast.message(`Removed from queue: ${email}`);
    load();
  };

  const logout = () => {
    localStorage.removeItem(LS.admin_session);
    navigate('/platform-admin', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-sm font-bold text-blue-600 flex items-center gap-1 mb-2 hover:underline"
            >
              <ArrowLeft size={16} /> Clinic app login
            </button>
            <h1 className="text-3xl md:text-4xl font-black italic text-slate-800 tracking-tighter">
              Verification queue
            </h1>
            <p className="text-slate-400 font-bold text-xs uppercase tracking-[0.3em] mt-2">
              Approve medical credentials (Stage 2) — doctors & receptionists
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-600 hover:bg-slate-50"
          >
            <LogOut size={18} /> Log out
          </button>
        </div>

        <div className="rounded-[40px] border border-slate-100 bg-white shadow-sm overflow-hidden">
          <div className="px-8 py-5 border-b border-slate-50 flex items-center gap-2">
            <ShieldCheck className="text-blue-600" size={22} />
            <span className="text-sm font-black text-slate-800 uppercase tracking-widest">
              Pending profiles
            </span>
            <span className="ml-auto text-xs font-bold text-slate-400">{rows.length} waiting</span>
          </div>

          {rows.length === 0 ? (
            <div className="p-16 text-center">
              <p className="text-slate-300 font-black italic uppercase tracking-widest text-sm">
                No pending verifications
              </p>
              <p className="text-xs text-slate-400 mt-3 max-w-sm mx-auto">
                New registrations from the clinic app appear here. Approve to unlock “Choose your path” for that user on
                next visit.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-50">
              {rows.map((r) => (
                <li key={r.id || r.email} className="p-8 hover:bg-slate-50/80 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                        {r.role === 'receptionist' ? <UserRound size={28} /> : <Stethoscope size={28} />}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-black text-lg text-slate-800 italic">{r.name}</h3>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-[10px] font-black uppercase text-slate-500">
                            {r.role}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Mail size={12} /> {r.email}
                          </span>
                          {r.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone size={12} /> {r.phone}
                            </span>
                          )}
                        </div>
                        {r.role === 'doctor' && (
                          <p className="mt-2 text-xs font-bold text-slate-400">
                            Reg. no. <span className="text-slate-700">{r.registrationNumber || '—'}</span>
                            {r.specialization && (
                              <>
                                {' '}
                                · Spec. <span className="text-slate-700">{r.specialization}</span>
                              </>
                            )}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-300 font-bold mt-2 uppercase tracking-wider">
                          Requested {r.requestedAt?.slice(0, 10) || '—'}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => approve(r.email)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-green-600 text-white px-6 py-3 text-xs font-black uppercase tracking-widest shadow-lg shadow-green-100 hover:bg-green-700 transition-all"
                      >
                        <CheckCircle size={16} /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => reject(r.email)}
                        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white text-red-500 px-6 py-3 text-xs font-black uppercase tracking-widest hover:bg-red-50"
                      >
                        <XCircle size={16} /> Reject
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
