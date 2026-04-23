import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { 
  User as UserIcon, 
  Calendar as CalendarIcon, 
  ArrowRight,
  Sun,
  CloudSun,
  Moon,
  Star,
  Loader2
} from 'lucide-react';
import { getAvailableSlots } from '../services/booking';
import { getApiErrorDetail } from '../services/api';
import Header from '../components/Header';

// --- UTILITY FUNCTIONS ---

function toLocalISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime12(iso) {
  if (!iso) return '';
  const parts = iso.split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1] || '0', 10);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function slotBucket(iso) {
  const h = parseInt(iso.split(':')[0], 10);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

function isSlotStartInPast(selectedDate, startTime) {
  const normalized = startTime.length <= 5 ? `${startTime}:00` : startTime;
  const slotStart = new Date(`${selectedDate}T${normalized}`);
  return Number.isNaN(slotStart.getTime()) || Date.now() >= slotStart.getTime();
}

// --- SUB-COMPONENTS ---

const TimeSection = ({ title, Icon, list, colorClass, selectedSlot, pastCheck, onSelect }) => {
  if (list.length === 0) return null;
  return (
    <div className="mb-8 last:mb-0">
      <div className="flex items-center gap-3 mb-4">
        <div className={`p-2 rounded-xl ${colorClass.replace('text-', 'bg-').split(' ')[0]}/10`}>
          <Icon size={20} className={colorClass} />
        </div>
        <h3 className="text-[15px] font-bold text-slate-700 tracking-tight">{title}</h3>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {list.map((slot) => {
          const active = selectedSlot?.id === slot.id;
          const past = pastCheck(slot.start_time);

          return (
            <button
              type="button"
              key={slot.id}
              disabled={past}
              onClick={() => onSelect(slot)}
              className={`
                h-12 rounded-2xl border-2 transition-all duration-200 font-bold text-sm
                ${past 
                  ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-60' 
                  : active 
                    ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100 active:scale-95' 
                    : 'bg-white border-slate-100 text-slate-600 hover:border-blue-400 hover:text-blue-600'
                }
              `}
            >
              {formatTime12(slot.start_time)}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// --- MAIN COMPONENT ---

const BookAppointmentScreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: routeId } = useParams(); // Get ID from URL /doctor/:id
  const state = location.state || {};
  
  // Data Extraction
  const doctorId = state.doctorId || routeId;
  const doctorName = state.doctorName || 'Doctor Profile';
  const specialty = state.specialty || 'Internal Medicine';

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Generate next 3 days
  const dates = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return Array.from({ length: 3 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return {
        id: i,
        dayName: i === 0 ? 'Today' : days[d.getDay()],
        dayNum: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: toLocalISODate(d),
      };
    });
  }, []);

  // Sync Slots from API
  useEffect(() => {
    if (!doctorId || !selectedDate) {
      setSlots([]);
      setSelectedSlot(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingSlots(true);
      try {
        // Using getAvailableSlots which points to /api/v1/doctors/${id}/slots
        const list = await getAvailableSlots(doctorId, selectedDate);
        const open = list.filter((s) => s.available > 0 && s.is_active);
        if (!cancelled) {
          setSlots(open);
          setSelectedSlot(null);
        }
      } catch (e) {
        if (!cancelled) {
          setSlots([]);
          console.error("Slot fetch failed:", getApiErrorDetail(e));
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    })();
    return () => { cancelled = true; };
  }, [doctorId, selectedDate]);

  const grouped = useMemo(() => {
    const g = { morning: [], afternoon: [], evening: [], night: [] };
    slots.forEach((s) => g[slotBucket(s.start_time)].push(s));
    return g;
  }, [slots]);

  const handleConfirmPay = () => {
    if (!selectedSlot) return;
    navigate('/payment', {
      state: {
        doctorId,
        doctorName,
        doctorFee: 500,
        specialty,
        date: selectedDate,
        time: formatTime12(selectedSlot.start_time),
        slotId: selectedSlot.id,
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header
        variant="compact"
        title="Book Appointment"
        subtitle="Choose date and slot"
        showBack
      />

      {/* 2. Main Content Grid */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 md:py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Doctor Card + Date Picker (Sticky on Desktop) */}
          <div className="md:col-span-5 space-y-6 md:sticky md:top-24">
            
            {/* Doctor Info */}
            <div className="bg-white p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50 flex items-center gap-5">
              <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center shrink-0">
                <UserIcon size={40} className="text-slate-400" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-black text-slate-800 leading-tight truncate">{doctorName}</h2>
                <p className="text-sm font-semibold text-blue-500 mt-1">{specialty}</p>
                <div className="mt-3 inline-block bg-green-50 text-green-700 text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest border border-green-100">
                  OPD queue token
                </div>
              </div>
            </div>

            {/* Date Selection */}
            <div className="bg-white p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50">
              <h2 className="text-lg font-black text-slate-800 mb-5 px-1">Select Date</h2>
              <div className="grid grid-cols-3 gap-3">
                {dates.map((item) => {
                  const isActive = selectedDate === item.fullDate;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedDate(item.fullDate)}
                      className={`
                        py-4 rounded-[2rem] flex flex-col items-center border-2 transition-all duration-300
                        ${isActive 
                          ? 'bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-200 scale-[1.02]' 
                          : 'bg-slate-50 border-transparent text-slate-400 hover:border-blue-200'
                        }
                      `}
                    >
                      <span className="text-[10px] font-black uppercase mb-1 tracking-tighter">{item.dayName}</span>
                      <span className="text-sm font-black">{item.dayNum} {item.month}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Slots Picker */}
          <div className="md:col-span-7">
            <div className="bg-white p-6 md:p-10 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50 min-h-[500px] flex flex-col">
              <h2 className="text-lg font-black text-slate-800 mb-8 px-1">Available Slots</h2>
              
              {!selectedDate ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-300">
                  <CalendarIcon size={64} strokeWidth={1} />
                  <p className="mt-4 font-bold text-slate-400">Pick a date to load slots</p>
                </div>
              ) : loadingSlots ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20">
                  <Loader2 className="animate-spin text-blue-600" size={40} />
                  <p className="mt-4 text-sm font-bold text-slate-400 tracking-wide">Fetching slots...</p>
                </div>
              ) : slots.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
                  <p className="text-slate-400 font-bold">No slots available for this date.<br/>Try another one!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <TimeSection title="Morning" Icon={Sun} colorClass="text-amber-500" list={grouped.morning} selectedSlot={selectedSlot} onSelect={setSelectedSlot} pastCheck={(st) => isSlotStartInPast(selectedDate, st)} />
                  <TimeSection title="Afternoon" Icon={CloudSun} colorClass="text-blue-500" list={grouped.afternoon} selectedSlot={selectedSlot} onSelect={setSelectedSlot} pastCheck={(st) => isSlotStartInPast(selectedDate, st)} />
                  <TimeSection title="Evening" Icon={Moon} colorClass="text-indigo-500" list={grouped.evening} selectedSlot={selectedSlot} onSelect={setSelectedSlot} pastCheck={(st) => isSlotStartInPast(selectedDate, st)} />
                  <TimeSection title="Night" Icon={Star} colorClass="text-slate-800" list={grouped.night} selectedSlot={selectedSlot} onSelect={setSelectedSlot} pastCheck={(st) => isSlotStartInPast(selectedDate, st)} />
                  
                  {/* PC Confirm Button - Hidden on Mobile */}
                  <div className="mt-12 hidden md:block">
                    <button
                      disabled={!selectedSlot}
                      onClick={handleConfirmPay}
                      className={`
                        w-full h-16 rounded-3xl flex items-center justify-center gap-3 font-black text-lg shadow-2xl transition-all duration-200
                        ${!selectedSlot 
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' 
                          : 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-blue-200 hover:scale-[1.01] active:scale-[0.98]'
                        }
                      `}
                    >
                      CONFIRM AND PAY <ArrowRight strokeWidth={3} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* 3. Mobile-only Sticky Footer Bar */}
      <footer className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-xl border-t border-slate-100 md:hidden z-50">
        <div className="max-w-md mx-auto">
          <button
            disabled={!selectedSlot}
            onClick={handleConfirmPay}
            className={`
              w-full h-14 rounded-2xl flex items-center justify-center gap-3 font-black text-sm shadow-xl transition-all
              ${!selectedSlot 
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                : 'bg-blue-600 text-white shadow-blue-200 active:scale-[0.97]'
              }
            `}
          >
            CONFIRM AND PAY <ArrowRight size={18} strokeWidth={3} />
          </button>
        </div>
      </footer>
    </div>
  );
};

export default BookAppointmentScreen;