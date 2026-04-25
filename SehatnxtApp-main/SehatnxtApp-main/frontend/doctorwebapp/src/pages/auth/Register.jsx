import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  UserCircle,
  Clock,
  Check,
  Copy,
  ShieldCheck,
  ChevronRight,
  Briefcase,
  Mail,
  Phone,
  Lock,
  User,
  Award,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../../services/api';
import { getApiErrorDetail } from '../../lib/apiError';
import { normalizeUserProfile, loginWithApi } from '../../services/userProfile';
import { applyProfileToSession } from '../../lib/approvalPipeline';
import ClinicBrand from '../../components/brand/ClinicBrand';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DOCTOR_CATEGORIES = [
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Pediatrician',
  'Orthopedic',
  'Gynecologist',
  'Neurologist',
  'Psychiatrist',
  'ENT Specialist',
  'Dentist',
];
const DEGREE_SUGGESTIONS = ['MBBS', 'MD', 'MS', 'DNB', 'DM', 'MCh', 'BDS', 'MDS'];
const SPECIALIZATION_SUGGESTIONS = [
  'Internal Medicine',
  'Surgery',
  'Cardiology',
  'Radiology',
  'Pathology',
  'Orthopaedics',
  'Obstetrics & Gynaecology',
];

export default function Register() {
  const navigate = useNavigate();
  const [role, setRole] = useState('doctor');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    regNo: '',
    regYear: '',
    category: 'General Physician',
    qualification: 'MBBS',
    specialization: 'Internal Medicine',
    experience: '',
    avgTime: '15',
  });
  const [categoryQuery, setCategoryQuery] = useState('General Physician');
  const [showCategoryList, setShowCategoryList] = useState(false);
  const [degreeInput, setDegreeInput] = useState('');
  const [degreeTags, setDegreeTags] = useState(['MBBS']);

  const [workingDays, setWorkingDays] = useState([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]);
  const [schedule, setSchedule] = useState(
    DAYS.reduce((acc, day) => ({ ...acc, [day]: { start: '09:00 AM', end: '05:00 PM' } }), {})
  );

  const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
  const filteredCategories = DOCTOR_CATEGORIES.filter((c) =>
    c.toLowerCase().includes(categoryQuery.toLowerCase())
  );

  const addDegreeTag = (value) => {
    const v = value.trim();
    if (!v) return;
    setDegreeTags((prev) => (prev.includes(v) ? prev : [...prev, v]));
    setDegreeInput('');
  };

  const removeDegreeTag = (value) => {
    setDegreeTags((prev) => prev.filter((v) => v !== value));
  };

  const copyToAll = (sourceDay) => {
    const sourceTime = schedule[sourceDay];
    const newSchedule = { ...schedule };
    DAYS.forEach((day) => {
      newSchedule[day] = { ...sourceTime };
    });
    setSchedule(newSchedule);
    toast.success('Schedule synchronized across all working days');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (role === 'receptionist') {
      try {
        await api.post('/api/v1/auth/register/receptionist', {
          full_name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          password: formData.password,
        });
        const loginPayload = await loginWithApi(formData.email.trim(), formData.password);
        const u = loginPayload.user || {};
        applyProfileToSession(
          normalizeUserProfile({
            ...u,
            id: u.id,
            role: loginPayload.role || 'receptionist',
            status: u.status,
            phone: u.phone,
          })
        );
        localStorage.setItem('user_role', 'receptionist');
        toast.success('Account created. Select your hospital to send join request.');
        navigate('/onboarding/find-clinic', { replace: true });
      } catch (err) {
        const code = err?.code || err?.error?.code;
        const detail = getApiErrorDetail(err, 'Registration failed');
        if (code === 'DUPLICATE_EMAIL' || /already exists/i.test(detail)) {
          toast.error(
            `${detail} Use the Login page with your existing password instead of registering again.`
          );
        } else {
          toast.error(detail);
        }
      }
      return;
    }

    const daily_schedule = workingDays.map((day) => ({
      day,
      start_time: schedule[day]?.start || '09:00 AM',
      end_time: schedule[day]?.end || '05:00 PM',
    }));

    const regYear = parseInt(formData.regYear, 10);
    const experienceYears = parseInt(formData.experience, 10);
    if (Number.isNaN(regYear) || regYear < 1950 || regYear > new Date().getFullYear()) {
      toast.error('Enter a valid registration year.');
      return;
    }
    if (Number.isNaN(experienceYears) || experienceYears < 0) {
      toast.error('Enter a valid experience (years).');
      return;
    }
    if (degreeTags.length === 0) {
      toast.error('Add at least one degree (e.g., MBBS).');
      return;
    }
    const avgConsultationTime = parseInt(formData.avgTime, 10);
    if (Number.isNaN(avgConsultationTime) || avgConsultationTime < 1 || avgConsultationTime > 120) {
      toast.error('Avg. consultation time must be between 1 and 120 minutes.');
      return;
    }

    try {
      await api.post('/api/v1/auth/register/doctor', {
        full_name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        registration_number: formData.regNo.trim(),
        registration_year: regYear,
        qualification: degreeTags.join(', ').trim(),
        doctor_category: formData.category,
        specialization: formData.specialization.trim(),
        experience_years: experienceYears,
        avg_consultation_time: avgConsultationTime,
        working_days: workingDays,
        daily_schedule,
      });

      const loginPayload = await loginWithApi(formData.email.trim(), formData.password);
      const u = loginPayload.user || {};
      applyProfileToSession(
        normalizeUserProfile({
          ...u,
          id: u.id,
          role: loginPayload.role || 'doctor',
          status: u.status,
          phone: u.phone,
        })
      );
      localStorage.setItem('user_role', 'doctor');

      toast.success('Account created. Complete platform verification to continue.');
      navigate('/approval-pending', { replace: true, state: { stage: 'platform' } });
    } catch (err) {
      const code = err?.code || err?.error?.code;
      const detail = getApiErrorDetail(err, 'Registration failed');
      if (code === 'DUPLICATE_EMAIL' || /already exists/i.test(detail)) {
        toast.error(
          `${detail} Use the Login page with your existing password instead of registering again.`
        );
      } else {
        toast.error(detail);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] px-4 py-10 font-jakarta md:px-6 md:py-12">
      <div className="mx-auto flex max-w-3xl flex-col items-stretch lg:max-w-5xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-1">
            <ClinicBrand align="start" />
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
              Hospital Panel
            </span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 self-start rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 sm:self-auto"
          >
            Already have an account?
            <ChevronRight className="h-4 w-4 text-[#2563eb]" strokeWidth={2} />
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-1 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#2563eb] px-3 py-1 text-xs font-medium text-white">
                Registration
              </span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Create your <span className="text-[#2563eb]">account</span>
            </h1>
            <p className="mt-2 text-base font-medium text-slate-500">
              Join your hospital team — we&apos;ll verify your profile before access.
            </p>
          </div>

          <FormSection title="Select role" icon={<User className="h-5 w-5" strokeWidth={2} />}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-4">
              <RoleCard
                active={role === 'doctor'}
                onClick={() => setRole('doctor')}
                tone="doctor"
                icon={<Stethoscope className="h-6 w-6" strokeWidth={2} />}
                label="Doctor"
                desc="Access patient queues, history & prescriptions"
              />
              <RoleCard
                active={role === 'receptionist'}
                onClick={() => setRole('receptionist')}
                tone="receptionist"
                icon={<UserCircle className="h-6 w-6" strokeWidth={2} />}
                label="Receptionist"
                desc="Manage walk-ins, tokens & check-ins"
              />
            </div>
          </FormSection>

          <FormSection title="Identity details" icon={<ShieldCheck className="h-5 w-5" strokeWidth={2} />}>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-x-8 md:gap-y-6">
              <InputField
                label="Full legal name"
                name="name"
                icon={<User className="h-[18px] w-[18px]" />}
                value={formData.name}
                onChange={handleInputChange}
                placeholder="John Doe"
                required
              />
              <InputField
                label="Email"
                name="email"
                icon={<Mail className="h-[18px] w-[18px]" />}
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="you@hospital.com"
                required
              />
              <InputField
                label="Phone"
                name="phone"
                icon={<Phone className="h-[18px] w-[18px]" />}
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="+91 98765 43210"
                required
              />
              <InputField
                label="Password"
                name="password"
                icon={<Lock className="h-[18px] w-[18px]" />}
                type="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Min. 6 characters"
                required
              />
            </div>
          </FormSection>

          {role === 'doctor' && (
            <>
              <FormSection title="Medical credentials" icon={<Award className="h-5 w-5" strokeWidth={2} />}>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-6">
                  <InputField
                    label="State Medical Council No."
                    name="regNo"
                    icon={<ShieldCheck className="h-4 w-4" />}
                    value={formData.regNo}
                    onChange={handleInputChange}
                    placeholder="MH12345"
                    required
                  />
                  <InputField
                    label="Registration year"
                    name="regYear"
                    icon={<Clock className="h-4 w-4" />}
                    value={formData.regYear}
                    onChange={handleInputChange}
                    placeholder="2015"
                    required
                  />
                  <InputField
                    label="Years of Experience"
                    name="experience"
                    icon={<Briefcase className="h-4 w-4" />}
                    type="number"
                    min={0}
                    step={1}
                    value={formData.experience}
                    onChange={handleInputChange}
                    placeholder="10"
                    required
                  />
                  <InputField
                    label="Avg. consult (mins)"
                    name="avgTime"
                    icon={<Clock className="h-4 w-4" />}
                    type="number"
                    min={1}
                    max={120}
                    step={1}
                    value={formData.avgTime}
                    onChange={handleInputChange}
                    placeholder="15"
                    required
                  />
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="ml-0.5 text-xs font-semibold text-slate-500">Doctor category</label>
                    <div className="relative">
                      <input
                        value={categoryQuery}
                        onChange={(e) => {
                          setCategoryQuery(e.target.value);
                          setFormData((prev) => ({ ...prev, category: e.target.value }));
                          setShowCategoryList(true);
                        }}
                        onFocus={() => setShowCategoryList(true)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-4 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                        placeholder="Search category..."
                        required
                      />
                      {showCategoryList && (
                        <div className="absolute z-20 mt-2 max-h-48 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                          {filteredCategories.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                setCategoryQuery(c);
                                setFormData((prev) => ({ ...prev, category: c }));
                                setShowCategoryList(false);
                              }}
                              className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {c}
                            </button>
                          ))}
                          {filteredCategories.length === 0 && (
                            <p className="px-3 py-2 text-sm text-slate-500">No category found</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="ml-0.5 text-xs font-semibold text-slate-500">Specialization</label>
                    <div className="relative">
                      <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <Stethoscope className="h-4 w-4" />
                      </div>
                      <input
                        name="specialization"
                        list="specialization-suggestions"
                        value={formData.specialization}
                        onChange={handleInputChange}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                        placeholder="Start typing specialization..."
                        required
                      />
                    </div>
                    <datalist id="specialization-suggestions">
                      {SPECIALIZATION_SUGGESTIONS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="mt-6 space-y-2">
                  <label className="ml-0.5 text-xs font-semibold text-slate-500">Degrees / qualifications</label>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 focus-within:border-blue-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
                    <div className="mb-2 flex flex-wrap gap-2">
                      {degreeTags.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
                        >
                          {d}
                          <button type="button" onClick={() => removeDegreeTag(d)} className="text-blue-500 hover:text-blue-700">
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <input
                      value={degreeInput}
                      onChange={(e) => setDegreeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addDegreeTag(degreeInput);
                        }
                      }}
                      list="degree-suggestions"
                      className="w-full bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400"
                      placeholder="Type MB for MBBS, press Enter to add"
                    />
                    <datalist id="degree-suggestions">
                      {DEGREE_SUGGESTIONS.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </FormSection>

              <FormSection title="Working schedule" icon={<Clock className="h-5 w-5" strokeWidth={2} />}>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Working days</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setWorkingDays((prev) =>
                          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                        )
                      }
                      className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all active:scale-[0.99] ${
                        workingDays.includes(day)
                          ? 'bg-[#2563eb] text-white shadow-sm'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  ))}
                </div>

                <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {workingDays.map((day) => (
                    <div
                      key={day}
                      className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 transition-colors hover:border-slate-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563eb]" />
                          {day}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToAll(day)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563eb] transition-all hover:bg-[#2563eb] hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy to all
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <TimeInput
                          label="Day start"
                          value={schedule[day].start}
                          onChange={(v) =>
                            setSchedule({ ...schedule, [day]: { ...schedule[day], start: v } })
                          }
                        />
                        <TimeInput
                          label="Day end"
                          value={schedule[day].end}
                          onChange={(v) =>
                            setSchedule({ ...schedule, [day]: { ...schedule[day], end: v } })
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </FormSection>
            </>
          )}

          <div className="space-y-4 pt-2">
            <button
              type="submit"
              className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563eb] py-4 text-base font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99]"
            >
              Submit profile for verification
              <ChevronRight
                className="h-5 w-5 transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </button>
            <p className="text-center text-[10px] font-medium uppercase tracking-[0.28em] text-slate-400">
              Secure registration • Sehat Nxt+ Clinic Panel
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormSection({ title, icon, children }) {
  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563eb]">
          {icon}
        </div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function RoleCard({ active, onClick, icon, label, desc, tone }) {
  const iconWrap =
    tone === 'doctor'
      ? 'bg-emerald-500 text-white'
      : 'bg-violet-500 text-white';
  const idleWrap = tone === 'doctor' ? 'bg-emerald-50 text-emerald-600' : 'bg-violet-50 text-violet-600';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-2xl border bg-white p-5 text-left shadow-sm transition-all active:scale-[0.99] ${
        active ? 'border-[#2563eb] ring-2 ring-blue-500/20' : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div
        className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${active ? iconWrap : `${idleWrap} opacity-90`}`}
      >
        {icon}
      </div>
      <h3 className="text-lg font-bold text-slate-900">{label}</h3>
      <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-500">{desc}</p>
      {active && (
        <div className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#2563eb] text-white shadow-sm">
          <Check className="h-4 w-4" strokeWidth={2.5} />
        </div>
      )}
    </button>
  );
}

function InputField({ label, icon, ...props }) {
  return (
    <div className="space-y-2">
      <label className="ml-0.5 text-xs font-semibold text-slate-500">{label}</label>
      <div className="relative">
        <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</div>
        <input
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
          {...props}
        />
      </div>
    </div>
  );
}

function TimeInput({ label, value, onChange }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition-all focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );
}
