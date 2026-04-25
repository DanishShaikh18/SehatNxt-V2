import { useEffect, useMemo, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  Award,
  Clock,
  IndianRupee,
  Save,
  Camera,
  ShieldCheck,
} from 'lucide-react';
import { readUserData } from '@/lib/approvalPipeline';
import { useUserRole } from '@/context/UserRoleContext';
import { fetchUserProfile, patchMyProfile } from '@/services/userProfile';
import { getApiErrorDetail } from '@/lib/apiError';
import { readPageNavCache, writePageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import { toast } from 'sonner';

const PROFILE_KEY = 'sehatnxt_doctor_profile_v1';

function loadSavedProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  } catch {
    return {};
  }
}

export default function Profile() {
  const { isReceptionist } = useUserRole();
  const u = readUserData();
  const saved = loadSavedProfile();
  const boot = useMemo(() => readPageNavCache(pageNavKeys.profile()), []);
  const [fromApi, setFromApi] = useState(() =>
    boot?.hasDoctorProfile ? { raw: { doctor_profile: {} } } : null,
  );

  const [profile, setProfile] = useState(() => {
    const defaults = {
      name: saved.name ?? u.name ?? 'Dr. Rahul Sharma',
      email: saved.email ?? u.email ?? 'drrahul@cityhospital.com',
      phone: saved.phone ?? u.phone ?? '9876543210',
      regNo: saved.regNo ?? 'MH12345',
      spec: saved.spec ?? 'Cardiologist',
      degree: saved.degree ?? '',
      exp: saved.exp ?? '12',
      fees: saved.fees ?? '',
      avgTime: saved.avgTime ?? '',
      bio: saved.bio ?? '',
    };
    return boot?.profile ? { ...defaults, ...boot.profile } : defaults;
  });

  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchUserProfile();
        if (cancelled) return;
        setFromApi(p);
        const dp = p.raw?.doctor_profile;
        if (dp) {
          setProfile((prev) => {
            const next = {
              ...prev,
              name: p.name || prev.name,
              phone: p.phone || prev.phone,
              regNo: dp.registration_number ?? prev.regNo,
              spec: dp.specialization ?? prev.spec,
              degree: dp.qualification ?? prev.degree,
              exp: String(dp.experience_years ?? prev.exp),
              avgTime: dp.avg_consultation_time != null ? String(dp.avg_consultation_time) : prev.avgTime,
              fees: dp.consultation_fee != null ? String(dp.consultation_fee) : prev.fees,
            };
            writePageNavCache(pageNavKeys.profile(), {
              profile: next,
              hasDoctorProfile: true,
            });
            return next;
          });
        } else {
          setProfile((prev) => {
            const next = {
              ...prev,
              name: p.name || prev.name,
              phone: p.phone || prev.phone,
            };
            writePageNavCache(pageNavKeys.profile(), {
              profile: next,
              hasDoctorProfile: false,
            });
            return next;
          });
        }
      } catch {
        /* offline */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }));

  const persist = async () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    const patch = isReceptionist
      ? {
          phone: profile.phone,
          bio: profile.bio,
        }
      : {
          phone: profile.phone,
          bio: profile.bio,
          registration_number: profile.regNo,
          doctor_category: profile.spec,
          specialization: profile.spec,
          qualification: profile.degree,
          experience_years: Number.parseInt(String(profile.exp), 10) || 0,
          avg_consultation_time: Number.parseInt(String(profile.avgTime), 10) || 15,
        };
    try {
      await patchMyProfile(patch);
      let serverProfile = null;
      try {
        serverProfile = await fetchUserProfile({ force: true });
        setFromApi(serverProfile);
      } catch {
        /* still show local form state */
      }
      writePageNavCache(pageNavKeys.profile(), {
        profile,
        hasDoctorProfile: !!serverProfile?.raw?.doctor_profile,
      });
      toast.success('Profile synced with server');
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2200);
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not save profile'));
    }
  };

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#2563eb] px-3 py-1 text-xs font-medium text-white">
              Your profile
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Profile</h1>
          <p className="text-base font-medium text-slate-500">
            {isReceptionist
              ? 'Account details; phone and bio sync to the server.'
              : 'Verified credentials from registration; phone and bio sync to the server.'}
          </p>
        </div>
        <button
          type="button"
          onClick={persist}
          className="inline-flex items-center gap-2 self-start rounded-2xl bg-[#2563eb] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99] lg:self-auto"
        >
          <Save size={18} strokeWidth={2} />
          Save changes
        </button>
      </header>

      {savedToast && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          Profile saved.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="relative z-10">
              <button
                type="button"
                className="group relative mx-auto mb-6 flex h-28 w-28 cursor-pointer items-center justify-center rounded-2xl bg-slate-100 transition-colors hover:bg-slate-200"
              >
                <User size={44} className="text-slate-400" strokeWidth={1.5} />
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="text-white" size={22} />
                </span>
              </button>
              <h2 className="text-xl font-bold text-slate-900">{profile.name}</h2>
              <p className="mt-1 text-sm font-medium text-[#2563eb]">
                {isReceptionist ? 'Receptionist' : profile.spec}
              </p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck size={14} strokeWidth={2} />
                {isReceptionist ? 'Hospital staff' : 'Verified professional'}
              </div>
            </div>
            <div className="pointer-events-none absolute -bottom-8 -right-8 h-32 w-32 rounded-full bg-blue-50/80 blur-2xl" />
          </div>

          {!isReceptionist && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm">
              <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">Quick stats</p>
              <div className="space-y-3">
                <ProfileStat label="Consultation fee" value={profile.fees ? `₹${profile.fees}` : 'N/A'} />
                <ProfileStat label="Avg. time" value={profile.avgTime ? `${profile.avgTime} mins` : 'N/A'} />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8 lg:col-span-2">
          <h3 className="mb-8 text-sm font-semibold uppercase tracking-wider text-slate-400">
            {isReceptionist ? 'Account information' : 'Professional information'}
          </h3>
          {!isReceptionist && fromApi?.raw?.doctor_profile && (
            <p className="mb-6 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600">
              Registration no., specialization, and degree are <span className="font-bold text-slate-900">verified</span>{' '}
              from your onboarding record.
            </p>
          )}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
            <ProfileInput label="Full name" value={profile.name} onChange={update('name')} readOnly icon={<User size={18} />} />
            <ProfileInput label="Email" value={profile.email} onChange={update('email')} readOnly icon={<Mail size={18} />} />
            <ProfileInput label="Phone" value={profile.phone} onChange={update('phone')} icon={<Phone size={18} />} />
            {!isReceptionist && (
              <>
                <ProfileInput
                  label="Registration no. (verified)"
                  value={profile.regNo}
                  onChange={update('regNo')}
                  icon={<Award size={18} />}
                  readOnly
                />
                <ProfileInput
                  label="Specialization (verified)"
                  value={profile.spec}
                  onChange={update('spec')}
                  readOnly
                />
                <ProfileInput
                  label="Degree / qualification (verified)"
                  value={profile.degree}
                  onChange={update('degree')}
                  readOnly
                />
                <ProfileInput label="Experience (years)" value={profile.exp} onChange={update('exp')} readOnly />
              </>
            )}
            <div className="md:col-span-2">
              <label className="ml-0.5 text-xs font-semibold text-slate-500">Bio</label>
              <textarea
                value={profile.bio}
                onChange={update('bio')}
                rows={3}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                placeholder={isReceptionist ? 'Optional note' : 'Short intro for patients'}
              />
            </div>
            {!isReceptionist && (
              <div className="md:col-span-2 mt-2 grid grid-cols-1 gap-6 border-t border-slate-100 pt-8 md:grid-cols-2 md:gap-8">
                <ProfileInput
                  label="Consultation fee (₹)"
                  value={profile.fees}
                  onChange={update('fees')}
                  icon={<IndianRupee size={18} />}
                  desc="Saved locally on this device"
                />
                <ProfileInput
                  label="Avg. consultation time (mins)"
                  value={profile.avgTime}
                  onChange={update('avgTime')}
                  icon={<Clock size={18} />}
                  desc="Used for slot planning"
                  type="number"
                  min={1}
                  max={120}
                  step={1}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="text-center text-[10px] font-medium uppercase tracking-[0.28em] text-slate-400">
        Saved on this device • Sehat Nxt+ Clinic Panel
      </p>
    </div>
  );
}

function ProfileInput({ label, value, onChange, icon, desc, readOnly, type = 'text', min, max, step }) {
  return (
    <div className="space-y-2">
      <label className="ml-0.5 text-xs font-semibold text-slate-500">{label}</label>
      <div
        className={`flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 transition-all ${
          readOnly ? 'bg-slate-100/80' : 'bg-slate-50 focus-within:border-blue-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100'
        }`}
      >
        {icon && <span className="shrink-0 text-slate-400">{icon}</span>}
        <input
          className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-800 outline-none placeholder:text-slate-400 read-only:cursor-not-allowed read-only:text-slate-600"
          type={type}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={onChange}
          readOnly={readOnly}
        />
      </div>
      {desc && <p className="ml-0.5 text-xs font-medium text-slate-400">{desc}</p>}
    </div>
  );
}

function ProfileStat({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium text-slate-400">{label}</span>
      <span className="text-sm font-semibold">{value}</span>
    </div>
  );
}
