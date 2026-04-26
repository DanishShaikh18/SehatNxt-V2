/**
 * Multi-stage approval: platform admin → clinic assignment → hospital owner.
 * Demo persistence via localStorage (same origin as Platform Admin routes).
 */

import { MOCK_CLINICS } from './mockCredentials';
import { clearTokens } from '../services/api';

export const LS = {
  user_role: 'user_role',
  user_data: 'user_data',
  is_platform_approved: 'is_platform_approved',
  is_platform_verified: 'is_platform_verified',
  is_clinic_approved: 'is_clinic_approved',
  is_owner: 'is_owner',
  is_staff_active: 'is_staff_active',
  clinic_id: 'clinic_id',
  pending_clinic_joins: 'pending_clinic_joins',
  admin_session: 'admin_session',
  pending_platform_queue: 'pending_platform_queue',
  public_clinics_registry: 'public_clinics_registry',
  active_staff_by_clinic: 'active_staff_by_clinic',
};

export function readUserData() {
  try {
    return JSON.parse(localStorage.getItem(LS.user_data) || '{}');
  } catch {
    return {};
  }
}

/** Require a JWT — stale `user_role` / `user_data` alone must not count as signed in. */
export function isAuthenticated() {
  return !!localStorage.getItem('sehatnxt_access_token');
}

/** Clear doctor session so GuestOnly allows /login. Used from Approval Pending "Back to login". */
export function logoutDoctorSession() {
  clearTokens();
  localStorage.removeItem(LS.user_role);
  localStorage.removeItem(LS.user_data);
  localStorage.removeItem(LS.is_platform_approved);
  localStorage.removeItem(LS.is_platform_verified);
  localStorage.removeItem(LS.is_clinic_approved);
  localStorage.removeItem(LS.clinic_id);
  localStorage.removeItem(LS.is_owner);
  localStorage.removeItem(LS.is_staff_active);
  localStorage.removeItem(LS.pending_clinic_joins);
  import('./pageNavCache')
    .then((m) => m.invalidateAllPageNavCaches())
    .catch(() => { });
  window.dispatchEvent(new Event('sehatnxt-session'));
}

export function isPlatformVerified() {
  return (
    localStorage.getItem(LS.is_platform_verified) === 'true' ||
    localStorage.getItem(LS.is_platform_approved) === 'true'
  );
}

/**
 * Apply normalized profile (from GET /api/user/profile or login) to local session.
 */
export function applyProfileToSession(profile) {
  if (!profile) return;
  const platform = !!(profile.is_platform_verified ?? profile.is_platform_approved);
  const clinicOk = !!profile.is_clinic_approved;
  
  const cidStr = profile.clinic_id != null && profile.clinic_id !== '' ? String(profile.clinic_id) : null;
  const isOwner = !!(profile.is_owner ?? profile.is_clinic_owner);
  const staffActive =
    isOwner ||
    (profile.is_staff_active !== undefined && profile.is_staff_active !== null
      ? !!profile.is_staff_active
      : true);

  let appRole = profile.role;
  if (profile.role === 'doctor' && profile.is_clinic_owner) {
    appRole = 'owner';
  }

  const prevPlatform = localStorage.getItem(LS.is_platform_verified) === 'true';
  const prevClinicOk = localStorage.getItem(LS.is_clinic_approved) === 'true';
  const prevClinicId = localStorage.getItem(LS.clinic_id);
  const prevOwner = localStorage.getItem(LS.is_owner) === 'true';
  const prevStaffActive = localStorage.getItem(LS.is_staff_active) === 'true';
  const prevRole = localStorage.getItem(LS.user_role);

  let changed = false;
  if (prevPlatform !== platform) changed = true;
  if (prevClinicOk !== clinicOk) changed = true;
  if (prevClinicId !== cidStr) changed = true;
  if (prevOwner !== isOwner) changed = true;
  if (prevStaffActive !== staffActive) changed = true;
  if (appRole && prevRole !== appRole) changed = true;

  localStorage.setItem(LS.is_platform_verified, String(platform));
  localStorage.setItem(LS.is_platform_approved, String(platform));
  localStorage.setItem(LS.is_clinic_approved, String(clinicOk));
  
  if (cidStr == null) {
    localStorage.removeItem(LS.clinic_id);
  } else {
    localStorage.setItem(LS.clinic_id, cidStr);
  }

  localStorage.setItem(LS.is_owner, String(isOwner));
  localStorage.setItem(LS.is_staff_active, String(staffActive));

  if (appRole) {
    localStorage.setItem(LS.user_role, appRole);
  }

  const prev = readUserData();
  const nextData = {
    ...prev,
    id: profile.id ?? prev.id,
    name: profile.name ?? prev.name,
    email: profile.email ?? prev.email,
    phone: profile.phone ?? prev.phone,
    status: profile.status ?? prev.status,
    is_platform_verified: platform,
    is_clinic_approved: clinicOk,
  };
  
  const prevDataStr = localStorage.getItem(LS.user_data);
  const nextDataStr = JSON.stringify(nextData);
  
  if (prevDataStr !== nextDataStr) {
    changed = true;
    localStorage.setItem(LS.user_data, nextDataStr);
  }

  if (changed) {
    window.dispatchEvent(new Event('sehatnxt-session'));
  }
}

