import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { friendlyAuthErrorMessage, isAxiosNetworkError } from '../../services/api';



import SehatLogo from "../../assets/public/Sehatnxtlogo.png";


import AuthLegalNotice from '../../components/AuthLegalNotice';

const GoogleIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24">
    <path fill="#EA4335" d="M5.266 9.76453C6.199 6.93863 8.854 4.90909 12 4.90909C13.691 4.90909 15.218 5.50909 16.418 6.49091L19.909 3C17.782 1.14545 15.055 0 12 0C7.273 0 3.164 2.69091 1 6.83545L5.266 9.76453Z" />
    <path fill="#34A853" d="M16.036 18.0909C14.945 18.7273 13.545 19.0909 12 19.0909C8.854 19.0909 6.199 17.0614 5.266 14.2355L1 17.1645C3.164 21.3091 7.273 24 12 24C15.245 24 17.964 22.9091 20 21.0909L16.036 18.0909Z" />
    <path fill="#4A90E2" d="M23.636 12.2727C23.636 11.4545 23.545 10.6364 23.364 9.81818H12V14.4545H18.727C18.455 15.9091 17.455 17.2727 16.036 18.0909L20 21.0909C22.273 18.9091 23.636 15.8182 23.636 12.2727Z" />
    <path fill="#FBBC05" d="M5.266 14.2355C5.027 13.5091 4.909 12.7727 4.909 12C4.909 11.2273 5.027 10.4909 5.266 9.76453L1 6.83545C0.364 8.41818 0 10.1636 0 12C0 13.8364 0.364 15.5818 1 17.1645L5.266 14.2355Z" />
  </svg>
);

const LoginScreen = () => {
  const navigate = useNavigate();
  const { login, signInWithGoogle, isLoading, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(formData);
      navigate('/', { replace: true });
    } catch (error) {
      const detail = isAxiosNetworkError(error)
        ? 'Network error. Check backend and CORS settings.'
        : friendlyAuthErrorMessage(error);
      alert(`Login Failed: ${detail}`);
    }
  };

  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  return (
    // Gradient ensures the background "uses the whole screen"
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center p-4">

      {/* Responsive Width Strategy: 
        - w-full on mobile
        - max-w-md on tablet
        - max-w-lg on desktop (allows for more horizontal space)
      */}
      <div className="w-full max-w-md lg:max-w-lg bg-white rounded-[40px] shadow-2xl shadow-blue-100/50 p-8 md:p-12 border border-slate-100 transition-all">

        {/* Logo Section */}
        <div className="flex flex-col items-center mb-8">
          <img src={SehatLogo} alt="SehatNxt Logo" className="w-28 h-28 md:w-32 md:h-32 mb-4 object-contain" />
          <h1 className="text-2xl md:text-3xl font-black text-slate-900">Welcome Back</h1>
          <p className="text-slate-500 font-medium">Sign in to your account</p>
        </div>

        {/* Login Form */}
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Email Address</label>
            <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
              <Mail size={20} className="text-slate-400" />
              <input
                className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                placeholder="name@company.com"
                type="email"
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Password</label>
            <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
              <Lock size={20} className="text-slate-400" />
              <input
                className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                placeholder="••••••••"
                type={showPassword ? "text" : "password"}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="ml-2 h-8 w-8 shrink-0 grid place-items-center rounded-md text-slate-400 hover:text-[#4F8CFF]"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-[56px] bg-[#4F8CFF] hover:bg-[#3d7ae8] active:scale-[0.98] transition-all rounded-[20px] shadow-lg shadow-[#4F8CFF]/30 font-black text-white text-lg mt-2"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        {/* Register Link */}
        <div className="mt-6 text-center">
          <p className="text-slate-500 font-medium text-sm">
            Don't have an account?{' '}
            <button onClick={() => navigate('/register')} className="text-[#4F8CFF] font-black hover:underline">
              Join Sehat Nxt
            </button>
          </p>
        </div>

        <div className="my-6 flex items-center gap-4">
          <div className="h-[1px] flex-1 bg-slate-100" />
          <span className="text-slate-400 text-xs font-bold uppercase">Or</span>
          <div className="h-[1px] flex-1 bg-slate-100" />
        </div>

        <button
          onClick={signInWithGoogle}
          className="w-full h-[56px] rounded-[20px] border border-slate-200 bg-white hover:bg-slate-50 transition-all flex items-center justify-center gap-3 font-semibold text-slate-700"
        >
          <GoogleIcon />
          Continue with Google
        </button>

        <AuthLegalNotice className="mt-6" />

      </div>
    </div>
  );
};

export default LoginScreen;
