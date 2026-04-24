/** While server/realtime may echo stale rows, keep optimistic copies for ids in `pending` (Set of string ids). */
export function mergeLiveRowsWithPending(prev, next, pending) {
  if (!pending?.size) return next;
  const prevById = new Map((prev || []).map((r) => [String(r.id), r]));
  const out = [];
  for (const t of next || []) {
    const tid = String(t.id);
    if (pending.has(tid)) {
      const old = prevById.get(tid);
      if (old) out.push(old);
      continue;
    }
    out.push(t);
  }
  return out;
}

export function mergeCompletedWithPending(prev, next, pending) {
  if (!pending?.size) return next;
  const nextList = Array.isArray(next) ? next : [];
  const pick = new Map();
  for (const row of prev || []) {
    const id = String(row.id);
    if (pending.has(id)) pick.set(id, row);
  }
  const merged = nextList.map((r) => {
    const id = String(r.id);
    const optimistic = pick.get(id);
    return optimistic ? { ...r, ...optimistic } : r;
  });
  const nextIds = new Set(nextList.map((r) => String(r.id)));
  for (const [id, row] of pick) {
    if (!nextIds.has(id)) merged.unshift(row);
  }
  return merged;
}

function formatTime12(raw) {
  if (!raw) return '—';
  const iso = String(raw).includes('T') ? String(raw) : `1970-01-01T${String(raw)}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(raw).slice(0, 5);
  return dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

/** Apply reorder API payload onto a queue token row (slot fields). */
export function mergeReorderTokenRow(row, res) {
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
}
