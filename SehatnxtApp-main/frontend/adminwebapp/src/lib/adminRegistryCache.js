const KEY = 'sehatnxt_admin_pending_rows_v1';

export function readPendingRegistryCache() {
  try {
    const s = sessionStorage.getItem(KEY);
    if (!s) return null;
    const p = JSON.parse(s);
    return Array.isArray(p) ? p : null;
  } catch {
    return null;
  }
}

export function writePendingRegistryCache(rows) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(rows));
  } catch {
    /* quota / private mode */
  }
}

export function clearPendingRegistryCache() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