/**
 * Doctor / receptionist lifecycle from GET /api/v1/auth/me (see RBAC spec).
 * Stage 1: !platform → approval-pending
 * Stage 2: platform, no clinic → /onboarding (PathSelector)
 * Stage 3: clinic, !owner, !staffActive → /staff-pending
 * Stage 4–5: dashboard (owner = main panel, staff = sub-doctor panel via Outlet)
 */
export function resolveLifecycleDestination() {
  if (!isAuthenticated()) {
    return { to: '/login' };
  }
  const role = localStorage.getItem(LS.user_role);
  const platform = isPlatformVerified();
  const clinicId = localStorage.getItem(LS.clinic_id);
  const isOwner = localStorage.getItem(LS.is_owner) === 'true' || role === 'owner';
  const staffActive = localStorage.getItem(LS.is_staff_active) !== 'false';

  if (role === 'receptionist') {
    if (!clinicId) return { to: '/onboarding/find-clinic' };
    if (!staffActive) return { to: '/staff-pending' };
    return { to: '/dashboard' };
  }

  if (role === 'doctor' || role === 'owner') {
    if (!platform) return { to: '/approval-pending', state: { stage: 'platform' } };
    if (!clinicId) return { to: '/onboarding' };
    if (isOwner) return { to: '/dashboard' };
    if (!staffActive) return { to: '/staff-pending' };
    return { to: '/dashboard' };
  }

  return { to: '/approval-pending', state: { stage: 'platform' } };
}

/** @deprecated Use resolveLifecycleDestination — kept for imports */
export function resolveEntryDestination() {
  return resolveLifecycleDestination();
}

const ONBOARDING_PATHS = [
  '/onboarding',
  '/onboarding/path-selector',
  '/onboarding/create-clinic',
  '/onboarding/join-clinic',
  '/onboarding/find-clinic',
  '/onboarding/enter-code',
  '/onboarding/enter-clinic-code',
  '/hospital-path',
  '/join-clinic',
  '/setup-clinic',
  '/approval-pending',
  '/staff-pending',
];

/** Keep user on the correct step; returns null if current route is valid. */
export function resolveOnboardingRedirect(pathname, locationState) {
  if (!isAuthenticated()) return null;

  const pathKey = pathname.startsWith('/dashboard') ? '/dashboard' : pathname;
  const dest = resolveLifecycleDestination();

  if (dest.to === pathKey) return null;

  // Doctor stage 2: lifecycle says "/onboarding" but user may navigate between picker, create, or join.
  if (dest.to === '/onboarding') {
    const stage2 = ['/onboarding', '/onboarding/create-clinic', '/onboarding/join-clinic'];
    if (stage2.includes(pathKey)) return null;
  }

  if (
    (dest.to === '/onboarding/find-clinic' && pathKey === '/onboarding/find-clinic') ||
    (dest.to === '/onboarding/find-clinic' && pathKey === '/onboarding/enter-code') ||
    (dest.to === '/onboarding/find-clinic' && pathKey === '/onboarding/enter-clinic-code') ||
    (dest.to === '/onboarding/enter-code' && pathKey === '/onboarding/enter-code')
  ) {
    return null;
  }

  if (pathKey === '/approval-pending') {
    const want = dest.state?.stage || 'platform';
    const have = locationState?.stage ?? 'platform';
    if (dest.to === '/approval-pending' && want === have) return null;
    return dest;
  }

  if (dest.to === '/dashboard' && pathKey === '/dashboard') return null;

  if (ONBOARDING_PATHS.includes(pathKey) && dest.to === '/dashboard') {
    return dest;
  }

  if (ONBOARDING_PATHS.includes(pathKey) && dest.to !== pathKey) {
    return dest;
  }

  if (pathKey === '/dashboard' && dest.to !== '/dashboard') {
    return dest;
  }

  return dest.to !== pathKey ? dest : null;
}

