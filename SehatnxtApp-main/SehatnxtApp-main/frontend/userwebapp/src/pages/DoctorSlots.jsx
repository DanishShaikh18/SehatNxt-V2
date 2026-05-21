import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { 
  User as UserIcon, 
  Calendar as CalendarIcon, 
  Clock, 
  ArrowRight,
  Loader2, 
  Video,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import Header from '../components/Header';
import apiService, { getApiErrorDetail } from '../services/api';

// Utility helper to format time
function formatTime12(timeStr) {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1] || '0', 10);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

// Helper to format slot date
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

// Group slots by time of day
function slotBucket(timeStr) {
  const h = parseInt(timeStr.split(':')[0], 10);
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  if (h < 21) return 'Evening';
  return 'Night';
}

export default function DoctorSlots() {
  const navigate = useNavigate();
  const { doctorId } = useParams();
  const location = useLocation();
  const doctor = location.state?.doctor || null;

  // State
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Fetch slots
  const fetchDoctorSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.get(`/online-slots/${doctorId}`);
      const fetchedSlots = Array.isArray(response) ? response : response.data || [];
      setSlots(fetchedSlots);
      
      // Auto-select the first available date that has slots
      if (fetchedSlots.length > 0) {
        const uniqueDates = [...new Set(fetchedSlots.map(s => s.date.split('T')[0]))].sort();
        setSelectedDate(uniqueDates[0]);
      }
    } catch (err) {
      console.error('Failed to fetch slots:', err);
      setError(getApiErrorDetail(err) || 'Could not load slots for this doctor.');
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    fetchDoctorSlots();
  }, [fetchDoctorSlots]);

  // Extract unique dates from slots
  const availableDates = useMemo(() => {
    const datesMap = {};
    slots.forEach(slot => {
      const dStr = slot.date.split('T')[0];
      if (!datesMap[dStr]) {
        const dateObj = new Date(slot.date);
        datesMap[dStr] = {
          fullDate: dStr,
          dayName: dateObj.toLocaleDateString(undefined, { weekday: 'short' }),
          dayNum: dateObj.getDate().toString(),
          month: dateObj.toLocaleDateString(undefined, { month: 'short' }),
          hasAvailable: false
        };
      }
      if (!slot.is_booked) {
        datesMap[dStr].hasAvailable = true;
      }
    });
    return Object.values(datesMap).sort((a, b) => a.fullDate.localeCompare(b.fullDate));
  }, [slots]);

  // Filter slots for the chosen date
  const filteredSlots = useMemo(() => {
    if (!selectedDate) return [];
    return slots.filter(slot => slot.date.split('T')[0] === selectedDate);
  }, [slots, selectedDate]);

  // Group slots by bucket
  const groupedSlots = useMemo(() => {
    const buckets = { Morning: [], Afternoon: [], Evening: [], Night: [] };
    filteredSlots.forEach(slot => {
      const bucket = slotBucket(slot.start_time);
      buckets[bucket].push(slot);
    });
    return buckets;
  }, [filteredSlots]);

  // Check if slot start time is in the past (for today's date)
  const isPastSlot = useCallback((slotDate, startTime) => {
    const todayStr = new Date().toISOString().split('T')[0];
    if (slotDate.split('T')[0] !== todayStr) return false;
    
    const [hours, minutes] = startTime.split(':');
    const slotTime = new Date();
    slotTime.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
    return Date.now() >= slotTime.getTime();
  }, []);

  // Handle slot booking
  const handleBookSlot = async () => {
    if (!selectedSlot) return;
    setBooking(true);
    try {
      await apiService.post('/online-appointments', {
        slot_id: selectedSlot.id
      });
      toast.success('Online video consultation booked successfully!');
      navigate('/my-online-appointments');
    } catch (err) {
      console.error('Failed to book appointment:', err);
      toast.error(getApiErrorDetail(err) || 'Booking failed. The slot may have been taken.');
      fetchDoctorSlots(); // reload slots
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header
        variant="compact"
        title="Schedule Video Consultation"
        subtitle="Select date and booking slot"
        showBack
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 md:py-10">
        {error && (
          <div className="mb-6 p-4 rounded-3xl bg-red-50 border border-red-200 flex items-center gap-3">
            <AlertCircle className="text-red-600 shrink-0" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-red-800">Error Loading Slots</h4>
              <p className="text-xs text-red-600 font-medium">{error}</p>
            </div>
            <button
              onClick={fetchDoctorSlots}
              className="px-4 py-2 bg-red-600 text-white font-bold text-xs rounded-xl hover:bg-red-700 transition"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Doctor Card & Date Picker */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            {/* Doctor Info */}
            <div className="bg-white p-6 rounded-[2.5rem] shadow-md border border-slate-100 flex items-center gap-5">
              <div className="w-20 h-20 rounded-[24px] bg-[#E0E7FF] flex items-center justify-center shrink-0">
                <UserIcon size={36} className="text-[#3B82F6]" fill="currentColor" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-extrabold text-slate-900 truncate">
                  {doctor?.full_name || 'Verified Specialist'}
                </h2>
                <p className="text-sm font-bold text-[#3B82F6] mt-0.5">
                  {doctor?.specialization || 'Online Consultation'}
                </p>
                <div className="mt-3 flex items-center gap-1.5 px-3 py-1.5 self-start rounded-full bg-indigo-50 border border-indigo-100 text-[#3F51B5] text-[10px] font-black uppercase tracking-wider">
                  <Video size={12} />
                  Video Call Link Provided
                </div>
              </div>
            </div>

            {/* Date Selection */}
            <div className="bg-white p-6 rounded-[2.5rem] shadow-md border border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900 mb-4 flex items-center gap-2">
                <CalendarIcon size={18} className="text-slate-400" />
                Select Date
              </h3>

              {loading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="animate-spin text-blue-600" size={24} />
                </div>
              ) : availableDates.length === 0 ? (
                <p className="text-sm text-slate-400 font-semibold text-center py-6">
                  No upcoming virtual slots scheduled by the doctor.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {availableDates.map((item) => {
                    const isActive = selectedDate === item.fullDate;
                    return (
                      <button
                        key={item.fullDate}
                        onClick={() => {
                          setSelectedDate(item.fullDate);
                          setSelectedSlot(null);
                        }}
                        className={`
                          py-3.5 rounded-2xl flex flex-col items-center border-2 transition-all duration-200
                          ${isActive 
                            ? 'bg-[#3B82F6] border-[#3B82F6] text-white shadow-lg shadow-blue-100' 
                            : 'bg-slate-50 border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-100'
                          }
                        `}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-wider mb-0.5">{item.dayName}</span>
                        <span className="text-sm font-extrabold">{item.dayNum} {item.month}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Time Slot Selection */}
          <div className="lg:col-span-7">
            <div className="bg-white p-6 md:p-8 rounded-[2.5rem] shadow-md border border-slate-100 min-h-[450px] flex flex-col justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 mb-6 flex items-center gap-2">
                  <Clock size={18} className="text-slate-400" />
                  Available Times
                </h3>

                {loading ? (
                  <div className="py-20 flex flex-col items-center justify-center">
                    <Loader2 className="animate-spin text-[#3B82F6] mb-3" size={32} />
                    <p className="text-xs font-bold text-slate-400">Loading consultation times...</p>
                  </div>
                ) : !selectedDate ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-350">
                    <CalendarIcon size={48} strokeWidth={1.5} />
                    <p className="text-sm font-bold mt-3">Select a date to view available slots</p>
                  </div>
                ) : filteredSlots.length === 0 ? (
                  <p className="text-sm text-slate-400 font-semibold text-center py-16">
                    No slots are available for the selected date.
                  </p>
                ) : (
                  <div className="space-y-6">
                    {Object.entries(groupedSlots).map(([bucket, list]) => {
                      if (list.length === 0) return null;
                      return (
                        <div key={bucket}>
                          <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-3">
                            {bucket}
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {list.map((slot) => {
                              const active = selectedSlot?.id === slot.id;
                              const isBooked = slot.is_booked;
                              const isPast = isPastSlot(slot.date, slot.start_time);
                              const disabled = isBooked || isPast;

                              return (
                                <button
                                  type="button"
                                  key={slot.id}
                                  disabled={disabled}
                                  onClick={() => setSelectedSlot(slot)}
                                  className={`
                                    py-3 px-4 rounded-xl border-2 font-bold text-sm text-center transition-all duration-150
                                    ${disabled
                                      ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed line-through opacity-60' 
                                      : active 
                                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white shadow-md shadow-blue-100 active:scale-95' 
                                        : 'bg-white border-slate-100 text-slate-700 hover:border-[#3B82F6]/30 hover:bg-slate-50'
                                    }
                                  `}
                                >
                                  {formatTime12(slot.start_time)}
                                  {isBooked && (
                                    <span className="block text-[9px] font-black uppercase text-slate-400 mt-0.5">Booked</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Confirm Booking Action Button */}
              {selectedDate && filteredSlots.length > 0 && (
                <div className="mt-10 border-t border-slate-100 pt-6">
                  <button
                    disabled={!selectedSlot || booking}
                    onClick={handleBookSlot}
                    className={`
                      w-full py-4 rounded-2xl flex items-center justify-center gap-2 font-extrabold text-base shadow-lg transition-all duration-200
                      ${!selectedSlot || booking
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-indigo-100 hover:scale-[1.01] active:scale-[0.98]'
                      }
                    `}
                  >
                    {booking ? (
                      <>
                        <Loader2 className="animate-spin" size={20} />
                        Booking Consultation Room...
                      </>
                    ) : (
                      <>
                        Confirm and Book Video Call
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
