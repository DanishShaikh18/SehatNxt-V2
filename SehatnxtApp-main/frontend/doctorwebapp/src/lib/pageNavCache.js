import { getAccessToken } from '@/services/api';
import { DASHBOARD_NAV_CACHE_TTL_MS } from '@/lib/dashboardNavCache';

/** Must match `LS` keys in `approvalPipeline.js` (avoid importing that module here — circular). */
const LS_CLINIC_ID = 'clinic_id';
const LS_USER_ROLE = 'user_role';

const STORAGE_PREFIX = 'sehatnxt:pageNav:v1:';
const mem = new Map();

function readSessionContext() {
  try {
    return {
      clinicId: localStorage.getItem(LS_CLINIC_ID),
      role: localStorage.getItem(LS_USER_ROLE),
    };
  } catch {
    return { clinicId: null, role: null };
  }
}

function contextMatches(stored) {
  if (!stored) return true;
  const cur = readSessionContext();
  return stored.clinicId === cur.clinicId && stored.role === cur.role;
}

function isFresh(entry) {
  if (!entry?.at || !entry.token) return false;
  const token = getAccessToken();
  if (!token || token !== entry.token) return false;
  return Date.now() - entry.at < DASHBOARD_NAV_CACHE_TTL_MS;
}

function storageKey(fullKey) {
  return `${STORAGE_PREFIX}${fullKey}`;
}

function storageGet(key) {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    try {
      sessionStorage?.removeItem(key);
    } catch {
      /* ignore */
    }
    return null;
  }
}

function storageSet(key, value) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota */
  }
}

function storageRemove(key) {
  try {
    sessionStorage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

/**
 * Read cached JSON payload for a logical page key (memory + sessionStorage).
 * Invalidates if token TTL expired or clinic/role context changed since write.
 */
export function readPageNavCache(fullKey) {
  const k = storageKey(fullKey);
  let entry = mem.get(k);
  if (!isFresh(entry)) {
    const disk = storageGet(k);
    if (disk && isFresh(disk)) {
      entry = disk;
      mem.set(k, entry);
    } else {
      entry = null;
      mem.delete(k);
      if (disk) storageRemove(k);
    }
  }
  if (!isFresh(entry) || !entry.payload) return null;
  const payload = { ...entry.payload };
  const ctx = payload._navCtx;
  delete payload._navCtx;
  if (!contextMatches(ctx)) {
    invalidatePageNavCache(fullKey);
    return null;
  }
  return payload;
}

export function writePageNavCache(fullKey, payload) {
  const token = getAccessToken();
  if (!token || !payload || typeof payload !== 'object') return;
  const k = storageKey(fullKey);
  const entry = {
    at: Date.now(),
    token,
    payload: { ...payload, _navCtx: readSessionContext() },
  };
  mem.set(k, entry);
  storageSet(k, entry);
}

/** Shallow-merge into existing cached payload (if any), then write. */
export function mergePageNavCache(fullKey, patch) {
  if (!patch || typeof patch !== 'object') return;
  const cur = readPageNavCache(fullKey) || {};
  writePageNavCache(fullKey, { ...cur, ...patch });
}

export function invalidatePageNavCache(fullKey) {
  const k = storageKey(fullKey);
  mem.delete(k);
  storageRemove(k);
}

export function invalidateAllPageNavCaches() {
  mem.clear();
  try {
    if (typeof sessionStorage === 'undefined') return;
    const keys = Object.keys(sessionStorage);
    for (const key of keys) {
      if (key.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}

/** Stable keys for known screens (include dimensions that affect fetched data). */
export const pageNavKeys = {
  /** Owner/receptionist doctor pickers + roster; keyed by clinic only. */
  queueClinicDoctorLists: (clinicId) => `queueDoctorLists|${String(clinicId || '')}`,
  queueManagement: (clinicId, queueDate, filterDoctorId) =>
    `queue|${String(clinicId || '')}|${queueDate}|${filterDoctorId}`,
  createBreakList: (clinicId, viewDate, selectedDoctorId, useMembersList) =>
    `breakList|${clinicId || ''}|${viewDate}|${selectedDoctorId}|${useMembersList ? '1' : '0'}`,
  clinicPage: () => 'clinic',
  patients: (role, clinicId) => `patients|${(role || '').toLowerCase()}|${clinicId ?? ''}`,
  profile: () => 'profile',
  settings: () => 'settings',
  assignPatientDraft: (clinicId) => `assignPatientDraft|${String(clinicId || '')}`,
};
