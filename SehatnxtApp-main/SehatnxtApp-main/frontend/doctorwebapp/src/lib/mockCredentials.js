/**
 * Mock credentials & seed data for Sehat Nxt+ clinic web (demo only).
 * Password for all mock clinic accounts: password123
 */

export const MOCK_PASSWORD = 'password123';

/** Login after registration simulation — any email not in this list can still “register” and land on approval pending. */
export const MOCK_LOGIN_USERS = [
  {
    id: 'owner-1',
    email: 'dr.anand@clinic.com',
    password: MOCK_PASSWORD,
    role: 'owner',
    name: 'Dr. Anand',
    is_platform_approved: true,
    is_clinic_approved: true,
    clinic_id: 'c1',
  },
  {
    id: 'doctor-1',
    email: 'joining@clinic.com',
    password: MOCK_PASSWORD,
    role: 'doctor',
    name: 'Dr. Banku',
    is_platform_approved: true,
    is_clinic_approved: true,
    clinic_id: 'c1',
  },
  {
    id: 'rec-1',
    email: 'reception@clinic.com',
    password: MOCK_PASSWORD,
    role: 'receptionist',
    name: 'Priya Reception',
    is_platform_approved: true,
    is_clinic_approved: true,
    clinic_id: 'c1',
  },
  /** Alias — common typo in demos */
  {
    id: 'rec-1b',
    email: 'receptionist@clinic.com',
    password: MOCK_PASSWORD,
    role: 'receptionist',
    name: 'Priya Reception',
    is_platform_approved: true,
    is_clinic_approved: true,
    clinic_id: 'c1',
  },
  {
    id: 'pending-1',
    email: 'pending@clinic.com',
    password: MOCK_PASSWORD,
    role: 'doctor',
    name: 'Dr. Pending User',
    is_platform_approved: false,
    is_clinic_approved: false,
    clinic_id: null,
  },
  /** Platform OK, no clinic yet — Stage 2 (create vs join) */
  {
    id: 'doctor-new',
    email: 'newdoctor@clinic.com',
    password: MOCK_PASSWORD,
    role: 'doctor',
    name: 'Dr. New Joiner',
    is_platform_approved: true,
    is_clinic_approved: false,
    clinic_id: null,
  },
  /** Platform OK, clinic chosen, awaiting owner — Stage 3 */
  {
    id: 'doctor-wait',
    email: 'subpending@clinic.com',
    password: MOCK_PASSWORD,
    role: 'doctor',
    name: 'Dr. Awaiting Owner',
    is_platform_approved: true,
    is_clinic_approved: false,
    clinic_id: 'c1',
  },
];

/** Platform admin console (separate demo entry). */
export const MOCK_PLATFORM_ADMIN = {
  email: 'platform.admin@sehatnxt.com',
  password: 'admin123',
};

export const MOCK_PENDING_DOCTORS = [
  {
    id: 'p1',
    name: 'NBNBNBNB',
    email: 'nnbnbnbnb@gmail.com',
    phone: '1234567890',
    specialization: 'General Physician',
    experience: '10 years',
    requestedOn: '4/4/2026',
  },
  {
    id: 'p2',
    name: 'Dr Sonal Parihar',
    email: 'drsonalparihar@gmail.com',
    phone: '9928038224',
    specialization: 'Gynaecologist',
    experience: '22 years',
    requestedOn: '4/3/2026',
  },
  {
    id: 'p3',
    name: 'kapil',
    email: 'k121k@gmail.com',
    phone: '1234567890',
    specialization: 'General Physician',
    experience: '4 years',
    requestedOn: '4/2/2026',
  },
];

/** Public directory — used by Join Clinic search (name, owner, location, fees). */
export const MOCK_CLINICS = [
  {
    id: 'c1',
    name: 'City General Hospital',
    owner: 'Dr. Anand',
    location: 'Jodhpur, Rajasthan',
    fees: '₹500',
    type: 'Multi-Specialty',
  },
  {
    id: 'c2',
    name: 'Sehat Nxt Demo Clinic',
    owner: 'Dr. Rahul',
    location: 'Jaipur, Rajasthan',
    fees: '₹800',
    type: 'General',
  },
  {
    id: 'c3',
    name: 'Metro Health Centre',
    owner: 'Dr. Meera',
    location: 'Udaipur, Rajasthan',
    fees: '₹600',
    type: 'Multi-Specialty',
  },
];

export const MOCK_SPECIALIZATIONS = [
  'General Physician',
  'Gynaecologist',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Orthopedic',
  'ENT Specialist',
  'Neurologist',
];

/** Main doctor dashboard — active receptionists (from reference UI). */
export const MOCK_ACTIVE_RECEPTIONISTS = [
  { id: 'r1', name: 'ananananana', email: 'ananaa@gmail.com', phone: '1234567890' },
  { id: 'r2', name: 'name nhi hai', email: 'name@gmail.com', phone: '2354331645' },
  { id: 'r3', name: 'KAPIL KUMAR', email: 'kapil01@gmail.com', phone: '9876543210' },
  { id: 'r4', name: 'KAPIL KUMAR', email: 'kshahar886@gmail.com', phone: '6876543210' },
  { id: 'r5', name: 'RAMU SINGH', email: 'ramu@gmail.com', phone: '9876543112' },
];

/** Suggested demo registration payload (receptionist). */
export const MOCK_RECEPTIONIST_SIGNUP = {
  fullName: 'John Doe',
  email: 'john.doe@example.com',
  phone: '+91 98765 43210',
  password: 'password123',
  clinicId: 'c1',
  role: 'receptionist',
};

/** Suggested demo registration payload (doctor). */
export const MOCK_DOCTOR_SIGNUP = {
  fullName: 'Dr. Demo Physician',
  email: 'doctor.demo@example.com',
  phone: '+91 98765 43210',
  password: 'password123',
  registrationNumber: 'MH12345',
  registrationYear: '2015',
  qualification: 'MBBS, MD',
  specialization: 'General Physician',
  experienceYears: '8',
  avgConsultMins: '15',
};

export function findMockUser(email, password) {
  const e = (email || '').trim().toLowerCase();
  return MOCK_LOGIN_USERS.find(
    (u) => u.email.toLowerCase() === e && u.password === password
  );
}

/** Self-registered accounts (localStorage) — same password flow as mock. */
export function findRegisteredUser(email, password) {
  const e = (email || '').trim().toLowerCase();
  try {
    const list = JSON.parse(localStorage.getItem('registered_users') || '[]');
    return list.find((u) => u.email.toLowerCase() === e && u.password === password) || null;
  } catch {
    return null;
  }
}

export function patchRegisteredUser(email, patch) {
  try {
    const list = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const ev = (email || '').trim().toLowerCase();
    const i = list.findIndex((u) => u.email.toLowerCase() === ev);
    if (i < 0) return;
    list[i] = { ...list[i], ...patch };
    localStorage.setItem('registered_users', JSON.stringify(list));
  } catch {
    /* ignore */
  }
}
