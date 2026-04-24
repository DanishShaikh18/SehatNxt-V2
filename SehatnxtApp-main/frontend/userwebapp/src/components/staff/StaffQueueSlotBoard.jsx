import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAvailableSlotsGrouped } from '@/services/staffClinic';
import { todayYyyyMmDd, addDaysIso } from '@/lib/dateLocal';

const PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];
const emptyGrouped = () => Object.fromEntries(PERIODS.map((p) => [p, []]));

function normalizeSlotsGrouped(res) {
  if (!res || typeof res !== 'object' || Array.isArray(res)) return emptyGrouped();
  if (res.grouped && typeof res.grouped === 'object') {
    const out = emptyGrouped();
    for (const p of PERIODS) out[p] = Array.isArray(res.grouped[p]) ? res.grouped[p] : [];
    return out;
  }
  const out = emptyGrouped();
  for (const p of PERIODS) {
    if (Array.isArray(res[p])) out[p] = res[p];
  }
  return out;
}

function formatTime12(raw) {
  if (!raw) return '—';
  const s = String(raw);
  const iso = s.includes('T') ? s : `1970-01-01T${s}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime())
    ? s.slice(0, 5)
    : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

function cacheKeyInternal(doctorId, dateIso) {
  return `${doctorId}_${dateIso}`;
}

export default function StaffQueueSlotBoard({ doctorId, queueDate, selectedSlotId, onPick, slotCacheRef }) {
  const [grouped, setGrouped] = useState(() => emptyGrouped());
  const [loading, setLoading] = useState(false);
  const internalMap = useRef(new Map());
  const inflight = useRef(new Map());

  const loadSlots = useCallback(
    async (dateIso, { silent = false } = {}) => {
      if (!doctorId || !dateIso) return null;
      const sk = cacheKeyInternal(doctorId, dateIso);
      if (slotCacheRef?.current?.[sk]) return slotCacheRef.current[sk];
      if (internalMap.current.has(sk)) return internalMap.current.get(sk);

      let p = inflight.current.get(sk);
      if (!p) {
        p = fetchAvailableSlotsGrouped(doctorId, dateIso)
          .then((res) => {
            const g = normalizeSlotsGrouped(res);
            internalMap.current.set(sk, g);
            if (slotCacheRef?.current) slotCacheRef.current[sk] = g;
            return g;
          })
          .catch((err) => {
            inflight.current.delete(sk);
            throw err;
          })
          .finally(() => inflight.current.delete(sk));
        inflight.current.set(sk, p);
      }
      try {
        return await p;
      } catch (err) {
        if (!silent) throw err;
        return null;
      }
    },
    [doctorId, slotCacheRef],
  );

  useEffect(() => {
    if (!doctorId || !queueDate) return;
    const t0 = todayYyyyMmDd();
    const dates = Array.from({ length: 7 }, (_, i) => addDaysIso(t0, i)).filter((d) => d !== queueDate);
    void Promise.all(dates.map((iso) => loadSlots(iso, { silent: true }).catch(() => null)));
  }, [doctorId, queueDate, loadSlots]);

  useEffect(() => {
    if (!doctorId || !queueDate) {
      setGrouped(emptyGrouped());
      return;
    }
    let c = false;
    const sk = cacheKeyInternal(doctorId, queueDate);
    const hit = slotCacheRef?.current?.[sk] || internalMap.current.get(sk);
    if (hit) setGrouped(hit);
    else setLoading(true);

    (async () => {
      try {
        const g = await loadSlots(queueDate);
        if (!c && g) setGrouped(g);
      } catch {
        if (!c && !hit) setGrouped(emptyGrouped());
      } finally {
        if (!c) setLoading(false);
      }
    })();
    return () => {
      c = true;
    };
  }, [doctorId, queueDate, loadSlots, slotCacheRef]);

  const total = useMemo(
    () => PERIODS.reduce((n, p) => n + (grouped[p]?.length || 0), 0),
    [grouped],
  );

  if (loading && total === 0) {
    return <div className="h-40 animate-pulse rounded-2xl bg-slate-200/80" />;
  }

  if (total === 0) {
    return <p className="text-sm text-slate-500">No slots for this day.</p>;
  }

  return (
    <div className="space-y-8">
      {PERIODS.map((period) => {
        const slots = grouped[period] || [];
        if (!slots.length) return null;
        return (
          <div key={period}>
            <h4 className="mb-2 border-b border-slate-100 pb-2 text-xs font-black uppercase text-slate-500">
              {period}
            </h4>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {slots.map((s) => {
                const free = (s.available ?? 0) > 0;
                const selected = selectedSlotId != null && String(selectedSlotId) === String(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!free}
                    onClick={() => free && onPick?.(s)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                      selected
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : free
                          ? 'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-300'
                          : 'cursor-not-allowed border-slate-300 bg-slate-100 text-slate-400'
                    }`}
                  >
                    <div>
                      {formatTime12(s.start_time)}
                      {s.end_time ? ` – ${formatTime12(s.end_time)}` : ''}
                    </div>
                    <div className="mt-0.5 text-[10px] font-medium opacity-80">
                      {free ? `${s.available ?? 0} left` : 'Full'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
