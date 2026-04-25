/**
 * Stage 2 platform verification — uses the same localStorage keys as doctorwebapp
 * (`approvalPipeline` LS). When both apps run on the same origin, changes sync instantly.
 * Different ports = different storage (use a reverse proxy or API in production).
 */

import api from './api.js';

const KEYS = {
  pending_platform_queue: 'pending_platform_queue',
  platform_approved_emails: 'platform_approved_emails',
  public_clinics_registry: 'public_clinics_registry',
  registered_users: 'registered_users',
};

/** Baseline directory (mirrors doctorwebapp MOCK_CLINICS for display). */
export const SEED_CLINICS = [
  { id: 'c1', name: 'City General Hospital', owner: 'Dr. Anand', location: 'Jodhpur, Rajasthan', fees: '₹500', type: 'Multi-Specialty' },
  { id: 'c2', name: 'Sehat Nxt Demo Clinic', owner: 'Dr. Rahul', location: 'Jaipur, Rajasthan', fees: '₹800', type: 'General' },
  { id: 'c3', name: 'Metro Health Centre', owner: 'Dr. Meera', location: 'Udaipur, Rajasthan', fees: '₹600', type: 'Multi-Specialty' },
];

function safeParse(json, fallback) {
  try {
    return JSON.parse(json || '');
  } catch {
    return fallback;
  }
}

export function getPendingPlatformQueue() {
  return safeParse(localStorage.getItem(KEYS.pending_platform_queue), []);
}

export function setPendingPlatformQueue(list) {
  localStorage.setItem(KEYS.pending_platform_queue, JSON.stringify(list));
}

export function getPendingVerifications() {
  return getPendingPlatformQueue().filter((r) => r.status === 'pending');
}

/**
 * Medical registry: pending platform verification — pending queue plus any
 * registered_users rows not yet verified (covers edge cases).
 */
export function getMedicalRegistryPending() {
  const pending = getPendingPlatformQueue().filter((r) => r.status === 'pending');
  const registered = getRegisteredUsers();
  const map = new Map();

  for (const p of pending) {
    const email = (p.email || '').trim().toLowerCase();
    const reg = registered.find((r) => (r.email || '').toLowerCase() === email);
    map.set(email, { ...reg, ...p });
  }

  for (const u of registered) {
    const email = (u.email || '').trim().toLowerCase();
    const verified = u.is_platform_verified === true || u.is_platform_approved === true;
    if (verified) continue;
    if (!map.has(email)) map.set(email, u);
  }

  return Array.from(map.values());
}

export function removePendingPlatformUser(email) {
  const e = (email || '').trim().toLowerCase();
  setPendingPlatformQueue(
    getPendingPlatformQueue().filter((x) => (x.email || '').toLowerCase() !== e)
  );
}

export function getPlatformApprovedEmails() {
  return safeParse(localStorage.getItem(KEYS.platform_approved_emails), []);
}

export function markEmailPlatformApproved(email) {
  const e = (email || '').trim().toLowerCase();
  const list = getPlatformApprovedEmails();
  if (!list.includes(e)) {
    list.push(e);
    localStorage.setItem(KEYS.platform_approved_emails, JSON.stringify(list));
  }
}

export function patchRegisteredUser(email, patch) {
  const ev = (email || '').trim().toLowerCase();
  const list = safeParse(localStorage.getItem(KEYS.registered_users), []);
  const i = list.findIndex((u) => (u.email || '').toLowerCase() === ev);
  if (i < 0) return;
  list[i] = { ...list[i], ...patch };
  localStorage.setItem(KEYS.registered_users, JSON.stringify(list));
}

/**
 * Approve: whitelist email + remove from queue + flag registered user (if any).
 */
export function approvePlatformUser(email) {
  markEmailPlatformApproved(email);
  removePendingPlatformUser(email);
  patchRegisteredUser(email, { is_platform_approved: true, is_platform_verified: true });
}

/**
 * Optional backend PATCH; falls back to local approve when API is unavailable.
 */
export async function verifyPlatformUserRemote(email) {
  const base = import.meta.env.VITE_API_BASE_URL;
  if (!base) {
    approvePlatformUser(email);
    return { ok: true, mock: true };
  }
  try {
    await api.patch(`/admin/platform-users/${encodeURIComponent(email)}/verify`, {
      is_platform_verified: true,
      is_platform_approved: true,
    });
    approvePlatformUser(email);
    return { ok: true, mock: false };
  } catch {
    approvePlatformUser(email);
    return { ok: true, mock: true };
  }
}

/**
 * Reject: remove from pending queue only (demo — no permanent block list).
 */
export function rejectPlatformUser(email) {
  removePendingPlatformUser(email);
}

export function getRegisteredUsers() {
  return safeParse(localStorage.getItem(KEYS.registered_users), []);
}

export function getVerifiedProfessionals() {
  const approved = getPlatformApprovedEmails();
  const registered = getRegisteredUsers();
  return approved.map((email) => {
    const u = registered.find((r) => (r.email || '').toLowerCase() === email);
    return {
      email,
      name: u?.name || '—',
      role: u?.role || '—',
      phone: u?.phone || '—',
      registrationNumber: u?.registrationNumber || u?.regNo || '—',
      specialization: u?.specialization || '—',
      qualification: u?.qualification || '—',
      experienceYears: u?.experienceYears || '—',
    };
  });
}

export function getPublicClinicsRegistry() {
  return safeParse(localStorage.getItem(KEYS.public_clinics_registry), []);
}

export function getAllClinicsForAdmin() {
  const extra = getPublicClinicsRegistry();
  const ids = new Set(extra.map((c) => c.id));
  const seed = SEED_CLINICS.filter((c) => !ids.has(c.id));
  return [...seed, ...extra];
}

export function getAdminStats() {
  const pending = getMedicalRegistryPending().length;
  const verified = getPlatformApprovedEmails().length;
  const clinics = getAllClinicsForAdmin().length;
  return { pending, verified, clinics };
}
