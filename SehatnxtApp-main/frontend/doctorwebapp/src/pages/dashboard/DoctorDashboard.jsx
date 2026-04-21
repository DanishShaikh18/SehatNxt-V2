/** Sub-doctor cockpit — own queue only (no clinic aggregates) */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { RefreshCw, UserPlus, Phone } from 'lucide-react';
import { getAccessToken } from '@/services/api';
import { fetchUserProfile } from '@/services/userProfile';
import {
  fetchMyQueueToday,
  fetchDoctorQueueForDate,
  patchTokenStatus,
  reorderQueueToken,
  deleteToken,
} from '@/services/clinicApi';
import { getApiErrorDetail } from '@/lib/apiError';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function queueWsUrl(doctorId, dateStr) {
  const base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || '';
  let url;
  if (base) {
    const u = new URL(base);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    url = `${u.origin}/ws/queue/${doctorId}/${dateStr}`;
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url = `${proto}//${window.location.host}/ws/queue/${doctorId}/${dateStr}`;
  }
  const token = getAccessToken();
  if (token) {
    const joiner = url.includes('?') ? '&' : '?';
    url = `${url}${joiner}token=${encodeURIComponent(token)}`;
  }
  return url;
}

/** Debounce WS bursts so we don't stack overlapping fetches. */
const WS_REFRESH_DEBOUNCE_MS = 600;

