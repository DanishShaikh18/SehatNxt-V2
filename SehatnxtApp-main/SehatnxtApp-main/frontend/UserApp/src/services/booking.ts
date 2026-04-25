import { isAxiosError } from 'axios';

import apiService, { isAxiosNetworkError } from './api';

export type ClinicSummary = {
  /** Integer (legacy) or UUID string (Supabase). */
  id: number | string;
  name: string;
  address?: string;
  phone?: string;
  city?: string;
  state?: string;
  pincode?: string;
  is_active?: boolean;
  is_verified?: boolean;
  operational_status?: string;
  latitude?: number | null;
  longitude?: number | null;
};

export type ClinicDetails = ClinicSummary & {
  clinic_code?: string;
};

export type BookableDoctor = {
  id: string;
  full_name: string;
  specialization: string;
  qualification: string;
  experience_years: number;
  registration_number: string;
  avg_consultation_time: number;
  working_days: unknown;
  daily_schedule: unknown;
  clinic_id: number | string;
  is_verified?: boolean;
};

/** GET /api/v1/doctor/ — public browse; nested `clinic` from backend. */
export type BrowseDoctorWithClinic = BookableDoctor & {
  clinic: {
    id: number | string;
    name: string;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
};

export function bookableDoctorFromBrowse(row: BrowseDoctorWithClinic): BookableDoctor {
  const { clinic: _c, ...doc } = row;
  return doc as BookableDoctor;
}

export function clinicSummaryFromBrowse(row: BrowseDoctorWithClinic): ClinicSummary {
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

export type SlotInfo = {
  id: string;
  doctor_id: string;
  clinic_id: number | string;
  date: string;
  start_time: string;
  end_time: string;
  slot_duration: number;
  time_period?: string;
  max_patients: number;
  booked_count: number;
  available: number;
  is_active: boolean;
  /** When true, slot overlaps a scheduled break — hide from patient booking. */
  during_scheduled_break?: boolean;
  duringScheduledBreak?: boolean;
};

/** True if server marks this slot as overlapping a scheduled break (survives string/number quirks). */
export function isMarkedScheduledBreakSlot(s: SlotInfo): boolean {
  const v = s.during_scheduled_break ?? s.duringScheduledBreak;
  return v === true || v === 1 || v === 'true' || v === '1' || v === 'yes';
}

/** Slots the patient may choose (server should still reject break overlaps). */
export function isPatientBookableSlot(s: SlotInfo): boolean {
  if (s.is_active === false) return false;
  if (isMarkedScheduledBreakSlot(s)) return false;
  if ((s.available ?? 0) <= 0) return false;
  return true;
}

/** Thrown before POST /queue/book when the chosen slot is break/full/off-schedule per a fresh slot fetch. */
export class PatientSlotNotBookableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PatientSlotNotBookableError';
  }
}

type BreakWindow = { start_time: string; end_time: string };

function timeStrToMinutes(t: string | undefined): number | null {
  const s = String(t ?? '').trim();
  if (!s) return null;
  const part = (s.includes('T') ? s.split('T')[1] : s) ?? s;
  const noFrac = part.split('.')[0] ?? part;
  const segs = noFrac.split(':');
  const hh = parseInt(segs[0] ?? '', 10);
  const mmRaw = segs[1] ?? '0';
  const mm = parseInt(String(mmRaw).split('.')[0] || '0', 10);
  if (!Number.isFinite(hh)) return null;
  return hh * 60 + (Number.isFinite(mm) ? mm : 0);
}

/** Same wall-clock rule as backend queue overlap: slot_start < break_end && slot_end > break_start. */
export function slotWallClockOverlapsBreak(
  slotStart: string,
  slotEnd: string,
  breakStart: string,
  breakEnd: string,
): boolean {
  const a0 = timeStrToMinutes(slotStart);
  const a1 = timeStrToMinutes(slotEnd);
  const b0 = timeStrToMinutes(breakStart);
  const b1 = timeStrToMinutes(breakEnd);
  if (a0 == null || a1 == null || b0 == null || b1 == null) return false;
  return a0 < b1 && a1 > b0;
}

