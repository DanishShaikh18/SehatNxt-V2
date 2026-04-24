import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Radio } from 'lucide-react';
import { toast } from 'sonner';
import { useGlobalData } from '@/context/GlobalDataContext';
import { useQueueStream } from '@/hooks/useQueueStream';
import {
  fetchClinicQueueSnapshot,
  patchTokenStatus,
  deleteQueueToken,
  reorderQueueToken,
} from '@/services/staffClinic';
import { getApiErrorDetail } from '@/services/api';
import { todayYyyyMmDd } from '@/lib/dateLocal';

function formatTime12(raw) {
  if (!raw) return '—';
  const iso = String(raw).includes('T') ? String(raw) : `1970-01-01T${String(raw)}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(raw).slice(0, 5);
  return dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

function sameTokenId(a, b) {
  return String(a) === String(b);
}

export default function LiveQueueView() {
  const { clinicId } = useGlobalData();
  const [queueDate, setQueueDate] = useState(() => todayYyyyMmDd());
  const stream = useQueueStream(clinicId, { queueDate, followUpOnly: false });

  const [liveRows, setLiveRows] = useState([]);
  const [completedRows, setCompletedRows] = useState([]);
  const [queueStats, setQueueStats] = useState(null);
  const [loadingTokenId, setLoadingTokenId] = useState(null);

  const connectedRef = useRef(false);
  connectedRef.current = stream.isConnected;

  useEffect(() => {
    if (!stream.data) return;
    setQueueStats(stream.data.stats || null);
    setLiveRows(Array.isArray(stream.data.live) ? stream.data.live : []);
    setCompletedRows(Array.isArray(stream.data.completed) ? stream.data.completed : []);
  }, [stream.data]);

  const refreshSnapshot = useCallback(async () => {
    if (!clinicId || connectedRef.current) return;
    try {
      const p = await fetchClinicQueueSnapshot(clinicId, { queueDate });
      setQueueStats(p?.stats ?? null);
      setLiveRows(Array.isArray(p?.live) ? p.live : []);
      setCompletedRows(Array.isArray(p?.completed) ? p.completed : []);
    } catch {
      /* ignore background errors */
    }
  }, [clinicId, queueDate]);

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchClinicQueueSnapshot(clinicId, { queueDate });
        if (cancelled) return;
        if (connectedRef.current) return;
        setQueueStats(p?.stats ?? null);
        setLiveRows(Array.isArray(p?.live) ? p.live : []);
        setCompletedRows(Array.isArray(p?.completed) ? p.completed : []);
      } catch (e) {
        if (!cancelled) toast.error(getApiErrorDetail(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clinicId, queueDate]);

  useEffect(() => {
    if (!clinicId || stream.isConnected) return;
    const id = window.setInterval(() => {
      if (connectedRef.current) return;
      void refreshSnapshot();
    }, 12_000);
    return () => window.clearInterval(id);
  }, [clinicId, queueDate, stream.isConnected, refreshSnapshot]);

  const canCancel = (status) => status === 'waiting' || status === 'arrived';
  const canShift = (status) => status === 'waiting' || status === 'arrived';

  const mergeReorderIntoRow = (row, res) => {
    if (!res || typeof res !== 'object') return row;
    const next = { ...row };
    const st = res.slot_start_time ?? res.slotStartTime;
    const en = res.slot_end_time ?? res.slotEndTime;
    const sid = res.slot_id ?? res.slotId;
    if (sid != null) next.slot_id = String(sid);
    if (st != null) {
      const raw = String(st);
      next.slot_start_time = raw.includes('T') ? formatTime12(raw) : raw.slice(0, 5);
    }
    if (en != null) {
      const raw = String(en);
      next.slot_end_time = raw.includes('T') ? formatTime12(raw) : raw.slice(0, 5);
    }
    return next;
  };

  const runArrived = async (tokenId) => {
    const tid = String(tokenId);
    const prev = structuredClone(liveRows);
    setLiveRows((rows) =>
      rows.map((r) => (sameTokenId(r.id, tokenId) ? { ...r, status: 'arrived' } : r)),
    );
    setLoadingTokenId(tid);
    try {
      await patchTokenStatus(tokenId, 'arrived');
      toast.success('Marked arrived');
    } catch (e) {
      setLiveRows(prev);
      toast.error(getApiErrorDetail(e));
    } finally {
      setLoadingTokenId(null);
    }
  };

  const runShift = async (tokenId) => {
    const tid = String(tokenId);
    const prev = structuredClone(liveRows);
    setLoadingTokenId(tid);
    try {
      const res = await reorderQueueToken(tokenId);
      setLiveRows((rows) =>
        rows.map((r) => (sameTokenId(r.id, tokenId) ? mergeReorderIntoRow(r, res) : r)),
      );
      toast.success('Token shifted');
    } catch (e) {
      setLiveRows(prev);
      toast.error(getApiErrorDetail(e));
    } finally {
      setLoadingTokenId(null);
    }
  };

  const runCancel = async (tokenId) => {
    if (!window.confirm('Cancel this token?')) return;
    const tid = String(tokenId);
    const prev = structuredClone(liveRows);
    const prevStats = queueStats ? structuredClone(queueStats) : null;
    const target = liveRows.find((r) => sameTokenId(r.id, tokenId));
    const st = String(target?.status || '').toLowerCase();
    const wasActive = st === 'waiting' || st === 'arrived' || st === 'in_consultation';

    setLoadingTokenId(tid);
    setLiveRows((rows) => rows.filter((r) => !sameTokenId(r.id, tokenId)));
    setQueueStats((s) => {
      if (!s) return s;
      const total = Math.max(0, Number(s.total ?? 0) - 1);
      const active = wasActive ? Math.max(0, Number(s.active ?? 0) - 1) : Number(s.active ?? 0);
      return { ...s, total, active };
    });

    try {
      await deleteQueueToken(tokenId);
      toast.success('Token cancelled');
    } catch (e) {
      setLiveRows(prev);
      if (prevStats) setQueueStats(prevStats);
      toast.error(getApiErrorDetail(e));
    } finally {
      setLoadingTokenId(null);
    }
  };

  const total = queueStats?.total ?? liveRows.length;
  const active = queueStats?.active ?? liveRows.length;
  const completed = queueStats?.completed ?? completedRows.length;

  if (!clinicId) {
    return <p className="text-slate-600">No clinic linked to this account.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-900">Live queue</h2>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
              Date
              <input
                type="date"
                value={queueDate}
                onChange={(e) => setQueueDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            {stream.isConnected ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black uppercase tracking-wide text-emerald-800">
                <Radio className="h-3.5 w-3.5 text-emerald-600" />
                Live
              </span>
            ) : (
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold uppercase text-slate-600">
                Polling
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center sm:gap-4">
          <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
            <p className="text-[10px] font-bold uppercase text-slate-400">Total</p>
            <p className="text-xl font-black text-slate-900">{total}</p>
          </div>
          <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
            <p className="text-[10px] font-bold uppercase text-slate-400">Active</p>
            <p className="text-xl font-black text-blue-600">{active}</p>
          </div>
          <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-100">
            <p className="text-[10px] font-bold uppercase text-slate-400">Done</p>
            <p className="text-xl font-black text-emerald-600">{completed}</p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Token</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Slot</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {liveRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No active tokens.
                </td>
              </tr>
            ) : (
              liveRows.map((row) => (
                <tr key={row.id} className="bg-white">
                  <td className="px-4 py-3 font-bold">#{row.token_number ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.patient_name || 'Walk-in'}</td>
                  <td className="px-4 py-3 text-slate-600">{row.doctor_name || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {row.slot_start_time
                      ? `${formatTime12(row.slot_start_time)}${row.slot_end_time ? ` – ${formatTime12(row.slot_end_time)}` : ''}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-700">
                    {String(row.status || '').replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      {row.status === 'waiting' && (
                        <button
                          type="button"
                          disabled={loadingTokenId === String(row.id)}
                          onClick={() => void runArrived(row.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {loadingTokenId === String(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          Arrived
                        </button>
                      )}
                      {canShift(row.status) && (
                        <button
                          type="button"
                          disabled={loadingTokenId === String(row.id)}
                          onClick={() => void runShift(row.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 disabled:opacity-50"
                        >
                          {loadingTokenId === String(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          Shift
                        </button>
                      )}
                      {canCancel(row.status) && (
                        <button
                          type="button"
                          disabled={loadingTokenId === String(row.id)}
                          onClick={() => void runCancel(row.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50"
                        >
                          {loadingTokenId === String(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : null}
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {completedRows.length > 0 && (
        <div>
          <h3 className="mb-2 text-lg font-black text-slate-900">Completed today</h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Doctor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {completedRows.slice(0, 25).map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2 font-bold">#{row.token_number ?? '—'}</td>
                    <td className="px-4 py-2">{row.patient_display_name || row.patient_name || '—'}</td>
                    <td className="px-4 py-2 text-slate-600">{row.doctor_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