// ——— Platform admin queue (Stage 2) ———

export function getPendingPlatformQueue() {
  try {
    const raw = localStorage.getItem(LS.pending_platform_queue);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setPendingPlatformQueue(list) {
  localStorage.setItem(LS.pending_platform_queue, JSON.stringify(list));
}

/** Snapshot for adminwebapp `registered_users` (same origin localStorage). */
export function upsertRegisteredUserSnapshot(entry) {
  try {
    const raw = localStorage.getItem('registered_users');
    const list = raw ? JSON.parse(raw) : [];
    const email = (entry.email || '').trim().toLowerCase();
    const i = list.findIndex((u) => (u.email || '').toLowerCase() === email);
    const row = {
      ...entry,
      email,
      registrationNumber: entry.registrationNumber ?? entry.regNo,
      registrationYear: entry.registrationYear ?? entry.regYear,
      experienceYears: entry.experienceYears ?? entry.experience,
      is_platform_verified: false,
      is_platform_approved: false,
    };
    if (i >= 0) list[i] = { ...list[i], ...row };
    else list.push(row);
    localStorage.setItem('registered_users', JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function addPendingPlatformUser(entry) {
  const list = getPendingPlatformQueue();
  const email = (entry.email || '').trim().toLowerCase();
  const next = list.filter((e) => (e.email || '').toLowerCase() !== email);
  next.push({
    id: entry.id || `pv-${Date.now()}`,
    ...entry,
    email,
    requestedAt: entry.requestedAt || new Date().toISOString(),
    status: 'pending',
  });
  setPendingPlatformQueue(next);
  upsertRegisteredUserSnapshot({ ...entry, email });
}

export function removePendingPlatformUser(email) {
  const e = (email || '').trim().toLowerCase();
  setPendingPlatformQueue(
    getPendingPlatformQueue().filter((x) => (x.email || '').toLowerCase() !== e)
  );
}

export function isEmailPlatformApproved(email) {
  const e = (email || '').trim().toLowerCase();
  try {
    const list = JSON.parse(localStorage.getItem('platform_approved_emails') || '[]');
    return Array.isArray(list) && list.includes(e);
  } catch {
    return false;
  }
}

export function markEmailPlatformApproved(email) {
  const e = (email || '').trim().toLowerCase();
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem('platform_approved_emails') || '[]');
  } catch {
    list = [];
  }
  if (!list.includes(e)) {
    list.push(e);
    localStorage.setItem('platform_approved_emails', JSON.stringify(list));
  }
}

/** Apply platform approval list to current session (e.g. after admin approves while user waits on splash). */
export function syncPlatformApprovalIntoSession() {
  const ud = readUserData();
  const email = (ud.email || '').trim().toLowerCase();
  if (email && isEmailPlatformApproved(email)) {
    localStorage.setItem(LS.is_platform_approved, 'true');
    localStorage.setItem(LS.is_platform_verified, 'true');
  }
}

// ——— Clinic join requests (Stage 4) ———

export function getPendingJoins() {
  try {
    const raw = localStorage.getItem(LS.pending_clinic_joins);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function setPendingJoins(list) {
  localStorage.setItem(LS.pending_clinic_joins, JSON.stringify(list));
}

export function addPendingJoinRequest(entry) {
  const list = getPendingJoins();
  const email = (entry.email || '').trim().toLowerCase();
  const next = list.filter((e) => (e.email || '').toLowerCase() !== email);
  next.push({
    id: entry.id || `pj-${Date.now()}`,
    ...entry,
    email,
    requestedAt: entry.requestedAt || new Date().toISOString(),
    status: 'pending',
  });
  setPendingJoins(next);
}

export function removePendingJoinByEmail(email) {
  const e = (email || '').trim().toLowerCase();
  setPendingJoins(getPendingJoins().filter((x) => (x.email || '').toLowerCase() !== e));
}

export function markEmailClinicApproved(email) {
  const e = (email || '').trim().toLowerCase();
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem('clinic_approved_emails') || '[]');
  } catch {
    list = [];
  }
  if (!list.includes(e)) {
    list.push(e);
    localStorage.setItem('clinic_approved_emails', JSON.stringify(list));
  }
}

export function isEmailClinicApproved(email) {
  const e = (email || '').trim().toLowerCase();
  try {
    const list = JSON.parse(localStorage.getItem('clinic_approved_emails') || '[]');
    return Array.isArray(list) && list.includes(e);
  } catch {
    return false;
  }
}

// ——— Public clinic directory (mock + owner-created) ———

export function getRegisteredClinicsExtra() {
  try {
    const raw = localStorage.getItem(LS.public_clinics_registry);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function registerPublicClinic(entry) {
  const list = getRegisteredClinicsExtra();
  list.push(entry);
  localStorage.setItem(LS.public_clinics_registry, JSON.stringify(list));
}

export function getJoinableClinics() {
  return [...MOCK_CLINICS, ...getRegisteredClinicsExtra()];
}

export function getClinicById(id) {
  if (!id) return null;
  return getJoinableClinics().find((c) => c.id === id) || null;
}

// ——— Active staff per clinic (after owner approves) ———

export function getActiveStaffMap() {
  try {
    const raw = localStorage.getItem(LS.active_staff_by_clinic);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function addActiveStaffMember(clinicId, member) {
  const map = getActiveStaffMap();
  const key = clinicId;
  const list = Array.isArray(map[key]) ? map[key] : [];
  const email = (member.email || '').trim().toLowerCase();
  const next = list.filter((m) => (m.email || '').toLowerCase() !== email);
  next.push({
    ...member,
    email,
    status: member.status || 'Active',
    id: member.id || `st-${Date.now()}`,
  });
  map[key] = next;
  localStorage.setItem(LS.active_staff_by_clinic, JSON.stringify(map));
}

export function getActiveStaffForClinic(clinicId) {
  const map = getActiveStaffMap();
  return Array.isArray(map[clinicId]) ? map[clinicId] : [];
}

/** Apply mock user + session flags to localStorage */
export function persistSessionFromMockUser(user) {
  if (!user) return;
  const email = (user.email || '').trim().toLowerCase();
  const platformOk = !!user.is_platform_approved || isEmailPlatformApproved(email);
  const clinicOk = !!user.is_clinic_approved || isEmailClinicApproved(email);
  localStorage.setItem(LS.user_role, user.role);
  localStorage.setItem(LS.is_platform_approved, String(platformOk));
  localStorage.setItem(LS.is_platform_verified, String(platformOk));
  localStorage.setItem(LS.is_clinic_approved, String(clinicOk));
  const isOwner = user.role === 'owner' || !!user.is_clinic_owner;
  localStorage.setItem(LS.is_owner, String(isOwner));
  let staffActive = user.is_staff_active !== false;
  if (isOwner) staffActive = true;
  localStorage.setItem(LS.is_staff_active, String(staffActive));
  if (user.clinic_id == null || user.clinic_id === '') {
    localStorage.removeItem(LS.clinic_id);
  } else {
    localStorage.setItem(LS.clinic_id, String(user.clinic_id));
  }
  const prev = readUserData();
  localStorage.setItem(
    LS.user_data,
    JSON.stringify({
      ...prev,
      id: user.id,
      name: user.name,
      email: user.email,
      registrationNumber: user.registrationNumber ?? prev.registrationNumber,
      specialization: user.specialization ?? prev.specialization,
      phone: user.phone ?? prev.phone,
    })
  );

  if (
    email === 'subpending@clinic.com' &&
    user.clinic_id === 'c1' &&
    !user.is_clinic_approved &&
    !isEmailClinicApproved(email)
  ) {
    localStorage.setItem(LS.is_staff_active, 'false');
    addPendingJoinRequest({
      id: 'seed-subpending',
      email: user.email,
      name: user.name,
      role: 'doctor',
      clinicId: 'c1',
      specialization: 'General Physician',
      registrationNumber: '—',
    });
  }
  window.dispatchEvent(new Event('sehatnxt-session'));
}

export function clearSession() {
  clearTokens();
  localStorage.removeItem(LS.user_role);
  localStorage.removeItem(LS.user_data);
  localStorage.removeItem(LS.is_platform_approved);
  localStorage.removeItem(LS.is_platform_verified);
  localStorage.removeItem(LS.is_clinic_approved);
  localStorage.removeItem(LS.clinic_id);
  localStorage.removeItem(LS.is_owner);
  localStorage.removeItem(LS.is_staff_active);
}

/**
 * Where to send a logged-in user for operational areas (dashboard).
 * @returns {{ ok: true } | { ok: false, to: string, state?: object }}
 */
export function resolveOperationalGate() {
  if (!localStorage.getItem(LS.user_role) || !localStorage.getItem(LS.user_data)) {
    return { ok: false, to: '/splash' };
  }

  const dest = resolveLifecycleDestination();
  if (dest.to === '/dashboard') {
    return { ok: true };
  }
  return { ok: false, to: dest.to, state: dest.state };
}
