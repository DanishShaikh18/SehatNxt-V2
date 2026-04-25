/**
 * Shared clinic-floor mock (localStorage) — per-doctor queues, breaks, hospital profile.
 * Replace with API when backend is ready.
 */

const KEY = 'sehatnxt_clinic_floor_v1';
const MY_DOCTOR_KEY = 'sehatnxt_my_doctor_id';

export const MOCK_DOCTORS = [
  { id: 'd1', name: 'Dr. Anand Kumar', spec: 'General Physician' },
  { id: 'd2', name: 'Dr. Priya Singh', spec: 'Pediatrics' },
  { id: 'd3', name: 'Dr. Rahul Verma', spec: 'Orthopedics' },
];

function defaultState() {
  const now = Date.now();
  return {
    doctors: MOCK_DOCTORS,
    hospital: {
      name: 'City General Hospital',
      phone: '+91 9876500000',
      email: 'care@citygeneral.com',
      address: 'Station Road, Jodhpur',
      consultationFee: '500',
      openTime: '09:00',
      closeTime: '18:00',
    },
    /** @type {Record<string, { queue: any[], current: any | null, completed: any[], queuePaused: boolean, onBreak: boolean }>} */
    doctorQueues: {
      d1: {
        queue: [
          { id: 'p1', name: 'Kapil Kumar', phone: '9005621610', slotTime: '09:00 AM', status: 'BOOKED' },
          { id: 'p2', name: 'Rahul Verma', phone: '8827348912', slotTime: '09:25 AM', status: 'ARRIVED' },
        ],
        current: { id: 'c1', name: 'Omkar Shewale', phone: '941212101', startedAtLabel: '09:20 AM' },
        completed: [
          { id: 'x1', name: 'Sneha Gupta', durationMin: 8 },
          { id: 'x2', name: 'Amit Singh', durationMin: 11 },
        ],
        queuePaused: false,
        onBreak: false,
      },
      d2: {
        queue: [{ id: 'p10', name: 'Neha K.', phone: '9123456780', slotTime: '10:00 AM', status: 'ARRIVED' }],
        current: null,
        completed: [{ id: 'x3', name: 'Vikram S.', durationMin: 14 }],
        queuePaused: false,
        onBreak: false,
      },
      d3: {
        queue: [],
        current: null,
        completed: [],
        queuePaused: false,
        onBreak: false,
      },
    },
    /** @type {{ id: string, doctorId: string, startedAt: string, endedAt: string | null, note: string }[]} */
    breakHistory: [
      {
        id: 'b1',
        doctorId: 'd1',
        startedAt: new Date(now - 3600000).toISOString(),
        endedAt: new Date(now - 3000000).toISOString(),
        note: 'Tea break',
      },
    ],
  };
}

function startOfLocalDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseYyyyMmDd(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, day] = str.split('-').map(Number);
  return new Date(y, m - 1, day);
}

function ensureStaffAndPlans(s) {
  if (!s.staffRoster) {
    s.staffRoster = {
      doctors: MOCK_DOCTORS.map((d) => ({ id: d.id, name: d.name, spec: d.spec, active: true })),
      receptionists: [
        { id: 'r1', name: 'Rohan Das', role: 'Floor lead', active: true },
        { id: 'r2', name: 'Nisha Patel', role: 'Concierge', active: true },
      ],
    };
  }
  if (!Array.isArray(s.plannedBreaks)) s.plannedBreaks = [];
  return s;
}

export function loadFloorState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const s = defaultState();
      ensureStaffAndPlans(s);
      localStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw);
    if (!parsed.doctorQueues || !parsed.hospital) {
      return defaultState();
    }
    return ensureStaffAndPlans(parsed);
  } catch {
    return defaultState();
  }
}

export function saveFloorState(next) {
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('sehatnxt-clinic-floor'));
}

export function subscribeClinicFloor(cb) {
  const h = () => cb();
  window.addEventListener('sehatnxt-clinic-floor', h);
  window.addEventListener('storage', h);
  return () => {
    window.removeEventListener('sehatnxt-clinic-floor', h);
    window.removeEventListener('storage', h);
  };
}

export function getViewerDoctorId() {
  return localStorage.getItem(MY_DOCTOR_KEY) || 'd1';
}

export function setViewerDoctorId(id) {
  if (id) localStorage.setItem(MY_DOCTOR_KEY, id);
}

/** Aggregate metrics for hospital / filter */
export function computeMetricsForDoctor(doctorId) {
  const s = loadFloorState();
  const ids = doctorId === 'all' ? MOCK_DOCTORS.map((d) => d.id) : [doctorId];
  let total = 0;
  let active = 0;
  let done = 0;
  ids.forEach((id) => {
    const q = s.doctorQueues[id];
    if (!q) return;
    const waiting = q.queue?.length ?? 0;
    const cur = q.current ? 1 : 0;
    const comp = q.completed?.length ?? 0;
    total += waiting + cur + comp;
    active += waiting + cur;
    done += comp;
  });
  return { totalPatients: total, activePatients: active, completed: done };
}

