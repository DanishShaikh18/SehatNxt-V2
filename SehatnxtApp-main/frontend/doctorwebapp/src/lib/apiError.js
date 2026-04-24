/**
 * Normalize axios / FastAPI errors after interceptors reject with `error` objects.
 * Backend shape: { success: false, message, error: { code, detail } } or FastAPI validation.
 */
export function getApiErrorDetail(err, fallback = 'Request failed') {
  if (err == null) return fallback;
  if (typeof err === 'string') return err;

  const code = err.code;
  if (code === 'WALKIN_SLOT_REQUIRED_ON_BREAK_DAY') {
    return (
      err.detail ||
      'This day has scheduled breaks. Pick a time slot for the walk-in (queue assign screen).'
    );
  }
  if (code === 'SLOT_BLOCKED_BY_BREAK') {
    return err.detail || 'That time is in a scheduled break and cannot be booked.';
  }
  const msg = typeof err.message === 'string' ? err.message : '';
  // Axios timeout / proxy ECONNRESET — show actionable text instead of raw "timeout of 30000ms exceeded"
  if (code === 'ECONNABORTED' || /timeout of \d+ms exceeded/i.test(msg)) {
    return (
      'Request timed out. The API may be slow or unreachable — check that the backend is running ' +
      '(uvicorn on port 8000), then try again.'
    );
  }
  if (code === 'ECONNRESET' || code === 'ECONNREFUSED' || /ECONNRESET/i.test(msg)) {
    return (
      'Connection to the API was lost (server closed or restarted). Refresh the page, confirm uvicorn ' +
      'is running, and try again.'
    );
  }
  if (!err.response && err.request) {
    return 'No response from the server. Start the backend API or check the Vite proxy target (port 8000).';
  }

  // API often sends a generic `message` plus the real Postgres / stack info in `error.detail`.
  if (typeof err.detail === 'string' && err.detail.trim() !== '') {
    if (err.code === 'DATABASE_ERROR' || err.code === 'DATABASE_UNAVAILABLE') {
      return err.detail;
    }
  }

  if (typeof err.message === 'string' && err.message.trim() !== '') return err.message;
  if (typeof err.detail === 'string') return err.detail;
  if (err.error && typeof err.error.detail === 'string') return err.error.detail;
  if (Array.isArray(err.detail)) {
    const first = err.detail[0];
    if (first?.msg) return first.msg;
  }
  if (err.message && typeof err.message === 'string' && !err.message.startsWith('Request failed with status code')) {
    return err.message;
  }
  const ax = err.response?.data;
  if (ax && typeof ax === 'object') {
    if (typeof ax.error?.detail === 'string') return ax.error.detail;
    if (typeof ax.message === 'string' && ax.success === false) return ax.message;
  }
  return fallback;
}

/**
 * True when the API indicates missing/forbidden resource — show empty dashboard, not an error toast.
 * Handles axios errors (`.response.status`) and plain objects from the API interceptor (`detail`).
 */
export function isBenignDashboardDataError(err) {
  if (err == null) return false;
  const status = err.response?.status ?? err.status;
  if (status === 404 || status === 403) return true;
  const code = err.code;
  if (code === 'INSUFFICIENT_PERMISSIONS' || code === 'CLINIC_NOT_FOUND') return true;
  const d = typeof err.detail === 'string' ? err.detail.trim().toLowerCase() : '';
  if (d === 'not found' || d === 'forbidden') return true;
  return false;
}

/** Backend rejects a second "complete" on an already-completed token (double submit / stale UI). */
export function isBenignQueueCompleteDuplicateError(err) {
  const ax = err?.response?.data;
  const code = err?.code || ax?.error?.code || ax?.code;
  if (code !== 'INVALID_STATUS_TRANSITION') return false;
  const text = String(
    ax?.message || ax?.error?.detail || getApiErrorDetail(err, '') || '',
  ).toLowerCase();
  return (
    text.includes("from 'completed'") ||
    (text.includes('completed') && text.includes("to 'completed'"))
  );
}

/** True for timeouts, no response, connection refused — user should see a toast. */
export function isConnectionFailure(err) {
  if (err == null) return false;
  const c = err.code;
  if (c === 'ECONNABORTED' || c === 'ECONNRESET' || c === 'ECONNREFUSED' || c === 'ERR_NETWORK') return true;
  const msg = typeof err.message === 'string' ? err.message : '';
  if (msg === 'Network Error') return true;
  if (/timeout of \d+ms exceeded/i.test(msg)) return true;
  if (!err.response && err.request) return true;
  return false;
}
