import api from './api';
import { applyBreakRowsToSlotsFlat } from '@/lib/slotScheduledBreaks';

const clinicStatsInflight = new Map();

async function fetchWithRetry(requestFn, retries = 3, backoff = 500) {
  for (let i = 0; i < retries; i++) {
    try {
      return await requestFn();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((resolve) => setTimeout(resolve, backoff * (i + 1)));
    }
  }
  return null;
}

/**
 * POST /api/v1/clinics/ — creator becomes clinic owner (Main Doctor).
 * Payload matches backend `ClinicCreateRequest`: name, address, phone, city, state, pincode.
 */
export async function createClinicRequest(payload) {
  const { data } = await api.post('/api/v1/clinics/', payload);
  return data;
}

/**
 * GET /api/v1/clinics/search?q=
 */
export async function searchClinicsRequest(q) {
  const { data } = await api.get('/api/v1/clinics/search', {
    params: { q: q?.trim() || '' },
  });
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

/**
 * POST /api/v1/clinics/join — body: { clinic_id, working_days?: string[] }
 */
export async function joinClinicRequest(payload) {
  const { data } = await api.post('/api/v1/clinics/join', payload);
  return data;
}

/** POST /api/v1/clinics/join-by-code — body { code } — receptionist */
export async function joinClinicByCodeRequest(payload) {
  const { data } = await api.post('/api/v1/clinics/join-by-code', payload);
  return data;
}

/**
 * GET /api/v1/clinics/{clinicId}/members — owner only
 */
export async function fetchClinicMembers(clinicId, role) {
  const params = {};
  if (role) params.role = role;
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/members`, { params });
  return data;
}

/** GET /api/v1/clinics/{clinicId}/pending-members — owner only (inactive staff). */
export async function fetchPendingClinicMembers(clinicId) {
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/pending-members`);
  return data;
}

/** GET /api/v1/clinics/{clinicId} */
export async function fetchClinicById(clinicId) {
  const { data } = await api.get(`/api/v1/clinics/${clinicId}`);
  return data;
}

/** GET /api/v1/clinics/my — doctor only; `null` when no clinic (200). */
export async function fetchMyClinic() {
  const { data } = await api.get('/api/v1/clinics/my');
  return data ?? null;
}

/** GET /api/v1/clinics/{id}/bookable-doctors — active doctors for booking (any authenticated staff). */
export async function fetchBookableDoctors(clinicId) {
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/bookable-doctors`);
  return Array.isArray(data) ? data : [];
}

/** GET /api/v1/clinics/{id}/queue-doctors — all doctors at clinic (staff in clinic) */
export async function fetchClinicQueueDoctors(clinicId) {
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/queue-doctors`);
  return Array.isArray(data) ? data : [];
}

/** GET /api/v1/clinics/{id}/stats — optional axios config (e.g. signal for AbortController) */
export async function fetchClinicStats(clinicId, queueDate, requestConfig = {}) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  const key = `${clinicId || ''}|${queueDate || ''}`;
  if (!requestConfig?.signal && clinicStatsInflight.has(key)) {
    return clinicStatsInflight.get(key);
  }
  const req = api
    .get(`/api/v1/clinics/${clinicId}/stats`, { params, ...requestConfig })
    .then(({ data }) => data || {})
    .finally(() => {
      clinicStatsInflight.delete(key);
    });
  if (!requestConfig?.signal) clinicStatsInflight.set(key, req);
  return req;
}

/** GET /api/v1/clinics/{id}/queue/live */
export async function fetchClinicQueueLive(clinicId, { queueDate, doctorId, ...requestConfig } = {}) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  if (doctorId) params.doctor_id = doctorId;
  const { signal, ...rest } = requestConfig;
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/queue/live`, {
    params,
    ...(signal ? { signal } : {}),
    ...rest,
  });
  return Array.isArray(data) ? data : [];
}

/** GET /api/v1/clinics/{id}/consultations/history */
export async function fetchClinicConsultationsHistory(clinicId, limit = 200) {
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/consultations/history`, {
    params: { limit },
  });
  return Array.isArray(data) ? data : [];
}

/**
 * GET /api/v1/queue/{doctor_id}/{queue_date} — queue_date as YYYY-MM-DD.
 * `doctorId` may be a UUID or the literal `me` (uses logged-in user when Bearer token is sent).
 */
export async function fetchDoctorQueueForDate(doctorId, queueDateYyyyMmDd, requestConfig = {}) {
  const { signal, ...rest } = requestConfig;
  const { data } = await api.get(`/api/v1/queue/${encodeURIComponent(doctorId)}/${queueDateYyyyMmDd}`, {
    ...(signal ? { signal } : {}),
    ...rest,
  });
  return Array.isArray(data) ? data : [];
}

/**
 * When GET /clinics/{id}/queue/completed is missing or errors, build completed rows from
 * per-doctor GET /queue/{doctorId}/{date} (same tokens, includes completed).
 */
