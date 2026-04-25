import api from './api';
import { setTokens } from './api';
import { fetchMyClinic } from './clinicApi';
import { LS } from '@/lib/approvalPipeline';
import { getCache, clearCache } from '@/utils/cache';

/** Same key as `GlobalDataProvider` bootstrap (`{ profile, clinicId }`, TTL). */
const GLOBAL_ME_CACHE_KEY = 'global:staff:me';

let profileGetInflight = null;

/**
 * Contract: GET profile returns status, role, clinic_id, is_clinic_approved, etc.
 * Prefer `/api/v1/auth/me` so it works when `VITE_API_BASE_URL` points at the API directly
 * (Vite's `/api/user/profile` rewrite only applies to same-origin dev requests).
 */
/** Never call the legacy path against a bare API host without this alias; default is versioned. */
function resolveProfileGetPath() {
  const env = import.meta.env.VITE_API_PROFILE_PATH;
  if (env && env !== '/api/user/profile') return env;
  return '/api/v1/auth/me';
}

const PROFILE_PATH = resolveProfileGetPath();

function unwrapEnvelope(body) {
  if (body && typeof body === 'object' && 'success' in body && body.data !== undefined) {
    return body.data;
  }
  return body;
}

/** Map backend / alternate shapes to the production contract. */
export function normalizeUserProfile(raw) {
  const data = unwrapEnvelope(raw) || {};
  const inner = {
    ...data,
    ...(data.user && typeof data.user === 'object' ? data.user : {}),
  };

  const statusRaw =
    inner.status ??
    inner.user?.status ??
    (typeof data === 'object' && data && data.status) ??
    null;
  const status = typeof statusRaw === 'string' ? statusRaw.toLowerCase() : statusRaw;

  const role = inner.user_role || inner.role || inner.user?.role;
  const clinicId =
    inner.clinic_id ??
    inner.clinicId ??
    inner.profile?.clinic_id ??
    inner.user?.profile?.clinic_id ??
    inner.doctor_profile?.clinic_id ??
    inner.receptionist_profile?.clinic_id ??
    inner.doctor_profile?.clinicId ??
    inner.user?.clinic_id ??
    inner.user?.doctor_profile?.clinic_id ??
    inner.user?.receptionist_profile?.clinic_id ??
    null;

  const isActive =
    inner.is_active === true ||
    inner.is_active === 'true' ||
    status === 'approved' ||
    status === 'active';

  let isPlatformVerified =
    inner.is_platform_verified ??
    inner.is_platform_approved ??
    isActive;

  if (status === 'pending' || status === 'rejected') {
    isPlatformVerified = false;
  }
  if (isActive) {
    isPlatformVerified = true;
  }

  const isClinicApproved =
    inner.is_clinic_approved === true ||
    inner.is_clinic_approved === 'true' ||
    inner.is_clinic_approved === 1;

  const isOwner = !!(
    inner.is_owner ??
    inner.is_clinic_owner ??
    inner.profile?.is_clinic_owner ??
    inner.doctor_profile?.is_clinic_owner
  );

  let isStaffActive = true;
  if (inner.is_staff_active !== undefined && inner.is_staff_active !== null) {
    isStaffActive = !!inner.is_staff_active;
  } else if (inner.profile?.is_staff_active !== undefined) {
    isStaffActive = !!inner.profile.is_staff_active;
  } else if (inner.doctor_profile?.is_staff_active !== undefined) {
    isStaffActive = !!inner.doctor_profile.is_staff_active;
  } else if (inner.receptionist_profile?.is_staff_active !== undefined) {
    isStaffActive = !!inner.receptionist_profile.is_staff_active;
  }
  if (isOwner) isStaffActive = true;

  return {
    id: inner.id,
    name: inner.name || inner.full_name,
    email: inner.email,
    phone: inner.phone,
    role,
    status,
    clinic_id: clinicId,
    is_clinic_owner: isOwner,
    is_owner: isOwner,
    is_staff_active: isStaffActive,
    is_platform_verified: !!isPlatformVerified,
    is_clinic_approved: !!isClinicApproved,
    raw: inner,
  };
}

const CLINIC_ID_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Best-effort clinic id from session storage (same rules as `resolveClinicId` fallback).
 * Lets queue-style screens start fetching before `/auth/me` returns.
 */
