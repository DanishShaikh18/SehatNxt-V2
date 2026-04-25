import { useCallback, useEffect, useRef, useState } from 'react';
import { UserCheck, Stethoscope, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { fetchVerifiedDoctors } from '@/services/platformAdminApi';
import { getAdminToken } from '@/services/api';
import { getApiErrorDetail } from '@/lib/apiError';

function normalizeRow(d) {
  const dp = d.doctor_profile || {};
  return {
    key: d.user_id || d.email,
    email: d.email,
    name: d.name || '—',
    role: 'doctor',
    phone: d.phone || '—',
    specialization: dp.specialization || '—',
    registrationNumber: dp.registration_number || '—',
  };
}

export default function ApprovedPros() {
  const [pros, setPros] = useState([]);
  const [loading, setLoading] = useState(true);
  const prosRef = useRef(pros);
  prosRef.current = pros;

  const refresh = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setPros([]);
      setLoading(false);
      return;
    }
    const hadRows = prosRef.current.length > 0;
    if (!hadRows) setLoading(true);
    try {
      const list = await fetchVerifiedDoctors();
      setPros(list.map(normalizeRow));
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not load verified doctors.'));
      setPros((prev) => (prev.length > 0 ? prev : []));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const id = setInterval(refresh, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400 mb-2">Stage 2 complete</p>
        <h2 className="text-3xl md:text-4xl font-black text-slate-950 italic tracking-tighter">Verified professionals</h2>
        <p className="text-slate-500 text-sm mt-2">
          Doctors with platform approval (<code className="text-xs">approved</code> or <code className="text-xs">active</code>){' '}
          from <code className="text-xs">GET /api/v1/admin/doctors/</code>.
        </p>
      </div>

      <div className="rounded-[56px] border border-slate-200/80 overflow-hidden bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Professional</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Email</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Role</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Phone</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Specialization</th>
                <th className="px-5 py-4 text-[10px] font-black uppercase tracking-[0.5em] text-slate-400">Reg. no.</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-slate-500 font-bold text-sm">
                    Loading…
                  </td>
                </tr>
              ) : pros.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-slate-500 font-bold text-sm">
                    {getAdminToken()
                      ? 'No verified professionals yet. Approve a pending doctor in Medical registry.'
                      : 'Log in as platform admin to load this list from the API.'}
                  </td>
                </tr>
              ) : (
                pros.map((p) => (
                  <tr key={p.key} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        {p.role === 'receptionist' ? (
                          <UserRound size={18} className="text-violet-600" />
                        ) : (
                          <Stethoscope size={18} className="text-emerald-600" />
                        )}
                        <span className="font-bold text-slate-950">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-500 font-mono text-xs">{p.email}</td>
                    <td className="px-5 py-4 text-slate-700 capitalize">{p.role}</td>
                    <td className="px-5 py-4 text-slate-500 font-mono text-xs">{p.phone}</td>
                    <td className="px-5 py-4 text-slate-600">{p.specialization}</td>
                    <td className="px-5 py-4 text-slate-500 font-mono text-xs">{p.registrationNumber}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-slate-500 flex items-center gap-2">
        <UserCheck size={14} className="text-slate-500" />
        Data comes from your backend when the admin panel is logged in with a valid platform admin token.
      </p>
    </div>
  );
}
