import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Mail, Lock, Eye, EyeOff, User, Phone, Loader2, Smartphone } from 'lucide-react';
import { friendlyAuthErrorMessage, isAxiosNetworkError } from '../../services/api';
// 's' ko 'S' se replace karein (Exactly match with filename in assets)
import SehatLogo from "../../assets/public/Sehatnxtlogo.png";
import AuthLegalNotice from '../../components/AuthLegalNotice';
import { SEHAT_NXT_APK_URL } from '../../constants/appDownload';

const RegisterScreen = () => {
  const navigate = useNavigate();
  const { register, isLoading, isAuthenticated } = useAuth();
  useEffect(() => {
    if (isAuthenticated && !isLoading) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);


  const [currentStep, setCurrentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    full_name: '',
    phone: '',
    preferred_language: 'en',
  });
  const [errors, setErrors] = useState({});

  const totalSteps = 2;
  const emailValid = useMemo(() => formData.email.trim().length > 0 && /^\S+@\S+\.\S+$/.test(formData.email), [formData.email]);
  const confirmMatches = useMemo(
    () => formData.confirmPassword.length === 0 || formData.confirmPassword === formData.password,
    [formData.confirmPassword, formData.password]
  );

  const setField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateStep = (step) => {
    const nextErrors = {};
    if (step === 1) {
      if (!formData.email.trim() || !emailValid) nextErrors.email = 'Enter a valid email address.';
      if (!formData.password || formData.password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
      if (!formData.confirmPassword || !confirmMatches) nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (step === 2) {
      if (!formData.full_name.trim()) nextErrors.full_name = 'Full name is required.';
      if (!formData.phone.trim()) nextErrors.phone = 'Phone number is required.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const onNext = async (e) => {
    if (e) e.preventDefault();
    if (!validateStep(currentStep)) return;

    if (currentStep < totalSteps) {
      setCurrentStep((s) => s + 1);
    } else {
      try {
        await register({
          email: formData.email.trim(),
          password: formData.password,
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim(),
          role: 'patient',
          preferred_language: formData.preferred_language || 'en',
        });
        navigate('/', { replace: true });
      } catch (error) {
        const detail = isAxiosNetworkError(error)
          ? 'Network error. Check server status.'
          : friendlyAuthErrorMessage(error);
        alert(`Registration Failed: ${detail}`);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center p-4 md:p-8">

      {/* Main Responsive Card */}
      <div className="w-full max-w-[480px] bg-white rounded-[40px] shadow-2xl shadow-blue-100/50 p-8 md:p-12 border border-slate-100 transition-all">

        {/* Header Section */}
        <div className="flex flex-col items-center mb-8">
          <img src={SehatLogo} alt="SehatNxt Logo" className="w-28 h-28 md:w-32 md:h-32 mb-4 object-contain" />
          <h1 className="text-2xl md:text-3xl font-black text-slate-900">Join Sehat Nxt</h1>
          <p className="text-slate-500 font-medium mt-1">Start your health journey</p>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-slate-100 rounded-full mb-8 overflow-hidden">
          <div
            className="h-full bg-[#4F8CFF] transition-all duration-500 ease-in-out"
            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
          />
        </div>

        {/* Form Content */}
        <form onSubmit={onNext} className="space-y-5">
          {currentStep === 1 ? (
            <div className="space-y-5 animate-in fade-in duration-500">
              <div>
                <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Email</label>
                <div className={`h-[56px] rounded-[20px] border ${errors.email ? 'border-red-300' : 'border-slate-200'} bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all`}>
                  <Mail size={20} className="text-slate-400" />
                  <input
                    className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                    placeholder="name@company.com"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setField('email', e.target.value)}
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
                    value={formData.password}
                    onChange={(e) => setField('password', e.target.value)}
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
              <div>
                <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Confirm Password</label>
                <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
                  <Lock size={20} className="text-slate-400" />
                  <input
                    className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                    placeholder="••••••••"
                    type={showConfirmPassword ? "text" : "password"}
                    value={formData.confirmPassword}
                    onChange={(e) => setField('confirmPassword', e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-in fade-in duration-500">
              <div>
                <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Full Name</label>
                <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
                  <User size={20} className="text-slate-400" />
                  <input
                    className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                    placeholder="John Doe"
                    type="text"
                    value={formData.full_name}
                    onChange={(e) => setField('full_name', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">Phone Number</label>
                <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
                  <Phone size={20} className="text-slate-400" />
                  <input
                    className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium"
                    placeholder="+91 98765 43210"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-row gap-3 mt-4">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => s - 1)}
                className="flex-1 h-[56px] rounded-[20px] bg-slate-50 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 transition"
              >
                Back
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className={`${currentStep > 1 ? 'flex-[2]' : 'w-full'} h-[56px] bg-[#4F8CFF] hover:bg-[#3d7ae8] active:scale-[0.98] transition-all rounded-[20px] shadow-lg shadow-[#4F8CFF]/30 font-black text-white text-lg`}
            >
              {isLoading ? <Loader2 className="animate-spin mx-auto" /> : (currentStep === totalSteps ? 'Create Account' : 'Next Step')}
            </button>
          </div>
        </form>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-slate-500 font-medium text-sm">
            Already have an account?{' '}
            <button onClick={() => navigate('/login')} className="text-[#4F8CFF] font-black hover:underline">
              Sign In
            </button>
          </p>
        </div>

        <AuthLegalNotice className="mt-5" />

        {/* Install Banner */}
        <div className="mt-8 p-4 border border-slate-100 bg-slate-50 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-[#4F8CFF] p-2 rounded-xl text-white">
              <Smartphone size={18} />
            </div>
            <div>
              <p className="text-slate-900 font-bold text-sm">Get the App</p>
              <p className="text-slate-500 text-xs">Faster access</p>
            </div>
          </div>
          <a
            href={SEHAT_NXT_APK_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[#4F8CFF] font-black text-sm hover:underline"
          >
            Download
          </a>
        </div>

      </div>
    </div>
  );
};

export default RegisterScreen;