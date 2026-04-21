/**
 * Client-side scheduled-break helpers (align with backend queue overlap check).
 * Used to enrich slot lists when the slots API omits `during_scheduled_break`
 * or when staff loads slots with a clinic context.
 */

/** @param {unknown} t */
function timeStrToMinutes(t) {
  const s = String(t ?? '').trim();
  if (!s) return null;
  const part = s.includes('T') ? s.split('T')[1] : s;
  const segs = part.split(':');
  const hh = parseInt(segs[0], 10);
  const mm = parseInt(segs[1] ?? '0', 10);
  if (!Number.isFinite(hh)) return null;
  return hh * 60 + (Number.isFinite(mm) ? mm : 0);
}

/**
 * Same predicate as backend `_slot_overlaps_scheduled_break`:
 * slot_start < break_end && slot_end > break_start (wall-clock same day).
 */
export function wallClockIntervalsOverlap(slotStart, slotEnd, breakStart, breakEnd) {
  const a0 = timeStrToMinutes(slotStart);
  const a1 = timeStrToMinutes(slotEnd);
  const b0 = timeStrToMinutes(breakStart);
  const b1 = timeStrToMinutes(breakEnd);
  if (a0 == null || a1 == null || b0 == null || b1 == null) return false;
  return a0 < b1 && a1 > b0;
}

/** @param {Record<string, unknown>} slot */
export function slotHasServerBreakFlag(slot) {
  if (!slot || typeof slot !== 'object') return false;
  const v = slot.during_scheduled_break ?? slot.duringScheduledBreak;
  return v === true || v === 1 || v === 'true' || v === '1';
}

/**
 * @param {Record<string, unknown>} slot
 * @param {Array<Record<string, unknown>>} breakRows from GET scheduled-breaks
 */
export function slotOverlapsAnyScheduledBreak(slot, breakRows) {
  const rows = Array.isArray(breakRows) ? breakRows : [];
  if (!rows.length) return false;
  return rows.some((br) =>
    wallClockIntervalsOverlap(slot.start_time, slot.end_time, br.start_time, br.end_time),
  );
}

/**
 * @param {Record<string, unknown>} slot
 * @param {Array<Record<string, unknown>>} breakRows
 */
export function enrichSlotWithScheduledBreaks(slot, breakRows) {
  const overlaps = slotOverlapsAnyScheduledBreak(slot, breakRows);
  const server = slotHasServerBreakFlag(slot);
  const during = server || overlaps;
  const next = { ...slot, during_scheduled_break: during };
  if (during) {
    next.available = 0;
  }
  return next;
}

/**
 * @param {Array<Record<string, unknown>>} flatSlots
 * @param {Array<Record<string, unknown>>} breakRows
 */
export function applyBreakRowsToSlotsFlat(flatSlots, breakRows) {
  const list = Array.isArray(flatSlots) ? flatSlots : [];
  if (!Array.isArray(breakRows) || breakRows.length === 0) {
    return list.map((s) => ({ ...s }));
  }
  return list.map((s) => enrichSlotWithScheduledBreaks(s, breakRows));
}
