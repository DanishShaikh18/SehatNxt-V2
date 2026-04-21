import { useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, User } from 'lucide-react';
import { toast } from 'sonner';
import { fetchClinicsDirectory } from '@/services/platformAdminApi';
import { getAdminToken } from '@/services/api';
import { getApiErrorDetail } from '@/lib/apiError';
import StatusBadge from '@/components/verification/StatusBadge';

function mapClinic(c) {
  const ownerName = c.owner?.name || c.owner_name || null;
  const loc = [c.city, c.state].filter(Boolean).join(', ') || c.address || '—';
  return {
    id: c.id,
    name: c.name || 'Clinic',
    owner: ownerName || '—',
    location: loc,
    fees: c.phone ? `☎ ${c.phone}` : '—',
    type: c.is_active === false ? 'Inactive' : 'Clinic',
  };
}

export default function AllClinics() {
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setClinics([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchClinicsDirectory();
      setClinics(list.map(mapClinic));
    } catch (err) {
      setClinics([]);
      toast.error(getApiErrorDetail(err, 'Could not load clinics. Ensure the API is running and you use a platform admin session.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400 mb-2">Directory</p>
        <h2 className="text-3xl md:text-4xl font-black text-slate-950 italic tracking-tighter">All clinics</h2>
        <p className="text-slate-500 text-sm mt-2">
          Active clinics from <code className="text-xs">GET /api/v1/clinics/search</code> (requires login).
        </p>
      </div>

      {loading ? (
        <p className="text-slate-500 text-sm font-semibold">Loading clinics…</p>
      ) : !getAdminToken() ? (
        <p className="text-slate-500 text-sm font-semibold">Log in as platform admin to load clinics from the API.</p>
      ) : clinics.length === 0 ? (
        <p className="text-slate-500 text-sm font-semibold">No clinics in the database yet.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {clinics.map((c) => (
            <div
              key={c.id}
              className="rounded-[56px] border border-slate-200/80 bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] p-6 flex flex-col gap-4 hover:border-blue-200 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600/10 flex items-center justify-center text-blue-600 shrink-0">
                    <Building2 size={24} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-slate-950 text-lg truncate">{c.name}</h3>
                    <p className="text-xs text-slate-500 font-mono truncate">ID: {c.id}</p>
                  </div>
                </div>
                <StatusBadge status="approved" />
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <User size={16} className="shrink-0 text-slate-400" />
                  <span className="font-semibold text-slate-800">{c.owner}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin size={16} className="shrink-0 text-slate-400" />
                  <span>{c.location}</span>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 text-xs text-slate-500">
                  <span className="font-bold text-slate-600">{c.type}</span>
                  <span className="text-slate-400">·</span>
                  <span>{c.fees}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
