"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { List } from 'react-window';
import { fetchAvailableSlots } from '@/services/clinicApi';
import { slotHasServerBreakFlag } from '@/lib/slotScheduledBreaks';
import { getApiErrorDetail } from '@/lib/apiError';
import { todayLocalYyyyMmDd } from '@/lib/dateLocal';
import { toast } from 'sonner';

const PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

const emptyGrouped = () => Object.fromEntries(PERIODS.map((p) => [p, []]));

function formatTime12(raw) {
  if (!raw) return '—';
  const s = String(raw);
  const iso = s.includes('T') ? s : `1970-01-01T${s}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime())
    ? s.slice(0, 5)
    : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

function addDaysIso(isoYyyyMmDd, deltaDays) {
  const d = new Date(`${isoYyyyMmDd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoYyyyMmDd;
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function cacheKey(doctorId, queueDate, clinicId) {
  return `${doctorId}|${queueDate}|${clinicId ?? ''}`;
}

function SlotGridSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 15 }, (_, i) => (
          <div
            key={i}
            className="h-[72px] animate-pulse rounded-2xl bg-slate-200/80"
            style={{ animationDelay: `${(i % 5) * 40}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Slots grouped by Morning / Afternoon / Evening / Night (API + fallback).
 * onPickAvailable({ type: 'walkin', slot })
 *
 * - In-memory cache + in-flight dedupe (instant when revisiting date/doctor).
 * - Prefetches today + next 6 calendar days (parallel) when doctor + clinic are known.
 * - Optional `slotCacheRef` (parent-owned plain object) uses keys `doctorId_date` for cross-screen warm cache.
 */
function QueueSlotBoard({
  doctorId,
  queueDate,
  selectedSlotId,
  onPickAvailable,
  clinicId = null,
  slotCacheRef = null,
}) {
  const [grouped, setGrouped] = useState(() => emptyGrouped());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const cacheRef = useRef(new Map());
  const inflightRef = useRef(new Map());

  const sharedKey = useCallback(
    (dateIso) => (doctorId && dateIso ? `${doctorId}_${dateIso}` : null),
    [doctorId],
  );

  const loadSlots = useCallback(
    async (dateIso, { silent = false } = {}) => {
      if (!doctorId || !dateIso) return null;
      const sk = slotCacheRef ? sharedKey(dateIso) : null;
      if (sk && slotCacheRef.current[sk]) {
        return slotCacheRef.current[sk];
      }
      const key = cacheKey(doctorId, dateIso, clinicId);
      if (cacheRef.current.has(key)) {
        return cacheRef.current.get(key);
      }
      let p = inflightRef.current.get(key);
      if (!p) {
        p = fetchAvailableSlots(doctorId, dateIso, { clinicId })
          .then((res) => {
            const g = res?.grouped && typeof res.grouped === 'object' ? res.grouped : emptyGrouped();
            cacheRef.current.set(key, g);
            if (slotCacheRef && sk) {
              slotCacheRef.current[sk] = g;
            }
            return g;
          })
          .catch((err) => {
            inflightRef.current.delete(key);
            throw err;
          })
          .finally(() => {
            inflightRef.current.delete(key);
          });
        inflightRef.current.set(key, p);
      }
      try {
        return await p;
      } catch (err) {
        if (!silent) throw err;
        return null;
      }
    },
    [doctorId, clinicId, slotCacheRef, sharedKey],
  );

  /** Prefetch rolling week (today local +6) in parallel for snappy date switches. */
  useEffect(() => {
    if (!doctorId || !clinicId) return;
    const t0 = todayLocalYyyyMmDd();
    const dates = Array.from({ length: 7 }, (_, i) => addDaysIso(t0, i)).filter((iso) => iso !== queueDate);
    void Promise.all(dates.map((iso) => loadSlots(iso, { silent: true }).catch(() => null)));
  }, [doctorId, clinicId, loadSlots, queueDate]);

  useEffect(() => {
    if (!doctorId || !queueDate) {
      setGrouped(emptyGrouped());
      setLoading(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    const key = cacheKey(doctorId, queueDate, clinicId);
    const sk = sharedKey(queueDate);
    const sharedCached = sk && slotCacheRef ? slotCacheRef.current[sk] : null;
    const cached = sharedCached || cacheRef.current.get(key);

    if (cached) {
      setGrouped(cached);
      setLoading(false);
      setLoadError(null);
    } else {
      setLoading(true);
      setLoadError(null);
    }

    (async () => {
      try {
        const g = await loadSlots(queueDate);
        if (cancelled || !g) return;
        setGrouped(g);
        setLoadError(null);
      } catch (err) {
        if (cancelled) return;
        if (!cached) setGrouped(emptyGrouped());
        setLoadError(getApiErrorDetail(err, 'Could not load slots'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [doctorId, queueDate, clinicId, loadSlots, slotCacheRef, sharedKey]);

  const totalSlots = useMemo(
    () => PERIODS.reduce((n, p) => n + (grouped[p]?.length || 0), 0),
    [grouped],
  );

  const retry = () => {
    if (!doctorId || !queueDate) return;
    const key = cacheKey(doctorId, queueDate, clinicId);
    const sk = sharedKey(queueDate);
    if (sk && slotCacheRef) delete slotCacheRef.current[sk];
    cacheRef.current.delete(key);
    setLoadError(null);
    setLoading(true);
    void (async () => {
      try {
        const g = await loadSlots(queueDate);
        if (g) setGrouped(g);
      } catch (err) {
        setLoadError(getApiErrorDetail(err, 'Could not load slots'));
        toast.error(getApiErrorDetail(err, 'Could not load slots'));
      } finally {
        setLoading(false);
      }
    })();
  };

  if (loading && totalSlots === 0 && !loadError) {
    return <SlotGridSkeleton />;
  }

  if (loadError && totalSlots === 0) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-rose-200 bg-rose-50/50 px-4 py-8">
        <p className="text-center text-sm font-medium text-rose-800">{loadError}</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-2xl bg-[#2563eb] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (totalSlots === 0) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4">
        <p className="text-center text-sm font-medium text-slate-500">
          No slots for this day — check that the doctor has joined a clinic and has working hours in their profile
          for this weekday.
        </p>
      </div>
    );
  }

  return (
    <div className="relative space-y-10">
      {loading && (
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-2 w-2 animate-pulse rounded-full bg-blue-500 shadow-[0_0_8px_rgba(37,99,235,0.8)]" title="Refreshing slots…" />
      )}
      {PERIODS.map((period) => {
        const slots = grouped[period] || [];
        if (slots.length === 0) return null;
        return (
          <div key={period}>
            <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-black tracking-wide text-slate-700">
              {period}
            </h3>
            {slots.length > 20 ? (
              <List
                rowComponent={({
                  index,
                  style,
                  slots: rowSlots,
                  selectedSlotId: rowSelectedSlotId,
                  onPickAvailable: onRowPickAvailable,
                }) => {
                  const s = rowSlots[index];
                  const inBreak = slotHasServerBreakFlag(s);
                  const free = !inBreak && (s.available ?? 0) > 0;
                  const selected = rowSelectedSlotId != null && String(rowSelectedSlotId) === String(s.id);
                  return (
                    <div style={style} className="px-0.5 py-1">
                      <button
                        key={s.id}
                        type="button"
                        disabled={inBreak || !free}
                        onClick={() => {
                          if (!free || inBreak) return;
                          onRowPickAvailable?.({ type: 'walkin', slot: s });
                        }}
                        className={`w-full rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition-all ${
                          inBreak
                            ? 'cursor-default border-amber-200 bg-amber-50 text-amber-900 ring-1 ring-amber-100'
                            : selected
                              ? 'border-[#2563eb] bg-[#2563eb] text-white shadow-md ring-2 ring-blue-200'
                              : free
                                ? 'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-300 hover:bg-white'
                                : 'cursor-not-allowed border-slate-500 bg-slate-600 text-slate-100 opacity-95'
                        }`}
                      >
                        <div>
                          {formatTime12(s.start_time)}
                          {s.end_time ? (
                            <span
                              className={`font-normal ${
                                inBreak
                                  ? 'text-amber-800/90'
                                  : selected
                                    ? 'text-blue-100'
                                    : free
                                      ? 'text-slate-600'
                                      : 'text-slate-300'
                              }`}
                            >
                              {' '}
                              – {formatTime12(s.end_time)}
                            </span>
                          ) : null}
                        </div>
                        <div
                          className={`mt-1 text-[10px] font-medium ${
                            inBreak
                              ? 'font-bold uppercase tracking-wide text-amber-800'
                              : selected
                                ? 'text-blue-100'
                                : free
                                  ? 'text-slate-500'
                                  : 'text-slate-300'
                          }`}
                        >
                          {inBreak
                            ? 'Break'
                            : `${s.slot_duration != null ? `${s.slot_duration} min · ` : ''}${free ? `${s.available} left` : 'Booked'}`}
                        </div>
                      </button>
                    </div>
                  );
                }}
                rowCount={slots.length}
                rowHeight={72}
                rowProps={{ slots, selectedSlotId, onPickAvailable }}
                style={{ height: 360 }}
              />
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {slots.map((s) => {
                  const inBreak = slotHasServerBreakFlag(s);
                  const free = !inBreak && (s.available ?? 0) > 0;
                  const selected = selectedSlotId != null && String(selectedSlotId) === String(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={inBreak || !free}
                      onClick={() => {
                        if (!free || inBreak) return;
                        onPickAvailable?.({ type: 'walkin', slot: s });
                      }}
                      className={`rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition-all ${
                        inBreak
                          ? 'cursor-default border-amber-200 bg-amber-50 text-amber-900 ring-1 ring-amber-100'
                          : selected
                            ? 'border-[#2563eb] bg-[#2563eb] text-white shadow-md ring-2 ring-blue-200'
                            : free
                              ? 'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-300 hover:bg-white'
                              : 'cursor-not-allowed border-slate-500 bg-slate-600 text-slate-100 opacity-95'
                      }`}
                    >
                      <div>
                        {formatTime12(s.start_time)}
                        {s.end_time ? (
                          <span
                            className={`font-normal ${
                              inBreak
                                ? 'text-amber-800/90'
                                : selected
                                  ? 'text-blue-100'
                                  : free
                                    ? 'text-slate-600'
                                    : 'text-slate-300'
                            }`}
                          >
                            {' '}
                            – {formatTime12(s.end_time)}
                          </span>
                        ) : null}
                      </div>
                      <div
                        className={`mt-1 text-[10px] font-medium ${
                          inBreak
                            ? 'font-bold uppercase tracking-wide text-amber-800'
                            : selected
                              ? 'text-blue-100'
                              : free
                                ? 'text-slate-500'
                                : 'text-slate-300'
                        }`}
                      >
                        {inBreak
                          ? 'Break'
                          : `${s.slot_duration != null ? `${s.slot_duration} min · ` : ''}${free ? `${s.available} left` : 'Booked'}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default React.memo(QueueSlotBoard);
