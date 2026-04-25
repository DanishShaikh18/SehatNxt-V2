import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { UserCheck, Loader2 } from 'lucide-react';
import { fetchPendingClinicMembers, setClinicMemberActive } from '@/services/clinicApi';
import { getApiErrorDetail } from '@/lib/apiError';

export default function StaffRequestsPanel({ clinicId }) {
  const [data, setData] = useState({ doctors: [], receptionists: [] });
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);

  const load = useCallback(async () => {
    if (clinicId == null || !Number.isFinite(Number(clinicId))) {
      setData({ doctors: [], receptionists: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchPendingClinicMembers(clinicId);
      setData({
        doctors: Array.isArray(res?.doctors) ? res.doctors : [],
        receptionists: Array.isArray(res?.receptionists) ? res.receptionists : [],
      });
    } catch (e) {
      toast.error(getApiErrorDetail(e, 'Could not load pending requests.'));
      setData({ doctors: [], receptionists: [] });
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async (userId) => {
    if (clinicId == null) return;
    setActing(userId);
    try {
      await setClinicMemberActive(clinicId, userId, true);
      toast.success('Staff activated — they can use the dashboard now.');
      await load();
    } catch (e) {
      toast.error(getApiErrorDetail(e, 'Activation failed.'));
    } finally {
      setActing(null);
    }
  };

  const rows = [
    ...(data.doctors || []).map((d) => ({ ...d, kind: 'Doctor' })),
    ...(data.receptionists || []).map((r) => ({ ...r, kind: 'Receptionist' })),
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-12 text-center text-sm text-slate-500">
        No pending join requests. New staff will appear here after they apply to your clinic.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-black uppercase tracking-widest text-slate-400">
          <tr>
            <th className="px-5 py-3">Name</th>
            <th className="px-5 py-3">Email</th>
            <th className="px-5 py-3">Role</th>
            <th className="px-5 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50/50">
              <td className="px-5 py-4 font-semibold text-slate-900">{row.name}</td>
              <td className="px-5 py-4 text-slate-600">{row.email || '—'}</td>
              <td className="px-5 py-4 text-slate-600">
                {row.kind === 'Doctor' ? row.role || 'Doctor' : 'Receptionist'}
              </td>
              <td className="px-5 py-4 text-right">
                <button
                  type="button"
                  disabled={acting === row.id}
                  onClick={() => approve(row.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {acting === row.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                  Approve
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