export async function fetchCompletedQueueByDoctorQueues(queueDate, doctorIds, { signal } = {}) {
  const uniq = [...new Set((doctorIds || []).filter(Boolean).map(String))];
  if (!uniq.length || !queueDate) return [];
  const lists = await Promise.all(
    uniq.map((id) => fetchDoctorQueueForDate(id, queueDate, { signal })),
  );
  const out = [];
  for (const list of lists) {
    for (const row of list) {
      if (row?.status !== 'completed') continue;
      out.push({
        ...row,
        patient_display_name: row.patient_display_name || row.patient_name || 'Patient',
      });
    }
  }
  out.sort((a, b) => {
    const ta = String(a.consultation_end_time || a.date || '');
    const tb = String(b.consultation_end_time || b.date || '');
    if (ta !== tb) return tb.localeCompare(ta);
    return (b.token_number || 0) - (a.token_number || 0);
  });
  return out;
}

/**
 * PATCH /api/v1/clinics/{clinicId}/members/{userId}/active
 */
export async function setClinicMemberActive(clinicId, userId, active) {
  const { data } = await api.patch(`/api/v1/clinics/${clinicId}/members/${userId}/active`, {
    active,
  });
  return data;
}

/** POST /api/v1/clinics/{id}/scheduled-breaks — planned break windows */
export async function createScheduledBreaks(clinicId, body) {
  const { data } = await api.post(`/api/v1/clinics/${clinicId}/scheduled-breaks`, body);
  return data;
}

/** GET /api/v1/clinics/{id}/scheduled-breaks?break_date=&doctor_id= */
export async function fetchScheduledBreaks(clinicId, { breakDate, doctorId } = {}) {
  const params = { break_date: breakDate };
  if (doctorId) params.doctor_id = doctorId;
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/scheduled-breaks`, { params });
  return Array.isArray(data) ? data : [];
}

/** DELETE /api/v1/clinics/{id}/scheduled-breaks/{breakId} */
export async function deleteScheduledBreak(clinicId, breakId) {
  await api.delete(`/api/v1/clinics/${clinicId}/scheduled-breaks/${breakId}`);
}

/** GET /api/v1/queue/stats — pass doctor_id or clinic_id; optional axios config (signal) */
export async function fetchQueueStats({ doctorId, clinicId, queueDate, ...requestConfig }) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  if (doctorId) params.doctor_id = doctorId;
  if (clinicId != null) params.clinic_id = clinicId;
  const { signal, ...rest } = requestConfig;
  const { data } = await api.get('/api/v1/queue/stats', {
    params,
    ...(signal ? { signal } : {}),
    ...rest,
  });
  return data;
}

/** GET /api/v1/appointments/history */
export async function fetchAppointmentHistory({ doctorId, clinicId, limit = 200 }) {
  const params = { limit };
  if (doctorId) params.doctor_id = doctorId;
  if (clinicId != null) params.clinic_id = clinicId;
  const { data } = await api.get('/api/v1/appointments/history', { params });
  return Array.isArray(data) ? data : [];
}

/** PATCH /api/v1/clinics/{clinicId} — owner */
export async function patchClinic(clinicId, body) {
  const { data } = await api.patch(`/api/v1/clinics/${clinicId}`, body);
  return data;
}

/** POST /api/v1/clinics/leave — staff leaves clinic */
export async function leaveClinic() {
  const { data } = await api.post('/api/v1/clinics/leave', {});
  return data;
}

/** GET /api/v1/queue/me/today — sub-doctor workstation snapshot */
export async function fetchMyQueueToday() {
  const { data } = await api.get('/api/v1/queue/me/today');
  return data;
}

/** PATCH /api/v1/queue/token/{tokenId}/status — body { status, is_follow_up?, follow_up_date?, follow_up_instructions? } */
export async function patchTokenStatus(tokenId, status, extras) {
  const body = { status };
  if (extras != null && typeof extras === 'object') {
    for (const [k, v] of Object.entries(extras)) {
      if (v !== undefined) body[k] = v;
    }
  }
  const { data } = await api.patch(`/api/v1/queue/token/${tokenId}/status`, body, { timeout: 30_000 });
  return data;
}

/**
 * GET /api/v1/clinics/{id}/queue/snapshot — stats + live + completed in one request (all-doctors queue view).
 */
export async function fetchClinicQueueSnapshot(clinicId, { queueDate, followUpOnly = false, signal } = {}) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  if (followUpOnly) params.follow_up_only = true;
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/queue/snapshot`, {
    params,
    ...(signal ? { signal } : {}),
  });
  const stats = data?.stats && typeof data.stats === 'object' ? data.stats : {};
  return {
    stats,
    live: Array.isArray(data?.live) ? data.live : [],
    completed: Array.isArray(data?.completed) ? data.completed : [],
  };
}

/** GET /api/v1/clinics/{id}/queue/completed — completed rows for receptionist dashboard */
export async function fetchClinicQueueCompleted(clinicId, { queueDate, doctorId, followUpOnly, ...requestConfig } = {}) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  if (doctorId) params.doctor_id = doctorId;
  if (followUpOnly) params.follow_up_only = true;
  const { signal, ...rest } = requestConfig;
  const { data } = await api.get(`/api/v1/clinics/${clinicId}/queue/completed`, {
    params,
    ...(signal ? { signal } : {}),
    ...rest,
  });
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.rows)) return data.rows;
  return [];
}

