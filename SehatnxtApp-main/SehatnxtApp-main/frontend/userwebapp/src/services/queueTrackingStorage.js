const KEY = 'queue_tracking_session';

export async function saveQueueTrackingSession(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export async function loadQueueTrackingSession() {
  try {
    const primary = localStorage.getItem(KEY);
    if (primary) {
      const parsed = JSON.parse(primary);
      if (parsed.doctorId && parsed.queueDate && parsed.myTokenNumber != null) return parsed;
    }
    // Backward compatibility for older flow written by booking success.
    const legacy = localStorage.getItem('queue_session');
    if (!legacy) return null;
    const parsedLegacy = JSON.parse(legacy);
    if (!parsedLegacy.doctorId || !parsedLegacy.queueDate || parsedLegacy.myTokenNumber == null) return null;
    return parsedLegacy;
  } catch {
    return null;
  }
}

export async function clearQueueTrackingSession() {
  localStorage.removeItem(KEY);
}
