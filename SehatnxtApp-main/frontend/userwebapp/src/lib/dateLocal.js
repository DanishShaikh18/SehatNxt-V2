export function todayYyyyMmDd() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoYyyyMmDd, deltaDays) {
  const d = new Date(`${isoYyyyMmDd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoYyyyMmDd;
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
