import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, UserRound, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import ClinicBrand from '../../components/brand/ClinicBrand';
import {
  findMockUser,
  findRegisteredUser,
  MOCK_PASSWORD,
} from '../../lib/mockCredentials';
import {
  persistSessionFromMockUser,
  resolveLifecycleDestination,
  isEmailPlatformApproved,
  isEmailClinicApproved,
  applyProfileToSession,
} from '../../lib/approvalPipeline';
import { loginWithApi, normalizeUserProfile } from '@/services/userProfile';
import { getApiErrorDetail } from '@/lib/apiError';

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const goAfterAuth = () => {
    const dest = resolveLifecycleDestination();
    navigate(dest.to, { replace: true, state: dest.state });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let user = findMockUser(email, password);
    if (!user) {
      const reg = findRegisteredUser(email, password);
      if (reg) {
        user = {
          id: reg.id,
          email: reg.email,
          name: reg.name,
          role: reg.role,
          is_platform_approved:
            !!reg.is_platform_approved || isEmailPlatformApproved(reg.email),
          is_clinic_approved: reg.clinic_id
            ? isEmailClinicApproved(reg.email) || !!reg.is_clinic_approved
            : false,
          clinic_id: reg.clinic_id || null,
          registrationNumber: reg.registrationNumber,
          specialization: reg.specialization,
        };
      }
    }

    if (!user) {
      try {
        const payload = await loginWithApi(email.trim(), password);
        const n = normalizeUserProfile(payload);
        if (n.role === 'platform_admin') {
          toast.error('Use the Platform Admin portal for administrator access.');
          return;
        }
        if (role === 'doctor' && n.role === 'receptionist') {
          toast.error('This account is a receptionist. Choose “Login as Receptionist”.');
          return;
        }
        if (role === 'receptionist' && n.role !== 'receptionist') {
          toast.error('This account is not a receptionist. Choose “Login as Doctor”.');
          return;
        }
        if (role === 'doctor' && n.role !== 'doctor') {
          toast.error('This account is not a doctor profile.');
          return;
        }
        applyProfileToSession(n);
        toast.success('Signed in');
        goAfterAuth();
        return;
      } catch (err) {
        const msg = getApiErrorDetail(err, 'Invalid email or password.');
        const code = err?.code || err?.error?.code;
        const hint =
          code === 'INVALID_CREDENTIALS'
            ? ' Use Login (not Register) if you already signed up — wrong password is the most common cause.'
            : '';
        toast.error(`${msg}${hint}`);
        return;
      }
    }

    if (role === 'doctor' && user.role === 'receptionist') {
      toast.error('This account is a receptionist. Choose “Login as Receptionist”.');
      return;
    }
    if (role === 'receptionist' && user.role !== 'receptionist') {
      toast.error(
        'This account is not a receptionist. Choose “Login as Doctor” or use reception@clinic.com.'
      );
      return;
    }
    if (role === 'doctor' && user.role === 'owner') {
      persistSessionFromMockUser(user);
      goAfterAuth();
      return;
    }
    if (role === 'doctor' && user.role === 'doctor') {
      persistSessionFromMockUser(user);
      goAfterAuth();
      return;
    }
    if (role === 'receptionist' && user.role === 'receptionist') {
      persistSessionFromMockUser(user);
      goAfterAuth();
      return;
    }
    toast.error('Role mismatch for this mock account.');
  };

  const fillMock = (presetEmail) => {
    setEmail(presetEmail);
    setPassword(MOCK_PASSWORD);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f3f4f6] px-4 py-10 font-jakarta">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm md:max-w-lg md:p-10">
        <ClinicBrand className="mb-8" />

        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[1.75rem]">
            Clinic Login
          </h1>
          <p className="text-sm font-medium text-slate-500">
            Choose your role or create a new account
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setRole('doctor')}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition-all active:scale-[0.99] ${
              role === 'doctor'
                ? 'border-blue-500 ring-2 ring-blue-500/20'
                : 'border-slate-200 hover:border-slate-300 hover:shadow'
            }`}
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
              <Stethoscope className="h-6 w-6" strokeWidth={2} />
            </div>
            <p className="font-bold text-slate-900">Login as Doctor</p>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-500">
              Access patient queue and clinical workflow
            </p>
          </button>

          <button
            type="button"
            onClick={() => setRole('receptionist')}
            className={`rounded-2xl border bg-white p-5 text-left shadow-sm transition-all active:scale-[0.99] ${
              role === 'receptionist'
                ? 'border-blue-500 ring-2 ring-blue-500/20'
                : 'border-slate-200 hover:border-slate-300 hover:shadow'
            }`}
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500 text-white shadow-sm">
              <UserRound className="h-6 w-6" strokeWidth={2} />
            </div>
            <p className="font-bold text-slate-900">Login as Receptionist</p>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-500">
              Manage appointments and patient check-in
            </p>
          </button>
        </div>

        {role && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-4 rounded-2xl border border-slate-100 bg-slate-50/90 p-5 md:p-6"
          >
            <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sign in as {role === 'doctor' ? 'Doctor' : 'Receptionist'}
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                placeholder="you@clinic.com"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#2563eb] py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99]"
            >
              Continue
            </button>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-600">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                Mock logins (password: {MOCK_PASSWORD})
              </p>
              <button
                type="button"
                onClick={() => fillMock('dr.anand@clinic.com')}
                className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
              >
                Main doctor: dr.anand@clinic.com
              </button>
              <button
                type="button"
                onClick={() => fillMock('joining@clinic.com')}
                className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
              >
                Joining doctor: joining@clinic.com
              </button>
              <button
                type="button"
                onClick={() => fillMock('reception@clinic.com')}
                className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
              >
                Receptionist: reception@clinic.com
              </button>
              <button
                type="button"
                onClick={() => fillMock('receptionist@clinic.com')}
                className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
              >
                Receptionist (alias): receptionist@clinic.com
              </button>
              <button
                type="button"
                onClick={() => fillMock('pending@clinic.com')}
                className="block w-full text-left font-semibold text-amber-700 hover:underline"
              >
                Pending doctor: pending@clinic.com → platform approval screen
              </button>
              <button
                type="button"
                onClick={() => fillMock('newdoctor@clinic.com')}
                className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
              >
                No clinic yet: newdoctor@clinic.com → create or join
              </button>
              <button
                type="button"
                onClick={() => fillMock('subpending@clinic.com')}
                className="block w-full text-left font-semibold text-amber-700 hover:underline"
              >
                Awaiting owner: subpending@clinic.com → clinic approval
              </button>
            </div>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate('/register')}
          className="mt-8 flex w-full items-center gap-4 rounded-full bg-[#2563eb] px-5 py-4 text-left text-white shadow-md shadow-blue-500/25 transition-all hover:bg-blue-700 active:scale-[0.99]"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#2563eb] shadow-sm">
            <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold leading-tight">Create New Account</p>
            <p className="mt-0.5 text-xs font-medium text-blue-100">
              New to SehatNxt? Sign up and get started
            </p>
          </div>
        </button>

      </div>
    </div>
  );
}
