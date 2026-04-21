import { useState, useCallback } from 'react';
import {
  getPendingVerifications,
  getRegisteredUsers,
  approvePlatformUser,
  rejectPlatformUser,
} from '@/services/adminApi';
import { formatDate } from '@/lib/utils';
import StatusBadge from '@/components/verification/StatusBadge';
import VerificationModal from '@/components/verification/VerificationModal';

function enrichEntry(entry) {
  const reg = getRegisteredUsers().find(
    (r) => (r.email || '').toLowerCase() === (entry.email || '').toLowerCase()
  );
  return { ...reg, ...entry };
}

export default function PendingVerification() {
  const [rows, setRows] = useState(() => getPendingVerifications().map(enrichEntry));
  const [selected, setSelected] = useState(null);

  const refresh = useCallback(() => {
    setRows(getPendingVerifications().map(enrichEntry));
  }, []);

  const handleApprove = (entry) => {
    approvePlatformUser(entry.email);
    setSelected(null);
    refresh();
  };

  const handleReject = (entry) => {
    rejectPlatformUser(entry.email);
    setSelected(null);
    refresh();
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-amber-400 mb-2">Stage 2</p>
        <h2 className="text-2xl font-black text-white italic tracking-tight">Verification queue</h2>
        <p className="text-slate-500 text-sm mt-2">
          Doctors and receptionists awaiting platform credential review. Click a row for full details.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900/40">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[800px]">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80">
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Name</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Email</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Phone</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Role</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Specialization</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Reg. no.</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Requested</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-16 text-center text-slate-500 font-bold text-sm">
                    No pending requests. New signups from the clinic app will appear here.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id || row.email}
                    onClick={() => setSelected(row)}
                    className="border-b border-slate-800/80 hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-4 font-bold text-white">{row.name}</td>
                    <td className="px-5 py-4 text-slate-400 font-mono text-xs">{row.email}</td>
                    <td className="px-5 py-4 text-slate-400 font-mono text-xs">{row.phone || '—'}</td>
                    <td className="px-5 py-4 text-slate-300 capitalize">{row.role}</td>
                    <td className="px-5 py-4 text-slate-400">{row.specialization || '—'}</td>
                    <td className="px-5 py-4 text-slate-400 font-mono text-xs">{row.registrationNumber || '—'}</td>
                    <td className="px-5 py-4 text-slate-500 text-xs">{formatDate(row.requestedAt)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status="pending" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <VerificationModal
          entry={selected}
          onClose={() => setSelected(null)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
