export function getApiErrorDetail(err, fallback = 'Request failed') {
  if (err == null) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err.message === 'string' && err.message.trim() !== '') return err.message;
  if (typeof err.detail === 'string') return err.detail;
  if (Array.isArray(err.detail)) {
    const first = err.detail[0];
    if (first?.msg) return first.msg;
  }
  return fallback;
}