/** DELETE /api/v1/tokens/{tokenId} */
export async function deleteToken(tokenId) {
  const { data } = await api.delete(`/api/v1/queue/token/${tokenId}`);
  return data;
}

/** PATCH /api/v1/queue/reorder — body { token_id } */
export async function reorderQueueToken(tokenId) {
  const { data } = await api.patch('/api/v1/queue/reorder', { token_id: tokenId });
  return data;
}

/** GET /api/v1/consultations/me/history — doctor */
export async function fetchConsultationMeHistory(limit = 200) {
  const { data } = await api.get('/api/v1/consultations/me/history', { params: { limit } });
  return Array.isArray(data) ? data : [];
}

const SLOT_PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

/** Match backend slot_service period rules (start_time). */
function inferPeriodFromStart(startTime) {
  if (!startTime) return 'Morning';
  const s = String(startTime);
  const part = s.includes('T') ? s.split('T')[1] : s;
  const [hh, mm] = part.split(':').map((x) => parseInt(x, 10));
  if (!Number.isFinite(hh)) return 'Morning';
  const minutes = hh * 60 + (Number.isFinite(mm) ? mm : 0);
  if (minutes >= 300 && minutes < 720) return 'Morning';
  if (minutes >= 720 && minutes < 960) return 'Afternoon';
  if (minutes >= 960 && minutes < 1200) return 'Evening';
  return 'Night';
}

/** Normalize GET /slots response: API returns { Morning: [], Afternoon: [], ... } or legacy array. */
export function normalizeSlotsResponse(data) {
  if (data == null) {
    return { grouped: Object.fromEntries(SLOT_PERIODS.map((p) => [p, []])), flat: [] };
  }
  if (Array.isArray(data)) {
    const grouped = Object.fromEntries(SLOT_PERIODS.map((p) => [p, []]));
    for (const s of data) {
      const p =
        s?.time_period && grouped[s.time_period] != null ? s.time_period : inferPeriodFromStart(s.start_time);
      grouped[p].push(s);
    }
    for (const p of SLOT_PERIODS) {
      grouped[p].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    }
    const flat = [...data].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    return { grouped, flat };
  }
  const grouped = {};
  let flat = [];
  for (const p of SLOT_PERIODS) {
    const arr = Array.isArray(data[p]) ? data[p] : [];
    grouped[p] = arr;
    flat = flat.concat(arr);
  }
  flat.sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  return { grouped, flat };
}

/** Re-bucket flat slots after enrichment (preserves `time_period` when valid). */
function rebuildGroupedFromFlat(flat) {
  const grouped = Object.fromEntries(SLOT_PERIODS.map((p) => [p, []]));
  for (const s of flat) {
    const p =
      s?.time_period && grouped[s.time_period] != null ? s.time_period : inferPeriodFromStart(s.start_time);
    grouped[p].push(s);
  }
  for (const p of SLOT_PERIODS) {
    grouped[p].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  }
  const sortedFlat = [...flat].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  return { grouped, flat: sortedFlat };
}

/**
 * GET /api/v1/slots/{doctorId}/{yyyy-mm-dd} — doctorId may be UUID or `me` (with Bearer).
 * @param {string} doctorId
 * @param {string} slotDateYyyyMmDd
 * @param {{ clinicId?: string | null }} [options] When `clinicId` is set, merges GET scheduled-breaks so break windows are always marked (matches server even if slot payload lacked flags).
 */
export async function fetchAvailableSlots(doctorId, slotDateYyyyMmDd, options = {}) {
  const { clinicId } = options;
  const { data } = await fetchWithRetry(() =>
    api.get(`/api/v1/slots/${encodeURIComponent(doctorId)}/${slotDateYyyyMmDd}`),
  );
  let normalized = normalizeSlotsResponse(data);
  const cid = clinicId != null && String(clinicId).trim() !== '' ? String(clinicId) : null;
  if (cid && doctorId && String(doctorId).toLowerCase() !== 'me') {
    try {
      const breaks = await fetchScheduledBreaks(cid, {
        breakDate: slotDateYyyyMmDd,
        doctorId,
      });
      const enrichedFlat = applyBreakRowsToSlotsFlat(normalized.flat || [], breaks);
      normalized = rebuildGroupedFromFlat(enrichedFlat);
    } catch {
      /* keep server-only flags */
    }
  }
  return normalized;
}

/**
 * POST /api/v1/queue/walkin — walk-in token (receptionist or clinic doctor).
 * Body (snake_case): patient_name, patient_phone, doctor_id, date (YYYY-MM-DD), slot_id (optional UUID).
 */
export async function postWalkIn(payload) {
  const { data } = await api.post('/api/v1/queue/walkin', payload);
  return data;
}
