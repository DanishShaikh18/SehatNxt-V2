"use client";
import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fetchAvailableSlots } from '@/services/clinicApi';
import { slotHasServerBreakFlag } from '@/lib/slotScheduledBreaks';
import { getApiErrorDetail } from '@/lib/apiError';
import { toast } from 'sonner';

const PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

function formatTime12(raw) {
  if (!raw) return '—';
  const s = String(raw);
  const iso = s.includes('T') ? s : `1970-01-01T${s}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime())
    ? s.slice(0, 5)
    : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

/**
 * Slots grouped by Morning / Afternoon / Evening / Night (API + fallback).
 * onPickAvailable({ type: 'walkin', slot })
 */
export default function QueueSlotBoard({ doctorId, queueDate, selectedSlotId, onPickAvailable, clinicId = null }) {
  const [grouped, setGrouped] = useState(() =>
    Object.fromEntries(PERIODS.map((p) => [p, []])),
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!doctorId || !queueDate) {
      setGrouped(Object.fromEntries(PERIODS.map((p) => [p, []])));
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetchAvailableSlots(doctorId, queueDate, { clinicId });
        if (!cancelled) setGrouped(res.grouped);
      } catch (err) {
        if (!cancelled) {
          setGrouped(Object.fromEntries(PERIODS.map((p) => [p, []])));
          toast.error(getApiErrorDetail(err, 'Could not load slots'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doctorId, queueDate, clinicId]);

  const totalSlots = useMemo(
    () => PERIODS.reduce((n, p) => n + (grouped[p]?.length || 0), 0),
    [grouped],
  );

  if (loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <span className="text-sm font-medium text-slate-600">Loading slots…</span>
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
    <div className="space-y-10">
      {PERIODS.map((period) => {
        const slots = grouped[period] || [];
        if (slots.length === 0) return null;
        return (
          <div key={period}>
            <h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-black tracking-wide text-slate-700">
              {period}
            </h3>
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
          </div>
        );
      })}
    </div>
  );
}
