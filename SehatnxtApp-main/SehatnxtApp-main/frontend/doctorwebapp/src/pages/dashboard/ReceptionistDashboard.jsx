import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Activity, CheckCircle2, ListOrdered, Calendar, Loader2, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import { fetchProfileAndResolveClinic, resolveClinicId } from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
  fetchClinicStats,
  fetchClinicQueueLive,
  fetchClinicMembers,
  patchTokenStatus,
  reorderQueueToken,
  deleteToken,
  queueWsUrl,
} from '@/services/clinicApi';
import { todayIsoLocal } from '@/lib/queueMetrics';
import { getApiErrorDetail, isBenignDashboardDataError, isConnectionFailure } from '@/lib/apiError';
import {
  readReceptionistDashboardNavCache,
  writeReceptionistDashboardNavCache,
  invalidateReceptionistDashboardNavCache,
} from '@/lib/dashboardNavCache';

function receptionistBoot() {
  const day = todayIsoLocal();
  return { day, snap: readReceptionistDashboardNavCache(day) };
}

function formatQueueDateLong(iso) {
  const parts = String(iso || '').split('-');
  if (parts.length !== 3) return '';
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function MetricCard({ label, value, valueSuffix, icon, iconBg }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-slate-300">
      <div className="min-w-0 space-y-1 pr-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold tracking-tight text-slate-900">{value}</span>
          {valueSuffix && (
            <span className="text-sm font-medium uppercase tracking-wide text-slate-500">{valueSuffix}</span>
          )}
        </div>
      </div>
      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>{icon}</div>
    </div>
  );
}

const ACTIVE = new Set(['waiting', 'arrived', 'in_consultation']);

const ARRIVED_BUSY_MAX_MS = 900;