function extractBreakWindowsFromSlotsPayload(data: unknown): BreakWindow[] {
  const roots: unknown[] = [];
  if (data && typeof data === 'object') roots.push(data);
  const inner =
    data && typeof data === 'object' && 'data' in data
      ? (data as { data?: unknown }).data
      : undefined;
  if (inner && typeof inner === 'object') roots.push(inner);
  const out: BreakWindow[] = [];
  const seen = new Set<string>();
  for (const root of roots) {
    if (!root || typeof root !== 'object') continue;
    const o = root as Record<string, unknown>;
    const rawBlocks = [o.break_windows, o.breakWindows];
    for (const w of rawBlocks) {
      if (!Array.isArray(w)) continue;
      for (const row of w) {
        if (!row || typeof row !== 'object') continue;
        const r = row as Record<string, unknown>;
        const st = r.start_time != null ? String(r.start_time) : '';
        const en = r.end_time != null ? String(r.end_time) : '';
        if (!st || !en) continue;
        const key = `${st}|${en}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ start_time: st, end_time: en });
      }
    }
  }
  return out;
}

/** Mark slots that overlap any scheduled break window (matches server booking rules). */
export function applyBreakWindowsToSlots(slots: SlotInfo[], windows: BreakWindow[]): SlotInfo[] {
  return slots.map((s) => {
    const overlaps =
      windows.length > 0 &&
      windows.some((br) =>
        slotWallClockOverlapsBreak(s.start_time, s.end_time, br.start_time, br.end_time),
      );
    const serverFlag = isMarkedScheduledBreakSlot(s);
    const during = serverFlag || overlaps;
    if (!during) return { ...s };
    return { ...s, during_scheduled_break: true, available: 0 };
  });
}

/** Force break slots to show 0 availability even if the API omitted it. */
export function coerceBreakSlotAvailability(slots: SlotInfo[]): SlotInfo[] {
  return slots.map((s) =>
    isMarkedScheduledBreakSlot(s) ? { ...s, during_scheduled_break: true, available: 0 } : { ...s },
  );
}

export type QueueTokenInfo = {
  id: string;
  token_number: number;
  doctor_id: string;
  clinic_id: number | string;
  slot_id: string | null;
  date: string;
  status: string;
};

/** Full queue row from GET /queue/... or WebSocket snapshot. */
export type QueueTokenRow = {
  id: string;
  token_number: number;
  doctor_id: string;
  clinic_id: number | string;
  slot_id: string | null;
  patient_id: string | null;
  patient_name: string;
  patient_phone: string;
  date: string;
  booking_type: string;
  status: string;
  /** Enriched on GET /queue (DB-backed). */
  doctor_name?: string;
  clinic_name?: string;
  appointment_time?: string | null;
  is_delayed?: boolean;
  delay_minutes?: number;
};

/** Handles raw array or `{ success, data: [] }` if interceptors did not unwrap. */
export function normalizeDoctorListPayload(raw: unknown): BrowseDoctorWithClinic[] {
  return normalizeArrayPayload<BrowseDoctorWithClinic>(raw);
}

function normalizeArrayPayload<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object' && 'data' in raw) {
    const inner = (raw as { data?: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldRetryDoctorFetch(error: unknown): boolean {
  if (isAxiosNetworkError(error)) return true;
  if (isAxiosError(error)) {
    const s = error.response?.status;
    return s === 502 || s === 503 || s === 504 || s === 429;
  }
  return false;
}

/** Primary: GET /api/v1/doctor/ (trailing slash matches FastAPI route list). */
async function getBrowseDoctorsRaw(params: { q?: string; specialty?: string }): Promise<unknown> {
  const q = (params.q ?? '').trim();
  const specialty = (params.specialty ?? '').trim();
  const query: Record<string, string> = {};
  if (q) query.q = q;
  if (specialty) query.specialty = specialty;

  const paths = ['/doctor/', '/doctor', '/doctors', '/browse/doctors'] as const;
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await apiService.get<unknown>(path, query);
    } catch (e) {
      lastError = e;
      if (
        isAxiosError(e) &&
        (e.response?.status === 404 || e.response?.status === 405 || e.response?.status === 403)
      ) {
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

const DEFAULT_RETRIES = 2;

export async function fetchBrowseDoctors(
  q: string = '',
  specialty: string = '',
  options?: { maxRetries?: number }
): Promise<BrowseDoctorWithClinic[]> {
  const maxRetries = options?.maxRetries ?? DEFAULT_RETRIES;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const raw = await getBrowseDoctorsRaw({ q: q.trim(), specialty: specialty.trim() });
      const list = normalizeDoctorListPayload(raw);
      if (list.length === 0 && raw != null && !Array.isArray(raw)) {
        if (__DEV__) console.warn('[fetchBrowseDoctors] empty list, raw type:', typeof raw);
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

export async function getBookableDoctors(clinicId: number | string): Promise<BookableDoctor[]> {
  const raw = await apiService.get<unknown>(`/clinics/${clinicId}/bookable-doctors`);
  return normalizeArrayPayload<BookableDoctor>(raw);
}

export async function getClinicById(clinicId: number | string): Promise<ClinicDetails> {
  return apiService.get<ClinicDetails>(`/clinics/${clinicId}`);
}

function flattenSlotsPayload(data: unknown): SlotInfo[] {
  if (Array.isArray(data)) return data as SlotInfo[];
  if (data && typeof data === 'object') {
    const o = data as Record<string, unknown>;
    const out: SlotInfo[] = [];
    for (const k of ['Morning', 'Afternoon', 'Evening', 'Night']) {
      const arr = o[k];
      if (Array.isArray(arr)) out.push(...(arr as SlotInfo[]));
    }
    out.sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    return out;
  }
  return [];
}

function unwrapApiSuccessEnvelope(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const o = raw as Record<string, unknown>;
  if (o.success === true && o.data != null) return o.data;
  return raw;
}

export async function getAvailableSlots(doctorId: string, slotDate: string): Promise<SlotInfo[]> {
  const raw = await apiService.get<unknown>(`/slots/${encodeURIComponent(doctorId)}/${slotDate}`);
  const payload = unwrapApiSuccessEnvelope(raw);
  const windows = extractBreakWindowsFromSlotsPayload(raw);
  const list = flattenSlotsPayload(payload);
  const merged = applyBreakWindowsToSlots(list, windows);
  return coerceBreakSlotAvailability(merged);
}

/**
 * Re-fetch slots and ensure this slot is still bookable (not break / full). Call immediately before POST /queue/book.
 */
export async function validateSlotAllowedForPatientBooking(
  slotId: string,
  doctorId: string,
  queueDate: string,
): Promise<void> {
  const slots = await getAvailableSlots(doctorId, queueDate);
  const slot = slots.find((s) => String(s.id) === String(slotId));
  if (!slot) {
    throw new PatientSlotNotBookableError(
      'That time is no longer on the schedule. Go back and choose another slot.',
    );
  }
  if (!isPatientBookableSlot(slot)) {
    throw new PatientSlotNotBookableError(
      'That time is in a scheduled break or is already full. Go back and pick another slot.',
    );
  }
}

export type BookQueueSlotGuard = { doctorId: string; queueDate: string };

export async function bookQueueSlot(
  slotId: string,
  guard?: BookQueueSlotGuard,
): Promise<QueueTokenInfo> {
  if (guard?.doctorId && guard.queueDate) {
    await validateSlotAllowedForPatientBooking(slotId, guard.doctorId, guard.queueDate);
  }
  return apiService.post<QueueTokenInfo>('/queue/book', { slot_id: slotId });
}

export async function getQueue(doctorId: string, queueDate: string): Promise<QueueTokenRow[]> {
  return apiService.get<QueueTokenRow[]>(`/queue/${doctorId}/${queueDate}`);
}

/** Patient's tokens (defaults to today if `token_date` omitted). */
export async function getMyQueueTokens(params?: {
  doctor_id?: string;
  token_date?: string;
}): Promise<QueueTokenRow[]> {
  return apiService.get<QueueTokenRow[]>('/queue/my-token', {
    ...(params?.doctor_id ? { doctor_id: params.doctor_id } : {}),
    ...(params?.token_date ? { token_date: params.token_date } : {}),
  });
}
