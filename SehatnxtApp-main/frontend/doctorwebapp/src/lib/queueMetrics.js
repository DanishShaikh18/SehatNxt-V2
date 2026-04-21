/** Aggregate queue token lists for dashboard stats (matches backend TokenStatus). */

export function todayIsoLocal() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * @param {Array<{ status?: string, consultation_start_time?: string | null, consultation_end_time?: string | null }>} tokens
 */
export function aggregateQueueTokens(tokens) {
  const list = Array.isArray(tokens) ? tokens : [];
  let totalPatients = 0;
  let completed = 0;
  let activePatients = 0;
  const durations = [];

  for (const t of list) {
    const s = t.status;
    if (s === 'cancelled') continue;
    totalPatients += 1;
    if (s === 'completed') {
      completed += 1;
      const st = t.consultation_start_time;
      const en = t.consultation_end_time;
      if (st && en) {
        const mins = (new Date(en).getTime() - new Date(st).getTime()) / 60000;
        if (mins > 0 && mins < 24 * 60) durations.push(mins);
      }
    } else if (s === 'waiting' || s === 'arrived' || s === 'in_consultation') {
      activePatients += 1;
    }
  }

  let avgMin = null;
  if (durations.length) {
    avgMin = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
  }

  return { totalPatients, completed, activePatients, avgMin };
}
