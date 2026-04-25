import api from './api';

/**
 * After the axios success interceptor, `res.data` is usually the inner payload (e.g. an array).
 * If the interceptor did not run (proxy HTML, wrong MIME, etc.), `res.data` may be a string or object.
 *
 * `trustEmpty`: when false, callers must NOT replace existing UI with [] — it means "we could not
 * read a real API array" (common cause of lists flashing then disappearing).
 */
export function parseListFromAxiosResponse(res) {
  const raw = res?.data;
  if (raw == null) return { items: [], trustEmpty: false };
  if (Array.isArray(raw)) return { items: raw, trustEmpty: true };
  if (typeof raw === 'object' && raw !== null) {
    const inner = raw.data;
    if (raw.success === true && Array.isArray(inner)) {
      return { items: inner, trustEmpty: true };
    }
    if (Array.isArray(inner)) return { items: inner, trustEmpty: true };
  }
  return { items: [], trustEmpty: false };
}

/**
 * @returns {Promise<{ items: object[], trustEmpty: boolean }>}
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchPendingDoctors(opts) {
  const res = await api.get('/api/v1/admin/doctors/pending', {
    signal: opts?.signal,
  });
  return parseListFromAxiosResponse(res);
}

/** Dashboard stats from DB (platform_admin only). Null fields mean "keep previous UI" (parse failed). */
export async function fetchAdminDashboardStats() {
  const [pendingRes, doctorsRes] = await Promise.all([
    api.get('/api/v1/admin/doctors/pending'),
    api.get('/api/v1/admin/doctors/'),
  ]);

  const pendingParsed = parseListFromAxiosResponse(pendingRes);
  const doctorsParsed = parseListFromAxiosResponse(doctorsRes);

  let clinicsParsed = { items: [], trustEmpty: true };
  try {
    const clinicsRes = await api.get('/api/v1/clinics/search', { params: { q: '' } });
    clinicsParsed = parseListFromAxiosResponse(clinicsRes);
  } catch {
    clinicsParsed = { items: [], trustEmpty: false };
  }

  const verified = doctorsParsed.trustEmpty
    ? doctorsParsed.items.filter((d) => d.status === 'approved' || d.status === 'active').length
    : null;

  return {
    pending: pendingParsed.trustEmpty ? pendingParsed.items.length : null,
    verified,
    clinics: clinicsParsed.trustEmpty ? clinicsParsed.items.length : null,
  };
}

export async function approveDoctor(userId) {
  const { data } = await api.post(`/api/v1/admin/doctors/${userId}/approve`);
  return data;
}

export async function rejectDoctor(userId, reason) {
  const { data } = await api.post(`/api/v1/admin/doctors/${userId}/reject`, reason ? { reason } : {});
  return data;
}

/** Approved + active doctors (deduped) — platform verification complete. */
export async function fetchVerifiedDoctors() {
  const [approved, active] = await Promise.all([
    api.get('/api/v1/admin/doctors/', { params: { status: 'approved' } }),
    api.get('/api/v1/admin/doctors/', { params: { status: 'active' } }),
  ]);
  const a = parseListFromAxiosResponse(approved);
  const b = parseListFromAxiosResponse(active);
  const raw = [
    ...(a.trustEmpty ? a.items : []),
    ...(b.trustEmpty ? b.items : []),
  ];
  const seen = new Set();
  return raw.filter((d) => {
    const id = d.user_id || d.id;
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** All active clinics (admin JWT must be accepted by search — e.g. platform_admin user). */
export async function fetchClinicsDirectory() {
  const res = await api.get('/api/v1/clinics/search', { params: { q: '' } });
  const p = parseListFromAxiosResponse(res);
  return p.trustEmpty ? p.items : [];
}