export default function DoctorDashboard() {
  const [doctorId, setDoctorId] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [tokens, setTokens] = useState([]);
  /** Full-page skeleton only on the very first load (never on background refresh). */
  const [initialLoading, setInitialLoading] = useState(true);
  /** Subtle indicator when re-fetching while dashboard data is already shown. */
  const [refreshing, setRefreshing] = useState(false);

  const hasLoadedOnceRef = useRef(false);
  const wsDebounceRef = useRef(null);

  const loadToday = useCallback(async () => {
    if (!getAccessToken()) {
      hasLoadedOnceRef.current = true;
      setInitialLoading(false);
      setRefreshing(false);
      return;
    }

    const isBackground = hasLoadedOnceRef.current;
    if (isBackground) {
      setRefreshing(true);
    } else {
      setInitialLoading(true);
    }

    try {
      const p = await fetchUserProfile();
      const uid = p.id;
      if (!uid) {
        setSnapshot(null);
        setTokens([]);
        return;
      }
      setDoctorId(uid);
      const data = await fetchMyQueueToday();
      if (data != null) {
        setSnapshot(data);
      }
      const day = data?.queue_date || todayIso();
      const q = await fetchDoctorQueueForDate('me', day);
      if (q != null) {
        setTokens(Array.isArray(q) ? q : []);
      }
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not load queue'));
    } finally {
      hasLoadedOnceRef.current = true;
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const queueDate = snapshot?.queue_date || todayIso();

  useEffect(() => {
    if (!doctorId) return;
    const url = queueWsUrl(doctorId, queueDate);
    let ws;
    try {
      ws = new WebSocket(url);
      ws.onmessage = () => {
        if (wsDebounceRef.current) clearTimeout(wsDebounceRef.current);
        wsDebounceRef.current = setTimeout(() => {
          wsDebounceRef.current = null;
          loadToday();
        }, WS_REFRESH_DEBOUNCE_MS);
      };
      ws.onerror = () => {};
    } catch {
      /* no ws */
    }
    return () => {
      if (wsDebounceRef.current) {
        clearTimeout(wsDebounceRef.current);
        wsDebounceRef.current = null;
      }
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
    };
  }, [doctorId, queueDate, loadToday]);

  const current = snapshot?.current;
  const next = snapshot?.next_in_line;
  const canStart = !current && next?.status === 'arrived';

  const activeWaiting = useMemo(
    () =>
      tokens
        .filter((t) => t.status === 'waiting' || t.status === 'arrived')
        .sort((a, b) => (a.token_number || 0) - (b.token_number || 0)),
    [tokens]
  );

  const runStatus = async (tokenId, status) => {
    try {
      await patchTokenStatus(tokenId, status);
      window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
      await loadToday();
    } catch (err) {
      toast.error(
        getApiErrorDetail(
          err,
          status === 'arrived'
            ? 'Failed to mark arrival. Please check backend connection.'
            : 'Action failed',
        ),
      );
    }
  };

  const onReorder = async (tokenId) => {
    try {
      await reorderQueueToken(tokenId);
      await loadToday();
      toast.success('Token shifted down');
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not shift token'));
    }
  };

  const onCancel = async (tokenId) => {
    const ok = window.confirm('Cancel this token?');
    if (!ok) return;
    try {
      await deleteToken(tokenId);
      toast.success('Token cancelled');
      await loadToday();
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not cancel token'));
    }
  };

  const callNext = () => {
    if (!next) return;
    if (next.status === 'waiting') void runStatus(next.id, 'arrived');
    else if (next.status === 'arrived' && canStart) void runStatus(next.id, 'in_consultation');
  };

  const canCallNext =
    !!next && (next.status === 'waiting' || (next.status === 'arrived' && canStart));

  const addHref = doctorId
    ? `/dashboard/queue/assign?doctorId=${encodeURIComponent(doctorId)}`
    : '/dashboard/queue/assign';
  const st = next?.status;

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="space-y-2">
          <span className="rounded-full bg-blue-600 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Workstation
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Dashboard</h1>
          <p className="text-base text-slate-500">Your patients today — this station only</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadToday()}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <button
            type="button"
            disabled={!canCallNext || initialLoading}
            onClick={callNext}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Call next
          </button>
          <Link
            to={addHref}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" />
            Add patient
          </Link>
        </div>
      </header>

      {initialLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : (
        <>
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">In-consultation</p>
              {current ? (
                <>
                  <p className="mt-2 text-xl font-bold text-slate-900">{current.patient_name}</p>
                  <p className="mt-1 flex items-center gap-2 font-mono text-sm text-slate-600">
                    <Phone className="h-4 w-4 shrink-0" />
                    {current.patient_phone}
                  </p>
                  <p className="mt-2 text-sm text-slate-500">Token #{current.token_number}</p>
                  <button
                    type="button"
                    onClick={() => runStatus(current.id, 'completed')}
                    className="mt-5 w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    End consultation
                  </button>
                </>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No active consultation.</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Next in line</p>
              {next ? (
                <>
                  <p className="mt-2 text-xl font-bold text-slate-900">{next.patient_name}</p>
                  <p className="mt-1 font-mono text-sm text-slate-600">{next.patient_phone}</p>
                  <p className="mt-2 text-sm text-slate-500">
                    Token #{next.token_number} · {next.status}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {st === 'waiting' && (
                      <button
                        type="button"
                        onClick={() => runStatus(next.id, 'arrived')}
                        className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Mark arrived
                      </button>
                    )}
                    {st === 'arrived' && (
                      <button
                        type="button"
                        disabled={!canStart}
                        onClick={() => runStatus(next.id, 'in_consultation')}
                        className="rounded-xl bg-[#2563eb] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Start consultation
                      </button>
                    )}
                    {(st === 'waiting' || st === 'arrived') && (
                      <>
                        <button
                          type="button"
                          onClick={() => onReorder(next.id)}
                          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700"
                        >
                          Shift token (+2)
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancel(next.id)}
                          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-4 text-sm text-slate-500">No one waiting.</p>
              )}
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">Active queue</h2>
            <p className="mt-1 text-xs text-slate-500">Waiting &amp; arrived — your station</p>
            {activeWaiting.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No patients in queue.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {activeWaiting.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <span className="text-lg font-bold text-blue-600">#{t.token_number}</span>{' '}
                      <span className="font-semibold text-slate-900">{t.patient_name}</span>
                      <span className="ml-2 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-600">
                        {t.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm text-slate-600">{t.patient_phone}</span>
                      {(t.status === 'waiting' || t.status === 'arrived') && (
                        <button
                          type="button"
                          onClick={() => onReorder(t.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          Shift +2
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