export function readPersistedClinicIdFromStorage() {
  try {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(LS.clinic_id) : null;
    if (s == null || s === '') return null;
    const t = String(s).trim();
    const n = Number(t);
    if (Number.isFinite(n) && n > 0) return n;
    if (CLINIC_ID_UUID_RE.test(t)) return t;
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Resolve clinic id for dashboards: API payload, nested profiles, then session storage
 * (set after create-clinic) when GET /auth/me omits clinic_id.
 */
export function resolveClinicId(profile) {
  if (!profile) return null;
  const raw = profile.raw ?? {};
  const candidates = [
    profile.clinic_id,
    raw.clinic_id,
    raw.profile?.clinic_id,
    raw.doctor_profile?.clinic_id,
    raw.receptionist_profile?.clinic_id,
  ];
  for (const c of candidates) {
    if (c != null && c !== '') {
      const t = String(c).trim();
      const n = Number(t);
      if (Number.isFinite(n) && n > 0) return n;
      if (CLINIC_ID_UUID_RE.test(t)) return t;
    }
  }
  return readPersistedClinicIdFromStorage();
}

/**
 * GET current user profile. Uses the same in-memory TTL cache as global bootstrap when available.
 * @param {{ force?: boolean }} [options] Pass `{ force: true }` after mutations or on approval polling.
 */
export async function fetchUserProfile(options = {}) {
  const force = options.force === true;
  if (!force) {
    const hit = getCache(GLOBAL_ME_CACHE_KEY);
    if (hit?.profile) return hit.profile;
    if (profileGetInflight) return profileGetInflight;
  }

  const run = (async () => {
    const { data } = await api.get(PROFILE_PATH, {
      params: force ? { _ts: Date.now() } : undefined,
    });
    return normalizeUserProfile(data);
  })();

  if (!force) {
    profileGetInflight = run;
    run.finally(() => {
      profileGetInflight = null;
    });
  }

  return run;
}

/**
 * GET /auth/me then, for doctors with no clinic_id on profile, GET /clinics/my (owned clinic).
 * Prevents "No clinic linked" when DB has owner_doctor_id but profile.clinic_id was never back-filled.
 */
export async function fetchProfileAndResolveClinic() {
  const p = await fetchUserProfile();
  let cid = resolveClinicId(p);
  if (cid != null) {
    return { profile: p, clinicId: cid };
  }
  if ((p.role || '').toLowerCase() !== 'doctor') {
    return { profile: p, clinicId: null };
  }
  try {
    const mine = await fetchMyClinic();
    const id = mine?.id;
    if (id) {
      const sid = String(id);
      const merged = {
        ...p,
        clinic_id: sid,
        is_clinic_approved: true,
        raw: { ...(p.raw || {}), clinic_id: sid },
      };
      if (merged.raw && typeof merged.raw.doctor_profile === 'object' && merged.raw.doctor_profile) {
        merged.raw.doctor_profile = { ...merged.raw.doctor_profile, clinic_id: sid };
      }
      return { profile: merged, clinicId: sid };
    }
  } catch {
    /* no clinic or not a doctor-capable session */
  }
  return { profile: p, clinicId: null };
}

export async function loginWithApi(email, password) {
  const path = import.meta.env.VITE_API_LOGIN_PATH || '/api/v1/auth/login';
  const { data } = await api.post(path, { email, password }, { timeout: 20_000 });
  const payload = unwrapEnvelope(data) || {};
  const access = payload.access_token;
  const refresh = payload.refresh_token;
  if (access) setTokens(access, refresh);
  return payload;
}

/**
 * POST staff join — contract path; falls back silently if endpoint missing (dev).
 */
export async function postClinicJoinRequest(clinicId, body) {
  const path =
    import.meta.env.VITE_API_CLINIC_JOIN_PATH ||
    `/api/clinics/${clinicId}/pending_staff`;
  try {
    const { data } = await api.post(path, body);
    return unwrapEnvelope(data);
  } catch {
    return null;
  }
}

/**
 * PATCH profile when backend exposes `/api/v1/auth/me` (or `VITE_API_PROFILE_PATCH_PATH`).
 * Safe no-op if route returns 404 during rollout.
 */
export async function patchMyProfile(body) {
  const path = import.meta.env.VITE_API_PROFILE_PATCH_PATH || '/api/v1/auth/me';
  const payload = {
    full_name: body.full_name ?? body.name,
    phone: body.phone,
    registration_number: body.registration_number ?? body.regNo,
    doctor_category: body.doctor_category ?? body.category,
    specialization: body.specialization,
    qualification: body.qualification,
    experience_years: body.experience_years ?? body.expYears,
    avg_consultation_time: body.avg_consultation_time ?? body.avgTime,
    bio: body.bio,
  };
  Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
  const { data } = await api.patch(path, payload);
  clearCache(GLOBAL_ME_CACHE_KEY);
  return unwrapEnvelope(data) ?? data;
}
