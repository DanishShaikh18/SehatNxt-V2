import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, User, ShieldCheck, Bell, HelpCircle, FileText, Star, Trash2 } from 'lucide-react';

const SettingItem = ({ icon: Icon, title, isLast, color = "text-blue-500", bg = "bg-blue-50", type = "link", value, onPress }) => (
  <button
      onClick={onPress}
      className={`w-full flex flex-row items-center py-4 ${!isLast ? 'border-b border-slate-50' : ''} hover:bg-slate-50 transition`}
  >
      <div className={`w-10 h-10 rounded-xl ${bg} flex justify-center items-center`}>
          <Icon size={20} className={color} />
      </div>
      <span className="flex-1 ml-4 text-left text-[15px] font-bold text-slate-800">{title}</span>

      {type === "link" && <ChevronRight size={18} className="text-slate-300" />}

      {type === "switch" && (
          <div className="relative inline-block w-12 h-6 rounded-full transition-colors duration-300" style={{ backgroundColor: value ? '#4F8CFF' : '#E2E8F0' }}>
             <div className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform duration-300 transform ${value ? 'translate-x-6' : ''}`} />
          </div>
      )}
  </button>
);

const SettingsScreen = () => {
    const navigate = useNavigate();

    // State for toggles
    const [notifications, setNotifications] = useState(true);

    return (
        <div className="flex flex-col min-h-screen bg-slate-50 pb-20">
            {/* 🔹 PREMIUM CENTERED BLUE HEADER */}
            <div className="bg-[#4F8CFF] flex flex-row items-center justify-between px-4 pt-8 pb-6 rounded-b-[32px] shadow-lg shadow-blue-200 relative z-10">
              <button 
                onClick={() => navigate(-1)} 
                className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition"
              >
                <ChevronLeft size={24} color="white" />
              </button>
              <div className="flex flex-col items-center">
                  <h1 className="text-[20px] font-extrabold text-white tracking-wide">Settings</h1>
                  <p className="text-[12px] text-white/80 font-semibold mt-0.5">App preferences & help</p>
              </div>
              <div className="w-11" />
            </div>

            <div className="flex-1 overflow-y-auto px-5 pt-6 w-full max-w-md mx-auto">
                {/* ACCOUNT SECTION */}
                <h3 className="text-[12px] font-extrabold text-slate-400 mb-3 ml-1 uppercase tracking-widest">Account Settings</h3>
                <div className="bg-white rounded-[24px] px-4 mb-6 border border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                    <SettingItem icon={User} title="Edit Profile" onPress={() => alert('Coming Soon')} />
                    <SettingItem icon={ShieldCheck} title="Security & Password" onPress={() => alert('Coming Soon')} />
                    <SettingItem
                        icon={Bell}
                        title="Push Notifications"
                        type="switch"
                        value={notifications}
                        onPress={() => setNotifications(!notifications)}
                        isLast={true}
                    />
                </div>

                {/* SUPPORT SECTION */}
                <h3 className="text-[12px] font-extrabold text-slate-400 mb-3 ml-1 uppercase tracking-widest">Support & Info</h3>
                <div className="bg-white rounded-[24px] px-4 mb-6 border border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                    <SettingItem
                        icon={HelpCircle}
                        title="Help Center"
                        color="text-green-600" bg="bg-green-50"
                        onPress={() => alert('Our support team is available 24/7.')}
                    />
                    <SettingItem
                        icon={FileText}
                        title="Privacy Policy"
                        color="text-slate-500" bg="bg-slate-100"
                        onPress={() => alert('Your data is encrypted and secure.')}
                    />
                    <SettingItem
                        icon={Star}
                        title="Rate the App"
                        color="text-amber-500" bg="bg-amber-50"
                        isLast={true}
                        onPress={() => alert('We appreciate your feedback!')}
                    />
                </div>

                {/* DANGER ZONE */}
                <h3 className="text-[12px] font-extrabold text-red-400 mb-3 ml-1 uppercase tracking-widest">Danger Zone</h3>
                <div className="bg-white rounded-[24px] px-4 mb-2 border border-red-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
                    <SettingItem
                        icon={Trash2}
                        title="Delete Account"
                        color="text-red-500" bg="bg-red-50"
                        isLast={true}
                        onPress={() => {
                          if(window.confirm('This will permanently delete your medical history. Continue?')) {
                            alert('Action restricted.');
                          }
                        }}
                    />
                </div>

                <p className="text-center text-slate-300 text-[12px] font-bold mt-8 mb-4">Sehat Nxt v1.0.4 (Web)</p>
            </div>
        </div>
    );
};

export default SettingsScreen;
