import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, ArrowRight, Activity } from 'lucide-react';
import { toast } from 'sonner';
import { MOCK_PLATFORM_ADMIN } from '../../lib/mockCredentials';
import { LS } from '../../lib/approvalPipeline';

export default function PlatformAdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleAdminLogin = (e) => {
    e.preventDefault();
    const ok =
      email.trim().toLowerCase() === MOCK_PLATFORM_ADMIN.email.toLowerCase() &&
      password === MOCK_PLATFORM_ADMIN.password;
    if (!ok) {
      toast.error('Invalid platform admin credentials.');
      return;
    }
    setIsLoading(true);
    localStorage.setItem(LS.admin_session, 'true');
    setTimeout(() => {
      navigate('/platform-admin/verify-queue', { replace: true });
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-900/20 rounded-full blur-[120px]" />

      <div className="w-full max-w-md z-10 animate-in fade-in zoom-in duration-700">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-blue-600 rounded-[32px] shadow-2xl shadow-blue-900/50 mb-6">
            <ShieldCheck className="text-white" size={40} />
          </div>
          <h1 className="text-4xl font-black text-white italic tracking-tighter">
            Sehat <span className="text-blue-500">Nxt+</span>
          </h1>
          <p className="text-slate-500 font-bold text-[10px] uppercase tracking-[0.4em] mt-3">
            Platform Administration Portal
          </p>
        </div>

        <div className="bg-slate-900/50 backdrop-blur-xl rounded-[48px] p-10 border border-slate-800 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            <h2 className="text-xl font-black text-white italic">Secure Terminal</h2>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-6">
            <div className="space-y-4">
              <div className="relative group">
                <Mail
                  className="absolute left-6 top-6 text-slate-600 group-focus-within:text-blue-500 transition-colors"
                  size={20}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@sehatnxt.com"
                  className="w-full pl-16 pr-8 py-6 bg-slate-800/50 rounded-3xl border border-slate-700 focus:border-blue-500 outline-none font-bold text-white placeholder:text-slate-600 transition-all"
                  required
                />
              </div>
              <div className="relative group">
                <Lock
                  className="absolute left-6 top-6 text-slate-600 group-focus-within:text-blue-500 transition-colors"
                  size={20}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-16 pr-8 py-6 bg-slate-800/50 rounded-3xl border border-slate-700 focus:border-blue-500 outline-none font-bold text-white placeholder:text-slate-600 transition-all"
                  required
                />
              </div>
            </div>

            <p className="text-[10px] text-slate-500 font-bold">
              Demo: {MOCK_PLATFORM_ADMIN.email} / {MOCK_PLATFORM_ADMIN.password}
            </p>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-6 rounded-[32px] font-black text-lg shadow-xl shadow-blue-900/20 flex items-center justify-center gap-3 active:scale-95 transition-all group overflow-hidden relative disabled:opacity-70"
            >
              {isLoading ? (
                <Activity className="animate-spin" size={24} />
              ) : (
                <>
                  Authorize access <ArrowRight className="group-hover:translate-x-2 transition-transform" size={20} />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center mt-10 text-[9px] font-black text-slate-600 uppercase tracking-[0.3em]">
          System-wide verification queue • Stage 2
        </p>
      </div>
    </div>
  );
}