function isUuidString(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export default function ReceptionistDashboard() {
  const boot = useMemo(() => receptionistBoot(), []);
  const [clinicId, setClinicId] = useState(() => boot.snap?.clinicId ?? null);
  const [queueRows, setQueueRows] = useState(() => boot.snap?.queueRows ?? []);
  const [metrics, setMetrics] = useState(
    () => boot.snap?.metrics ?? { total: 0, active: 0, completed: 0, pending_follow_ups: 0 },
  );
  const [loadHint, setLoadHint] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [queueDate, setQueueDate] = useState(() => boot.snap?.queueDate ?? boot.day);
  const [refreshing, setRefreshing] = useState(false);
  const [clinicDoctors, setClinicDoctors] = useState([]);
  /** Skip repeated profile/clinic resolve on 30s poll once clinic id is known. */
  const cachedClinicIdRef = useRef(boot.snap?.clinicId ?? null);
  const hasFetchedOnceRef = useRef(!!boot.snap);
  const arrivedBusyTimerRef = useRef(null);

  const releaseArrivedRowBusy = useCallback((tid) => {
    if (arrivedBusyTimerRef.current) {
      clearTimeout(arrivedBusyTimerRef.current);
      arrivedBusyTimerRef.current = null;
    }
    setBusyId((id) => (id != null && String(id) === String(tid) ? null : id));
  }, []);

  const refresh = useCallback(async () => {
    if (!getAccessToken()) {
      invalidateReceptionistDashboardNavCache();
      cachedClinicIdRef.current = null;
      return;
    }
    const isBackground = hasFetchedOnceRef.current;
    if (isBackground) setRefreshing(true);
    setLoadHint(null);
    try {
      let cid = cachedClinicIdRef.current;
      if (cid == null) {
        const { profile: p, clinicId: cidFromApi } = await fetchProfileAndResolveClinic();
        cid = cidFromApi ?? resolveClinicId(p);
        applyProfileToSession(p);
        if (cid != null) {
          cachedClinicIdRef.current = cid;
        }
      }
      if (cid == null) {
        setClinicId(null);
        setQueueRows([]);
        setMetrics({ total: 0, active: 0, completed: 0, pending_follow_ups: 0 });
        return;
      }
      setClinicId(cid);
      const day = queueDate;
      const [stats, live, membersData] = await Promise.all([
        fetchClinicStats(cid, day),
        fetchClinicQueueLive(cid, { queueDate: day }),
        clinicDoctors.length === 0 ? fetchClinicMembers(cid).catch(() => null) : Promise.resolve(null),
      ]);
      
      if (membersData?.doctors) {
        setClinicDoctors(membersData.doctors.filter(d => isUuidString(d.id)));
      }
      const nextMetrics = {
        total: stats?.total ?? 0,
        active: stats?.active ?? 0,
        completed: stats?.completed ?? 0,
        pending_follow_ups: stats?.pending_follow_ups ?? 0,
      };
      setMetrics(nextMetrics);
      const flat = (Array.isArray(live) ? live : []).filter((t) => ACTIVE.has(t.status));
      flat.sort((a, b) => {
        const na = (a.doctor_name || '').localeCompare(b.doctor_name || '');
        if (na !== 0) return na;
        return (a.token_number || 0) - (b.token_number || 0);
      });
      setQueueRows(flat);
      writeReceptionistDashboardNavCache({
        queueDate: day,
        clinicId: cid,
        metrics: nextMetrics,
        queueRows: flat,
      });
    } catch (e) {
      if (isConnectionFailure(e)) {
        toast.error(getApiErrorDetail(e, 'Could not load overview.'));
      }
      setLoadHint(
        isBenignDashboardDataError(e) || isConnectionFailure(e)
          ? null
          : e?.detail || e?.message || 'Could not load overview.');
      setMetrics({ total: 0, active: 0, completed: 0, pending_follow_ups: 0 });
      setQueueRows([]);
    } finally {
      hasFetchedOnceRef.current = true;
      setRefreshing(false);
    }
  }, [queueDate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onSession = () => {
      invalidateReceptionistDashboardNavCache();
      cachedClinicIdRef.current = null;
      if (getAccessToken()) void refresh();
    };
    window.addEventListener('sehatnxt-session', onSession);
    return () => window.removeEventListener('sehatnxt-session', onSession);
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    const wsRef = { debouncer: null, sockets: [] };
    
    if (clinicDoctors.length === 0 || !clinicId) return;

    const connectSockets = () => {
      wsRef.sockets.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
      });
      wsRef.sockets = [];

      clinicDoctors.forEach((doc) => {
        if (!isUuidString(doc.id)) return;
        try {
          const url = queueWsUrl(doc.id, queueDate);
          const ws = new WebSocket(url);
          ws.onmessage = (event) => {
            try {
              const payload = JSON.parse(event.data);
              if (payload.event === 'snapshot') return;
            } catch (e) {}

            if (wsRef.debouncer) clearTimeout(wsRef.debouncer);
            wsRef.debouncer = setTimeout(() => {
              wsRef.debouncer = null;
              void refresh();
            }, 300);
          };
          ws.onerror = () => {};
          wsRef.sockets.push(ws);
        } catch {}
      });
    };

    connectSockets();

    return () => {
      cancelled = true;
      if (wsRef.debouncer) clearTimeout(wsRef.debouncer);
      wsRef.sockets.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
      });
    };
  }, [clinicDoctors, queueDate, clinicId, refresh]);

  useEffect(
    () => () => {
      if (arrivedBusyTimerRef.current) {
        clearTimeout(arrivedBusyTimerRef.current);
        arrivedBusyTimerRef.current = null;
      }
    },
    [],
  );

  const sameTokenId = (a, b) => String(a) === String(b);

  const onMarkArrived = (tokenId) => {
    const prevRows = queueRows.map((r) => ({ ...r }));
    setQueueRows((rows) =>
      rows.map((r) => (sameTokenId(r.id, tokenId) ? { ...r, status: 'arrived' } : r)),
    );
    setBusyId(tokenId);
    arrivedBusyTimerRef.current = setTimeout(
      () => releaseArrivedRowBusy(tokenId),
      ARRIVED_BUSY_MAX_MS,
    );

    void (async () => {
      try {
        await patchTokenStatus(tokenId, 'arrived');
        releaseArrivedRowBusy(tokenId);
        window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
        void refresh();
      } catch (e) {
        releaseArrivedRowBusy(tokenId);
        setQueueRows(prevRows);
        toast.error(
          getApiErrorDetail(e, 'Failed to mark arrival. Please check backend connection.'),
        );
      }
    })();
  };

  const onCancel = async (tokenId) => {
    const ok = window.confirm('Cancel this token?');
    if (!ok) return;
    setBusyId(tokenId);
    try {
      await deleteToken(tokenId);
      await refresh();
      toast.success('Token cancelled');
    } catch (e) {
      toast.error(getApiErrorDetail(e, 'Could not cancel token'));
    } finally {
      setBusyId(null);
    }
  };

  const onShift = async (tokenId) => {
    setBusyId(tokenId);
    try {
      await reorderQueueToken(tokenId);
      await refresh();
      toast.success('Token shifted down');
    } catch (e) {
      toast.error(getApiErrorDetail(e, 'Could not shift token'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3 pb-1">
            <span className="rounded-full bg-[#2563eb] px-3 py-1 text-xs font-medium text-white">
              Front desk
            </span>
            <span className="text-xs font-medium text-slate-500">Clinic-wide queue</span>
            {refreshing ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                Updating
              </span>
            ) : null}
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Dashboard</h1>
          <p className="max-w-xl text-base font-medium text-slate-500">
            Totals for the selected day (including future days) and every active token across doctors.
          </p>
          {loadHint && <p className="text-sm text-red-600">{loadHint}</p>}
          {clinicId == null && !loadHint && (
            <p className="text-sm text-amber-700">Enter your clinic code to link this account to a facility.</p>
          )}
        </div>
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-end lg:w-auto lg:shrink-0">
          <Link
            to="/dashboard/patients"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
          >
            Patient registry
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Queue date</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">{formatQueueDateLong(queueDate) || '—'}</p>
        </div>
        <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 sm:w-auto">
          <Calendar className="h-4 w-4 shrink-0 text-[#2563eb]" strokeWidth={2} />
          <input
            type="date"
            value={queueDate}
            onChange={(e) => setQueueDate(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border-0 bg-transparent text-sm font-semibold text-slate-900 outline-none sm:min-w-[10.5rem]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total"
          value={String(metrics.total)}
          icon={<Users className="h-7 w-7 text-blue-600" strokeWidth={2} />}
          iconBg="bg-blue-50"
        />
        <MetricCard
          label="Active"
          value={String(metrics.active)}
          icon={<Activity className="h-7 w-7 text-emerald-600" strokeWidth={2} />}
          iconBg="bg-emerald-50"
        />
        <MetricCard
          label="Completed"
          value={String(metrics.completed)}
          icon={<CheckCircle2 className="h-7 w-7 text-orange-600" strokeWidth={2} />}
          iconBg="bg-orange-50"
        />
        <MetricCard
          label="Pending follow-ups"
          value={String(metrics.pending_follow_ups ?? 0)}
          icon={<Bell className="h-7 w-7 text-sky-600" strokeWidth={2} />}
          iconBg="bg-sky-50"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
            <ListOrdered className="h-5 w-5 text-[#2563eb]" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Live queue</h2>
            <p className="text-xs font-medium text-slate-500">Waiting, arrived, and in consultation — all doctors</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Token</th>
                <th className="px-6 py-3">Patient</th>
                <th className="px-6 py-3">Doctor</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queueRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm font-medium text-slate-500">
                    No active tokens right now.
                  </td>
                </tr>
              )}
              {queueRows.map((row) => (
                <tr key={row.id} className="bg-white">
                  <td className="px-6 py-3 font-semibold text-slate-900">
                    #{row.token_number ?? '—'}
                  </td>
                  <td className="px-6 py-3 font-medium text-slate-700">
                    {row.patient_name || row.patient?.full_name || 'Walk-in'}
                  </td>
                  <td className="px-6 py-3 text-slate-600">{row.doctor_name || 'Doctor'}</td>
                  <td className="px-6 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                      {String(row.status || '').replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {row.status === 'waiting' && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => onMarkArrived(row.id)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busyId === row.id ? '…' : 'Arrived'}
                        </button>
                      )}
                      {(row.status === 'waiting' || row.status === 'arrived') && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => onCancel(row.id)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                      {(row.status === 'waiting' || row.status === 'arrived') && (
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => onShift(row.id)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Shift token
                        </button>
                      )}
                      {row.status !== 'waiting' && row.status !== 'arrived' && (
                        <span className="text-xs font-medium text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-center text-[10px] font-medium uppercase tracking-[0.28em] text-slate-400">
        Sehat Nxt+ Clinic Panel
      </p>
    </div>
  );
}
