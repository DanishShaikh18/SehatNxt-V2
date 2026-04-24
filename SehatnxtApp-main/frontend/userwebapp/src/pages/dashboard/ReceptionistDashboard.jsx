import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Activity, CheckCircle2, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { useGlobalData } from '@/context/GlobalDataContext';
import { getCache, setCache } from '@/utils/cache';
import { fetchClinicStats } from '@/services/staffClinic';
import { getBookableDoctors } from '@/services/booking';
import { getApiErrorDetail, isAxiosNetworkError } from '@/services/api';
import { todayYyyyMmDd } from '@/lib/dateLocal';

const STATS_TTL_MS = 60_000;
const statsKey = (cid, day) => `receptionist_dashboard_stats:${cid}:${day}`;

function StatCardSkeleton() {
  return <div className="h-[120px] animate-pulse rounded-2xl bg-slate-200/80" />;
}

export default function ReceptionistDashboard() {
  const { clinicId, clinic, loading: ctxLoading } = useGlobalData();
  const day = useMemo(() => todayYyyyMmDd(), []);
  const [stats, setStats] = useState(null);
  const [doctorCount, setDoctorCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!clinicId) {
      setStats(null);
      setDoctorCount(0);
      setLoading(false);
      return;
    }
    const sk = statsKey(clinicId, day);
    const cached = getCache(sk);
    if (cached) {
      setStats(cached.stats);
      setDoctorCount(cached.doctorCount);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statsData, doctors] = await Promise.all([
        fetchClinicStats(clinicId, day),
        getBookableDoctors(clinicId).catch(() => []),
      ]);
      const dc = Array.isArray(doctors) ? doctors.length : 0;
      setStats(statsData && typeof statsData === 'object' ? statsData : {});
      setDoctorCount(dc);
      setCache(sk, { stats: statsData, doctorCount: dc }, STATS_TTL_MS);
    } catch (e) {
      if (isAxiosNetworkError(e)) {
        toast.error(getApiErrorDetail(e));
      } else {
        toast.error(getApiErrorDetail(e));
      }
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, [clinicId, day]);

  useEffect(() => {
    if (ctxLoading) return;
    void load();
  }, [ctxLoading, load]);

  const total = stats?.total ?? 0;
  const active = stats?.active ?? 0;
  const completed = stats?.completed ?? 0;
  const appt = stats?.appointments_today ?? 0;

  if (!clinicId && !ctxLoading) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
        <p className="font-bold">No clinic linked</p>
        <p className="mt-1 text-sm">Sign in with a receptionist account that has joined a clinic.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-black text-slate-900">Today&apos;s overview</h2>
          <p className="text-sm font-medium text-slate-500">
            {clinic?.name || 'Clinic'} · {day}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/desk/queue"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            Open live queue
          </Link>
          <Link
            to="/desk/assign"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            Assign walk-in
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <StatCardSkeleton key={k} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Total tokens</p>
                <p className="mt-2 text-3xl font-black text-slate-900">{total}</p>
              </div>
              <Users className="h-10 w-10 text-blue-500" />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Active</p>
                <p className="mt-2 text-3xl font-black text-slate-900">{active}</p>
              </div>
              <Activity className="h-10 w-10 text-amber-500" />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Completed</p>
                <p className="mt-2 text-3xl font-black text-slate-900">{completed}</p>
              </div>
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Appointments</p>
                <p className="mt-2 text-3xl font-black text-slate-900">{appt}</p>
              </div>
              <CalendarDays className="h-10 w-10 text-violet-500" />
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-bold text-slate-800">Doctors on duty (bookable)</p>
        <p className="mt-1 text-2xl font-black text-blue-600">{loading ? '…' : doctorCount}</p>
        <p className="mt-2 text-xs text-slate-500">Used for walk-in slot pickers. Data loads with dashboard stats in one round-trip batch.</p>
      </div>
    </div>
  );
}
