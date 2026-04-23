import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Check, Calendar, Clock, MapPin, ChevronRight, Loader2 } from 'lucide-react';
import Header from '../components/Header';

const BookingSuccessScreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};

  const {
    tokenNumber = '1',
    doctorName = 'Dr. Sarah Johnson',
    date = 'Thu, 23 Apr',
    time = '9:00 am',
    doctorId,
    queueDate,
  } = state;

  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    // 🔹 Save queue session
    const tn = tokenNumber != null ? Number(tokenNumber) : NaN;
    if (doctorId && queueDate && !Number.isNaN(tn)) {
      localStorage.setItem('queue_session', JSON.stringify({
        doctorId,
        queueDate,
        doctorName,
        myTokenNumber: tn,
      }));
    }
    localStorage.setItem('home_booking_popup', JSON.stringify({
      tokenNumber: Number.isNaN(tn) ? tokenNumber : tn,
      doctorName,
      doctorId,
      queueDate,
      ts: Date.now(),
    }));
    
    // Trigger animation
    setTimeout(() => setAnimate(true), 100);
  }, [doctorId, queueDate, doctorName, tokenNumber]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      <Header
        variant="compact"
        title="Confirmation"
        subtitle="Booking successful"
      />

      {/* 🔹 MAIN CONTENT (Split Layout for PC) */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center">
          
          {/* LEFT COLUMN: Success Animation & Message */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left">
            <div 
              className={`w-24 h-24 md:w-32 md:h-32 rounded-full bg-green-500 flex items-center justify-center shadow-2xl shadow-green-500/40 transition-all duration-700 cubic-bezier(0.34, 1.56, 0.64, 1) ${
                animate ? 'scale-100 opacity-100 rotate-0' : 'scale-0 opacity-0 -rotate-45'
              }`}
            >
              <Check size={60} className="text-white" strokeWidth={4} />
            </div>
            
            <div className={`transition-all duration-700 delay-300 ${animate ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'}`}>
              <h2 className="text-3xl md:text-5xl font-black text-slate-900 mt-8 md:mt-10 leading-tight">
                Appointment <br className="hidden md:block" /> Confirmed!
              </h2>
              <p className="text-sm md:text-lg text-slate-500 mt-4 max-w-sm">
                Your visit with <span className="font-extrabold text-slate-800">{doctorName}</span> is all set and ready.
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN: Token Card & Action */}
          <div className={`lg:col-span-7 transition-all duration-1000 delay-500 ${animate ? 'translate-x-0 opacity-100' : 'md:translate-x-12 translate-y-8 opacity-0'}`}>
            <div className="bg-white rounded-[3rem] p-8 md:p-12 shadow-2xl shadow-slate-200/60 border border-slate-50 relative overflow-hidden">
              
              {/* Receipt Background Cutouts (PC Decor) */}
              <div className="hidden md:block absolute top-1/2 left-[-20px] w-10 h-10 bg-slate-50 rounded-full" />
              <div className="hidden md:block absolute top-1/2 right-[-20px] w-10 h-10 bg-slate-50 rounded-full" />

              <div className="flex flex-col items-center mb-8">
                <span className="text-[11px] md:text-xs font-black text-slate-400 tracking-[0.3em] uppercase">Your Token Number</span>
                <div className="relative mt-2">
                  <h1 className="text-7xl md:text-9xl font-black text-slate-900 leading-none">#{tokenNumber}</h1>
                  <div className="absolute -bottom-2 left-0 w-full h-2 bg-blue-500/10 rounded-full blur-sm" />
                </div>
              </div>

              <div className="w-full border-t-2 border-dashed border-slate-100 my-8" />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm">
                    <Calendar size={22} className="text-blue-500" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Date</p>
                    <p className="text-sm font-black text-slate-800">{date}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-sm">
                    <Clock size={22} className="text-blue-500" />
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider">Time Slot</p>
                    <p className="text-sm font-black text-slate-800">{time}</p>
                  </div>
                </div>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-50 text-center">
                <p className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
                  Verified by SehatNXT Queue System
                </p>
              </div>
            </div>

            {/* ACTION BUTTON */}
            <button
              onClick={() => navigate('/tracking', { state: { doctorId, queueDate, doctorName, myTokenNumber: Number(tokenNumber) }})}
              className="w-full bg-[#00D061] hover:bg-[#00B856] text-white flex items-center justify-between px-8 py-5 md:py-6 rounded-[2rem] mt-8 shadow-xl shadow-green-200 transition-all hover:scale-[1.01] active:scale-[0.98]"
            >
              <div className="flex items-center gap-4">
                <MapPin size={24} strokeWidth={2.5} />
                <span className="text-lg font-black tracking-tight">Track Your Turn</span>
              </div>
              <ChevronRight size={24} strokeWidth={4} />
            </button>
          </div>

        </div>
      </main>
    </div>
  );
};

export default BookingSuccessScreen;