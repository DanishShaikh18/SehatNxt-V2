import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';
import { User, LogOut, ChevronRight, Stethoscope, Calendar, Settings, ShieldCheck, CreditCard, CircleHelp } from 'lucide-react';

const ProfileScreen = () => {
  const navigate = useNavigate();
  const { user, logout, isLoading } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      if (user) {
        setProfile({
          id: user.id,
          email: user.email,
          phone: user.phone,
          full_name: user.full_name,
          role: user.role,
          is_verified: user.is_verified,
          is_approved: user.is_approved,
        });
      }
    } catch (error) {
      alert('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      logout();
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center h-screen bg-white">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-3 text-slate-500 font-semibold">Loading profile...</p>
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <div className="flex flex-col min-h-screen bg-slate-50 pb-24 relative">
        <Header variant="compact" title="My Profile" subtitle="Account overview" />

        <div className="flex-1 overflow-y-auto px-5 w-full max-w-md mx-auto">
          
          {/* PROFILE CARD */}
          <div className="bg-white mx-1 mt-5 rounded-3xl p-6 flex flex-col items-center shadow-[0_10px_30px_rgba(0,0,0,0.05)] border border-slate-100 relative z-20">
            <div className="w-[90px] h-[90px] rounded-full bg-blue-50 flex items-center justify-center mb-4 border-4 border-white shadow-sm">
              <User size={46} className="text-[#4F8CFF]" />
            </div>
            <h2 className="text-[22px] font-black text-slate-900">{profile?.full_name || '—'}</h2>
            <p className="text-[14px] text-slate-500 font-medium mt-1">{profile?.email || '—'}</p>

            <div className="flex flex-row gap-2.5 mt-4">
              <div className="bg-[#4F8CFF] px-3 py-1.5 rounded-full">
                <span className="text-white text-[11px] font-extrabold uppercase tracking-widest">{profile?.role || 'Patient'}</span>
              </div>
              {profile?.is_verified && (
                <div className="flex flex-row items-center bg-green-50 px-3 py-1.5 rounded-full border border-green-100">
                  <ShieldCheck size={14} className="text-green-600" />
                  <span className="text-green-700 text-[11px] font-bold ml-1.5 uppercase tracking-wide">Verified</span>
                </div>
              )}
            </div>
          </div>

          {/* ACTIONS SECTION */}
          <div className="mt-8">
            <h3 className="text-[12px] font-extrabold text-slate-400 mb-4 ml-1 uppercase tracking-widest">Quick Actions</h3>

            <button 
              onClick={() => navigate('/doctors')}
              className="w-full flex flex-row items-center bg-white p-4 rounded-2xl mb-3 border border-slate-100 hover:shadow-md transition group"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex justify-center items-center group-hover:scale-105 transition">
                <Stethoscope size={20} className="text-blue-500" />
              </div>
              <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">Find & Book Doctor</span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>

            <button 
              onClick={() => navigate('/appointments')}
              className="w-full flex flex-row items-center bg-white p-4 rounded-2xl mb-3 border border-slate-100 hover:shadow-md transition group"
            >
              <div className="w-10 h-10 rounded-xl bg-green-50 flex justify-center items-center group-hover:scale-105 transition">
                <Calendar size={20} className="text-green-600" />
              </div>
              <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">My Appointments</span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/help')}
              className="w-full flex flex-row items-center bg-white p-4 rounded-2xl mb-3 border border-slate-100 hover:shadow-md transition group"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex justify-center items-center group-hover:scale-105 transition">
                <CircleHelp size={20} className="text-amber-600" />
              </div>
              <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">Help Center</span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/coming-soon', { state: { title: 'Payments & Billing' } })}
              className="w-full flex flex-row items-center bg-white p-4 rounded-2xl mb-3 border border-slate-100 hover:shadow-md transition group"
            >
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex justify-center items-center group-hover:scale-105 transition">
                <CreditCard size={20} className="text-purple-500" />
              </div>
              <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">Payments & Billing</span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>

            <button 
              onClick={() => navigate('/settings')}
              className="w-full flex flex-row items-center bg-white p-4 rounded-2xl mb-3 border border-slate-100 hover:shadow-md transition group"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-50 flex justify-center items-center group-hover:scale-105 transition">
                <Settings size={20} className="text-slate-500" />
              </div>
              <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">Settings</span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>
          </div>

          {/* LOGOUT */}
          <button
            onClick={handleLogout}
            disabled={isLoading}
            className="w-full flex flex-row items-center justify-center mt-6 py-4 rounded-2xl border border-red-100 bg-red-50 hover:bg-red-100 transition active:scale-95"
          >
            <LogOut size={20} className="text-red-500" />
            <span className="text-red-600 text-[15px] font-extrabold ml-2.5">Logout from Account</span>
          </button>
          
        </div>
      </div>
    </ProtectedRoute>
  );
};

export default ProfileScreen;
