import { isAxiosError } from 'axios';
import apiService, { API_ROOT, isAxiosNetworkError } from './api';

export function bookableDoctorFromBrowse(row) {
  const { clinic: _c, ...doc } = row;
  return doc;
}

export function clinicSummaryFromBrowse(row) {
  const c = row.clinic;
  return {
    id: c.id,
    name: c.name,
    address: c.address ?? undefined,
    city: c.city ?? undefined,
    state: c.state ?? undefined,
    pincode: c.pincode ?? undefined,
    latitude: c.latitude,
    longitude: c.longitude,
  };
}

export function normalizeDoctorListPayload(raw) {
  return normalizeArrayPayload(raw);
}

function normalizeArrayPayload(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object' && 'data' in raw) {
    const inner = raw.data;
    if (Array.isArray(inner)) return inner;
  }
  return [];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldRetryDoctorFetch(error) {
  if (isAxiosNetworkError(error)) return true;
  if (isAxiosError(error)) {
    const s = error.response?.status;
    return s === 502 || s === 503 || s === 504 || s === 429;
  }
  return false;
}

async function getBrowseDoctorsRaw({
  q = '',
  specialty = '',
  location = '',
  lat = null,
  lng = null,
} = {}) {
  q = q.trim();
  specialty = specialty.trim();
  location = String(location ?? '').trim();
  const query = {};
  if (q) query.q = q;
  if (specialty) query.specialty = specialty;
  if (location) query.location = location;
  const la = lat != null ? Number(lat) : NaN;
  const lo = lng != null ? Number(lng) : NaN;
  if (Number.isFinite(la) && Number.isFinite(lo)) {
    query.lat = la;
    query.lng = lo;
  }

  const paths = ['/doctors', '/browse/doctors', '/doctor/', '/doctor'];
  let lastError;
  for (const path of paths) {
    try {
      return await apiService.get(path, query);
    } catch (e) {
      lastError = e;
      if (isAxiosError(e) && e.response?.status === 404) continue;
      throw e;
    }
  }
  throw lastError;
}

function normalizeDoctorDetailPayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) return raw[0] ?? null;
  if ('id' in raw && raw.id != null) return raw;
  if ('data' in raw && raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
    return raw.data;
  }
  return raw;
}

/**
 * GET /doctors/{id} — public doctor profile (plural base path, no /doctor/).
 */
export async function fetchPublicDoctorById(doctorId) {
  const id = String(doctorId ?? '').trim();
  if (!id) {
    throw new Error('Missing doctor id');
  }
  const paths = [
    `/doctors/${encodeURIComponent(id)}`,
    `/doctor/${encodeURIComponent(id)}`,
  ];
  let lastError;
  for (const path of paths) {
    try {
      const raw = await apiService.get(path);
      const doc = normalizeDoctorDetailPayload(raw);
      if (!doc?.id) {
        throw new Error('Invalid doctor response');
      }
      return doc;
    } catch (e) {
      lastError = e;
      if (isAxiosError(e) && e.response?.status === 404) continue;
      if (import.meta.env.DEV) {
        console.warn('[fetchPublicDoctorById] Failed:', `${API_ROOT}/api/v1${path}`, e);
      }
      throw e;
    }
  }
  if (import.meta.env.DEV) {
    console.warn('[fetchPublicDoctorById] All paths 404:', paths.map((p) => `${API_ROOT}/api/v1${p}`));
  }
  throw lastError;
}

const DEFAULT_RETRIES = 2;

export async function fetchBrowseDoctors(
  q = '',
  specialty = '',
  options = {}
) {
  const maxRetries = options.maxRetries ?? DEFAULT_RETRIES;
  const location = String(options.location ?? '').trim();
  const lat = options.lat ?? options.locationLat ?? null;
  const lng = options.lng ?? options.locationLng ?? null;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const raw = await getBrowseDoctorsRaw({ q, specialty, location, lat, lng });
      const list = normalizeDoctorListPayload(raw);
      if (list.length === 0 && raw != null && !Array.isArray(raw)) {
        if (import.meta.env.DEV) console.warn('[fetchBrowseDoctors] empty list, raw type:', typeof raw);
      }
      return list;
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries && shouldRetryDoctorFetch(e)) {
        await sleep(400 * (attempt + 1));
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

export async function getBookableDoctors(clinicId) {
  const raw = await apiService.get(`/clinics/${clinicId}/bookable-doctors`);
  return normalizeArrayPayload(raw);
}

export async function getClinicById(clinicId) {
  return apiService.get(`/clinics/${clinicId}`);
}

function flattenSlotsPayload(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const o = data;
    const out = [];
    for (const k of ['Morning', 'Afternoon', 'Evening', 'Night']) {
      const arr = o[k];
      if (Array.isArray(arr)) out.push(...arr);
    }
    out.sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    return out;
  }
  return [];
}

export async function getAvailableSlots(doctorId, slotDate) {
  const raw = await apiService.get(`/slots/${doctorId}/${slotDate}`);
  return flattenSlotsPayload(raw);
}

export async function bookQueueSlot(slotId) {
  return apiService.post('/queue/book', { slot_id: slotId });
}

export async function getQueue(doctorId, queueDate) {
  return apiService.get(`/queue/${doctorId}/${queueDate}`);
}

export async function getMyQueueTokens(params) {
  return apiService.get('/queue/my-token', {
    ...(params?.doctor_id ? { doctor_id: params.doctor_id } : {}),
    ...(params?.token_date ? { token_date: params.token_date } : {}),
  });
}
