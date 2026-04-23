import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { User, Phone, ArrowRight, Smartphone, Loader2 } from 'lucide-react';
<<<<<<< HEAD
import SehatLogo from '../../assets/public/Sehatnxtlogo.png';
import { SEHAT_NXT_APK_URL } from '../../constants/appDownload';
=======

import SehatLogo from "../../assets/public/Sehatnxtlogo.png";

>>>>>>> a73141b3eea1cdd82d8b9bdc4faf5c06c3aa3956

const CompleteProfileScreen = () => {
  const navigate = useNavigate();
  const { user, completeProfile, isLoading } = useAuth();

  const [fullName, setFullName] = useState(() => {
    const n = String(user?.full_name || '').trim();
    if (!n || /^new patient$/i.test(n) || n.toLowerCase() === 'patient') return '';
    return n;
  });

  const [phone, setPhone] = useState(() => String(user?.phone || '').trim());

  const canSave = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    return fullName.trim().length >= 2 && digits.length >= 10;
  }, [fullName, phone]);

  const onSave = async (e) => {
    e.preventDefault();
    if (!canSave) return;

    try {
      await completeProfile(fullName.trim(), phone.trim());
      navigate('/', { replace: true });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not save profile.';
      alert(`Profile Error: ${msg}`);
    }
  };

  const setField = (setter) => (e) => setter(e.target.value);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center p-4 md:p-8">

      {/* Centered Premium Card */}
      <div className="w-full max-w-[480px] bg-white rounded-[40px] shadow-2xl shadow-blue-100/50 p-8 md:p-12 border border-slate-100 transition-all">

        {/* Header Section */}
        <div className="flex flex-col items-center mb-8 text-center">
          <img
            src={SehatLogo}
            alt="SehatNxt Logo"
            className="w-24 h-24 md:w-28 md:h-28 mb-4 object-contain"
          />
          <h1 className="text-2xl md:text-3xl font-black text-slate-900">Finish Setting Up</h1>
          <p className="text-slate-500 font-medium mt-2 leading-relaxed">
            We need your contact details so clinics can reach you about your visits.
          </p>
        </div>

        {/* Form Section */}
        <form onSubmit={onSave} className="space-y-6">

          {/* Full Name Input */}
          <div>
            <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">
              Full Name
            </label>
            <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
              <User size={20} className="text-slate-400" />
              <input
                className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium placeholder:text-slate-300"
                placeholder="Enter your full name"
                type="text"
                autoCapitalize="words"
                value={fullName}
                onChange={setField(setFullName)}
              />
            </div>
          </div>

          {/* Phone Input */}
          <div>
            <label className="text-[11px] uppercase tracking-[1px] text-slate-400 font-extrabold ml-1 mb-2 block">
              Phone Number
            </label>
            <div className="h-[56px] rounded-[20px] border border-slate-200 bg-slate-50 px-5 flex items-center focus-within:border-[#4F8CFF] focus-within:ring-4 focus-within:ring-[#4F8CFF]/10 transition-all">
              <Phone size={20} className="text-slate-400" />
              <input
                className="flex-1 ml-4 bg-transparent outline-none text-base text-slate-900 font-medium placeholder:text-slate-300"
                placeholder="10-digit mobile number"
                type="tel"
                value={phone}
                onChange={setField(setPhone)}
              />
            </div>
          </div>

          {/* Action Button */}
          <button
            type="submit"
            disabled={!canSave || isLoading}
            className={`w-full h-[58px] rounded-[20px] flex items-center justify-center gap-3 transition-all font-black text-lg shadow-lg ${!canSave || isLoading
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none'
                : 'bg-[#4F8CFF] hover:bg-[#3d7ae8] active:scale-[0.98] text-white shadow-[#4F8CFF]/30'
              }`}
          >
            {isLoading ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <>
                <span>Complete Profile</span>
                <ArrowRight size={20} />
              </>
            )}
          </button>
        </form>

        {/* Informational Footer */}
        <div className="mt-8 p-4 border border-slate-100 bg-slate-50 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-[#4F8CFF] p-2 rounded-xl text-white">
              <Smartphone size={18} />
            </div>
            <div>
              <p className="text-slate-900 font-bold text-sm">Download App</p>
              <p className="text-slate-500 text-xs">For offline records</p>
            </div>
          </div>
          <a
            href={SEHAT_NXT_APK_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[#4F8CFF] font-black text-sm hover:underline"
          >
            Get
          </a>
        </div>

      </div>
    </div>
  );
};

export default CompleteProfileScreen;
