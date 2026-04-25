import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import ClinicBrand from '@/components/brand/ClinicBrand';
import { adminLogin, PLATFORM_ADMIN } from '@/services/authService';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const em = email.trim();
    const pw = password;
    if (!em || !pw) {
      setError('Email and password are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setError('Enter a valid email address.');
      return;
    }
    const res = await adminLogin(em, pw);
    if (!res.ok) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    navigate('/admin/queue', { replace: true });
  };

  const fillDemo = () => {
    setEmail(PLATFORM_ADMIN.email);
    setPassword(PLATFORM_ADMIN.password);
    setError('');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f3f4f6] px-4 py-10 font-sans">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 shadow-sm md:max-w-lg md:p-10">
        <ClinicBrand className="mb-8" />

        <div className="space-y-2 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm">
            <Shield className="h-6 w-6" strokeWidth={2} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[1.75rem]">Admin Login</h1>
          <p className="text-sm font-medium text-slate-500">Platform medical registry · authorized personnel only</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-2xl border border-slate-100 bg-slate-50/90 p-5 md:p-6">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Sign in</p>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              placeholder="admin@sehatnxt.com"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Password</label>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              placeholder="••••••••"
            />
          </div>

          {error && <p className="text-center text-sm font-semibold text-red-600">{error}</p>}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#2563eb] py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99]"
          >
            Continue
          </button>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-600">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-700">Demo credentials</p>
            <button
              type="button"
              onClick={fillDemo}
              className="block w-full text-left font-semibold text-[#2563eb] hover:underline"
            >
              Platform admin: {PLATFORM_ADMIN.email}
            </button>
            <p className="text-slate-500">
              Password: <span className="font-mono font-semibold text-slate-700">{PLATFORM_ADMIN.password}</span>
            </p>
          </div>
        </form>

        <p className="mt-6 text-center text-[11px] font-medium text-slate-400">
          Session stores <span className="font-mono text-slate-500">admin_token</span> in this browser only.
        </p>
      </div>
    </div>
  );
}
