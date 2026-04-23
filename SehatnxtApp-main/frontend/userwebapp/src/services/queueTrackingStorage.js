const KEY = 'queue_tracking_session';

export async function saveQueueTrackingSession(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export async function loadQueueTrackingSession() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.doctorId || !parsed.queueDate || parsed.myTokenNumber == null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearQueueTrackingSession() {
  localStorage.removeItem(KEY);
}
