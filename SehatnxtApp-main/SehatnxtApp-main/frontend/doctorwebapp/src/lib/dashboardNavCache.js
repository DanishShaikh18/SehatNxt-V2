import { getAccessToken } from '@/services/api';

/**
 * In-memory + sessionStorage cache so dashboard routes restore quickly after
 * remount, back/forward, or a full page refresh (same tab session).
 * Stale-while-revalidate: background refresh still runs; entries expire after TTL
 * or when the access token no longer matches.
 */
export const DASHBOARD_NAV_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const STORAGE_PREFIX = 'sehatnxt:dashboardNav:v1:';
const SK_DOCTOR = `${STORAGE_PREFIX}doctor`;
const SK_MAIN_OWNER = `${STORAGE_PREFIX}mainOwner`;
const SK_RECEPTIONIST = `${STORAGE_PREFIX}receptionist`;

function isFresh(entry) {
  if (!entry?.at || !entry.token) return false;
  const token = getAccessToken();
  if (!token || token !== entry.token) return false;
  return Date.now() - entry.at < DASHBOARD_NAV_CACHE_TTL_MS;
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
    /* quota, private mode, or serialization size */
  }
}

function storageRemove(key) {
  try {
    sessionStorage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

let doctorNav = null;

export function readDoctorDashboardNavCache() {
  if (!isFresh(doctorNav)) {
    const disk = storageGet(SK_DOCTOR);
    if (disk && isFresh(disk)) {
      doctorNav = disk;
    } else {
      doctorNav = null;
      if (disk) storageRemove(SK_DOCTOR);
    }
  }
  if (!isFresh(doctorNav)) return null;
  return {
    doctorId: doctorNav.doctorId,
    snapshot: doctorNav.snapshot,
    tokens: doctorNav.tokens,
  };
}

export function writeDoctorDashboardNavCache({ doctorId, snapshot, tokens }) {
  const token = getAccessToken();
  if (!token || doctorId == null) return;
  doctorNav = {
    at: Date.now(),
    token,
    doctorId,
    snapshot: snapshot != null ? { ...snapshot } : null,
    tokens: Array.isArray(tokens) ? [...tokens] : [],
  };
  storageSet(SK_DOCTOR, doctorNav);
}

export function invalidateDoctorDashboardNavCache() {
  doctorNav = null;
  storageRemove(SK_DOCTOR);
}

let mainOwnerNav = null;

export function readMainOwnerDashboardNavCache() {
  if (!isFresh(mainOwnerNav)) {
    const disk = storageGet(SK_MAIN_OWNER);
    if (disk && isFresh(disk)) {
      mainOwnerNav = disk;
    } else {
      mainOwnerNav = null;
      if (disk) storageRemove(SK_MAIN_OWNER);
    }
  }
  if (!isFresh(mainOwnerNav)) return null;
  return {
    clinicId: mainOwnerNav.clinicId,
    doctors: mainOwnerNav.doctors,
    receptionists: mainOwnerNav.receptionists,
    queueStats: mainOwnerNav.queueStats,
  };
}

export function writeMainOwnerDashboardNavCache({ clinicId, doctors, receptionists, queueStats }) {
  const token = getAccessToken();
  if (!token) return;
  mainOwnerNav = {
    at: Date.now(),
    token,
    clinicId: clinicId ?? null,
    doctors: Array.isArray(doctors) ? [...doctors] : [],
    receptionists: Array.isArray(receptionists) ? [...receptionists] : [],
    queueStats: queueStats
      ? { ...queueStats }
      : { totalPatients: 0, completed: 0, avgMin: null },
  };
  storageSet(SK_MAIN_OWNER, mainOwnerNav);
}

export function invalidateMainOwnerDashboardNavCache() {
  mainOwnerNav = null;
  storageRemove(SK_MAIN_OWNER);
}

let receptionistNav = null;

export function readReceptionistDashboardNavCache(queueDate) {
  if (!queueDate) return null;

  const payloadFrom = (entry) => {
    if (!entry || entry.queueDate !== queueDate) return null;
    return {
      clinicId: entry.clinicId,
      queueDate: entry.queueDate,
      metrics: entry.metrics,
      queueRows: entry.queueRows,
    };
  };

  if (isFresh(receptionistNav) && receptionistNav.queueDate === queueDate) {
    return payloadFrom(receptionistNav);
  }

  const disk = storageGet(SK_RECEPTIONIST);
  if (disk && isFresh(disk) && disk.queueDate === queueDate) {
    receptionistNav = disk;
    return payloadFrom(receptionistNav);
  }
  if (disk && !isFresh(disk)) storageRemove(SK_RECEPTIONIST);
  return null;
}

export function writeReceptionistDashboardNavCache({ queueDate, clinicId, metrics, queueRows }) {
  const token = getAccessToken();
  if (!token || !queueDate) return;
  receptionistNav = {
    at: Date.now(),
    token,
    queueDate,
    clinicId: clinicId ?? null,
    metrics: metrics ? { ...metrics } : { total: 0, active: 0, completed: 0, pending_follow_ups: 0 },
    queueRows: Array.isArray(queueRows) ? [...queueRows] : [],
  };
  storageSet(SK_RECEPTIONIST, receptionistNav);
}

export function invalidateReceptionistDashboardNavCache() {
  receptionistNav = null;
  storageRemove(SK_RECEPTIONIST);
}
