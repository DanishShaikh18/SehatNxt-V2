import apiService from '@/services/api';

/** GET /clinics/{id}/stats?queue_date= */
export async function fetchClinicStats(clinicId, queueDate) {
  const params = {};
  if (queueDate) params.queue_date = queueDate;
  return apiService.get(`/clinics/${clinicId}/stats`, params);
}

/** GET /clinics/{id}/queue/snapshot */
export async function fetchClinicQueueSnapshot(clinicId, { queueDate, followUpOnly = false, signal } = {}) {
  const params = { queue_date: queueDate };
  if (followUpOnly) params.follow_up_only = 'true';
  return apiService.getWithConfig(`/clinics/${clinicId}/queue/snapshot`, { params, signal });
}

/** POST /queue/walkin */
export async function postWalkIn(payload) {
  return apiService.post('/queue/walkin', payload);
}

/** PATCH /queue/token/{id}/status */
export async function patchTokenStatus(tokenId, status, extras) {
  const body = { status, ...(extras && typeof extras === 'object' ? extras : {}) };
  return apiService.patch(`/queue/token/${tokenId}/status`, body);
}

/** DELETE /queue/token/{id} */
export async function deleteQueueToken(tokenId) {
  return apiService.delete(`/queue/token/${tokenId}`);
}

/** PATCH /queue/reorder */
export async function reorderQueueToken(tokenId) {
  return apiService.patch('/queue/reorder', { token_id: tokenId });
}

/** GET /clinics/{id}/scheduled-breaks */
export async function fetchScheduledBreaks(clinicId, { breakDate, doctorId } = {}) {
  const params = { break_date: breakDate };
  if (doctorId) params.doctor_id = doctorId;
  const raw = await apiService.get(`/clinics/${clinicId}/scheduled-breaks`, params);
  return Array.isArray(raw) ? raw : [];
}

/** POST /clinics/{id}/scheduled-breaks */
export async function createScheduledBreaks(clinicId, body) {
  return apiService.post(`/clinics/${clinicId}/scheduled-breaks`, body);
}

/** DELETE /clinics/{id}/scheduled-breaks/{breakId} */
export async function deleteScheduledBreak(clinicId, breakId) {
  await apiService.delete(`/clinics/${clinicId}/scheduled-breaks/${breakId}`);
}

/** GET /slots/{doctorId}/{date} */
export async function fetchAvailableSlotsGrouped(doctorId, slotDate) {
  return apiService.get(`/slots/${doctorId}/${slotDate}`);
}