function emptyDoctorQueue() {
  return {
    queue: [],
    current: null,
    completed: [],
    queuePaused: false,
    onBreak: false,
  };
}

export function getDoctorQueueSnapshot(doctorId) {
  const s = loadFloorState();
  const q = s.doctorQueues[doctorId];
  return q ? { ...q, queue: [...(q.queue || [])], completed: [...(q.completed || [])] } : emptyDoctorQueue();
}

export function updateDoctorQueue(doctorId, updater) {
  const s = loadFloorState();
  const cur = s.doctorQueues[doctorId] || emptyDoctorQueue();
  const clone = JSON.parse(JSON.stringify(cur));
  s.doctorQueues[doctorId] = updater(clone);
  saveFloorState(s);
}

export function addWalkInToDoctorQueue(doctorId, { name, phone }) {
  const id = `w-${Date.now()}`;
  updateDoctorQueue(doctorId, (q) => ({
    ...q,
    queue: [
      ...q.queue,
      {
        id,
        name: name.trim(),
        phone: phone.trim(),
        slotTime: 'Walk-in',
        status: 'ARRIVED',
      },
    ],
  }));
  return id;
}

export function addBreakRecord(doctorId, note) {
  const s = loadFloorState();
  const id = `b-${Date.now()}`;
  const startedAt = new Date().toISOString();
  s.breakHistory = [{ id, doctorId, startedAt, endedAt: null, note: note || 'Break' }, ...(s.breakHistory || [])];
  const dq = s.doctorQueues[doctorId];
  if (dq) {
    dq.onBreak = true;
    dq.queuePaused = true;
  }
  saveFloorState(s);
  return id;
}

export function endBreakRecord(doctorId) {
  const s = loadFloorState();
  const open = (s.breakHistory || []).find((b) => b.doctorId === doctorId && !b.endedAt);
  if (open) {
    open.endedAt = new Date().toISOString();
  }
  const dq = s.doctorQueues[doctorId];
  if (dq) {
    dq.onBreak = false;
    dq.queuePaused = false;
  }
  saveFloorState(s);
}

export function getBreaksForDoctor(doctorId) {
  const s = loadFloorState();
  return (s.breakHistory || []).filter((b) => doctorId === 'all' || b.doctorId === doctorId);
}

export function updateHospital(patch) {
  const s = loadFloorState();
  s.hospital = { ...s.hospital, ...patch };
  saveFloorState(s);
}

export function getStaffRoster() {
  const s = loadFloorState();
  ensureStaffAndPlans(s);
  return s.staffRoster;
}

export function setStaffActive(kind, id, active) {
  const s = loadFloorState();
  ensureStaffAndPlans(s);
  const list = kind === 'doctor' ? s.staffRoster.doctors : s.staffRoster.receptionists;
  const row = list.find((x) => x.id === id);
  if (row) row.active = active;
  saveFloorState(s);
}

/**
 * Planned day off — calendar date must be ≥ 2 days from today (local).
 * @returns {{ ok: boolean, error?: string }}
 */
export function schedulePlannedDayOff(doctorId, yyyyMmDd) {
  const targetDay = parseYyyyMmDd(yyyyMmDd);
  if (!targetDay) return { ok: false, error: 'Pick a valid date.' };
  const today = startOfLocalDay(new Date());
  const selected = startOfLocalDay(targetDay);
  const diffDays = Math.round((selected.getTime() - today.getTime()) / 86400000);
  if (diffDays < 2) {
    return {
      ok: false,
      error:
        "Planned breaks require a 48-hour notice. For immediate breaks, use the 'Instant Break' toggle.",
    };
  }
  const s = loadFloorState();
  ensureStaffAndPlans(s);
  s.plannedBreaks = [
    {
      id: `pb-${Date.now()}`,
      doctorId,
      date: yyyyMmDd,
      createdAt: new Date().toISOString(),
    },
    ...(s.plannedBreaks || []),
  ];
  saveFloorState(s);
  return { ok: true };
}

export function getPlannedBreaks(doctorId) {
  const s = loadFloorState();
  ensureStaffAndPlans(s);
  const list = s.plannedBreaks || [];
  if (doctorId === 'all') return list;
  return list.filter((p) => p.doctorId === doctorId);
}

/** Instant break drives live “Break” on the floor mock (same as break record). */
export function setInstantBreak(doctorId, on) {
  if (on) {
    const snap = getDoctorQueueSnapshot(doctorId);
    if (!snap.onBreak) addBreakRecord(doctorId, 'Instant break');
  } else {
    endBreakRecord(doctorId);
  }
}
