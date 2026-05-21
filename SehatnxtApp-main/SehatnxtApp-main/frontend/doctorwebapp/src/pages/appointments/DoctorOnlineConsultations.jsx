import { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Video, Plus, Trash2, CheckCircle, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/services/api';
import { readUserData, LS } from '@/lib/approvalPipeline';
import { readPersistedClinicIdFromStorage } from '@/services/userProfile';

export default function DoctorOnlineConsultations() {
  const me = readUserData();
  const doctorId = me?.id;
  const clinicId = localStorage.getItem(LS.clinic_id) || readPersistedClinicIdFromStorage() || '';

  // State
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [apptsLoading, setApptsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(new Date());

  // Form State
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [duration, setDuration] = useState('15');

  // Keep now-timer updated to refresh Join button status every 10 seconds in real-time
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Slots
  const fetchSlots = useCallback(async () => {
    if (!doctorId) return;
    setSlotsLoading(true);
    try {
      const response = await api.get(`/online-slots/${doctorId}`);
      // Standardize Response handling
      setSlots(Array.isArray(response.data) ? response.data : response || []);
    } catch (err) {
      console.error('Failed to fetch online slots:', err);
      toast.error('Could not load online slots');
    } finally {
      setSlotsLoading(false);
    }
  }, [doctorId]);

  // Fetch Appointments
  const fetchAppointments = useCallback(async () => {
    setApptsLoading(true);
    try {
      const response = await api.get('/online-appointments/mine');
      setAppointments(Array.isArray(response.data) ? response.data : response || []);
    } catch (err) {
      console.error('Failed to fetch online appointments:', err);
      toast.error('Could not load upcoming appointments');
    } finally {
      setApptsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    if (doctorId) {
      fetchSlots();
      fetchAppointments();
    }
  }, [doctorId, fetchSlots, fetchAppointments]);

  // Form Submission — Create Slot
  const handleCreateSlot = async (e) => {
    e.preventDefault();
    if (!clinicId) {
      toast.error('You must be assigned to a clinic to create online slots.');
      return;
    }
    if (!date || !startTime || !endTime || !duration) {
      toast.error('Please fill in all slot creation fields.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/online-slots', {
        clinic_id: clinicId,
        date,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: parseInt(duration, 10),
      });

      toast.success('Online slot created successfully!');
      // Reset form
      setStartTime('');
      setEndTime('');
      fetchSlots();
    } catch (err) {
      toast.error(err.detail || err.message || 'Failed to create online slot');
    } finally {
      setSubmitting(false);
    }
  };

  // Mark appointment as complete
  const handleCompleteAppointment = async (apptId) => {
    try {
      await api.patch(`/online-appointments/${apptId}/complete`);
      toast.success('Appointment marked as completed!');
      fetchAppointments();
    } catch (err) {
      toast.error(err.detail || err.message || 'Failed to complete appointment');
    }
  };

  // Helper: Format Date beautifully
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const dateObj = new Date(dateStr);
    return dateObj.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Helper: Format Time YYYY-MM-DDTHH:MM:SS or HH:MM to 12h
  const formatTime12 = (raw) => {
    if (!raw) return '—';
    const s = String(raw);
    const iso = s.includes('T') ? s : `1970-01-01T${s}`;
    const dt = new Date(iso);
    return Number.isNaN(dt.getTime())
      ? s.slice(0, 5)
      : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  // Join Button Check (Dynamic 10 minute logic)
  const getJoinButtonDetails = (scheduledAtStr) => {
    const scheduledTime = new Date(scheduledAtStr);
    const diffMs = scheduledTime.getTime() - now.getTime();
    const diffMins = diffMs / (1000 * 60);

    // Active if current time is within 10 minutes of scheduled_at, or if it is already past scheduled_at
    const isActive = diffMins <= 10;

    if (isActive) {
      return {
        disabled: false,
        text: 'Join Video Consultation',
        className: 'bg-green-600 hover:bg-green-700 text-white shadow-md active:scale-95 transition',
      };
    } else {
      // Disabled if more than 10 minutes before schedule
      const minsRemaining = Math.ceil(diffMins);
      const countdownText = minsRemaining > 60 
        ? `${Math.floor(minsRemaining / 60)}h ${minsRemaining % 60}m remaining`
        : `${minsRemaining} mins remaining`;

      return {
        disabled: true,
        text: `Join Call (${countdownText})`,
        className: 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed',
      };
    }
  };

  return (
    <div className="space-y-8 pb-24 font-jakarta max-w-6xl mx-auto">
      {/* Header */}
      <header className="space-y-2">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[#2563eb]">Virtual Care</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">
          Online Consultations
        </h1>
        <p className="text-sm font-medium text-slate-500">
          Manage your teleconsultation slots, see patient bookings, and spin up instant video rooms powered by Daily.co.
        </p>
      </header>

      {/* Grid of Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Slot Manager (Forms + List) */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Create Slot Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <div className="p-2 rounded-xl bg-blue-50 text-[#2563eb]">
                <Plus size={20} strokeWidth={2.5} />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Create Video Slot</h2>
            </div>

            <form onSubmit={handleCreateSlot} className="mt-5 space-y-4">
              {/* Date Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Date</label>
                <div className="relative mt-1">
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* Start & End Times */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Start Time</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">End Time</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* Consultation Duration */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Duration (Minutes)</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="10">10 Minutes</option>
                  <option value="15">15 Minutes</option>
                  <option value="20">20 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="45">45 Minutes</option>
                  <option value="60">60 Minutes</option>
                </select>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 rounded-xl bg-slate-950 hover:bg-slate-900 text-white font-bold py-3.5 text-sm shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]"
              >
                {submitting ? 'Creating Slot...' : 'Generate Online Slot'}
              </button>
            </form>
          </div>

          {/* Slots List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Your Created Slots</h2>
              <span className="text-xs bg-slate-100 text-slate-600 font-bold px-2.5 py-1 rounded-full">
                {slots.length} Total
              </span>
            </div>

            <div className="mt-4 max-h-[350px] overflow-y-auto pr-1 space-y-3">
              {slotsLoading ? (
                <div className="py-8 text-center text-sm font-medium text-slate-400">Loading slots...</div>
              ) : slots.length === 0 ? (
                <div className="py-12 text-center border-2 border-dashed border-slate-100 rounded-xl">
                  <Calendar className="mx-auto h-8 w-8 text-slate-300" strokeWidth={1.5} />
                  <p className="mt-2 text-xs font-semibold text-slate-400">No active online slots created.</p>
                </div>
              ) : (
                slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <Calendar size={13} className="text-slate-400" />
                        {formatDate(slot.date)}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                        <Clock size={12} />
                        {formatTime12(slot.start_time)} – {formatTime12(slot.end_time)} ({slot.duration_minutes}m)
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {slot.is_booked ? (
                        <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-amber-50 text-amber-700 border border-amber-200/50">
                          Booked
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/50">
                          Available
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Upcoming Booked Appointments */}
        <div className="lg:col-span-7 space-y-8">
          
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm min-h-[500px] flex flex-col">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <Video size={20} strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Virtual Consultations</h2>
                <p className="text-xs font-medium text-slate-400">Booked videocalls with your patients</p>
              </div>
            </div>

            <div className="mt-6 flex-1 space-y-4">
              {apptsLoading ? (
                <div className="py-16 text-center text-sm font-medium text-slate-400">Loading appointments...</div>
              ) : appointments.length === 0 ? (
                <div className="py-24 text-center border-2 border-dashed border-slate-100 rounded-2xl flex-1 flex flex-col items-center justify-center">
                  <Video className="h-12 w-12 text-slate-300 mb-3" strokeWidth={1.2} />
                  <h3 className="text-sm font-bold text-slate-800">No Online Consultations Yet</h3>
                  <p className="text-xs text-slate-400 max-w-[280px] mt-1">
                    When a patient books one of your available video slots, it will display here with call links.
                  </p>
                </div>
              ) : (
                appointments.map((appt) => {
                  const joinBtn = getJoinButtonDetails(appt.scheduled_at);
                  const isCompleted = appt.status === 'completed';
                  const isCancelled = appt.status === 'cancelled';

                  return (
                    <div
                      key={appt.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isCompleted 
                          ? 'bg-slate-50/50 border-slate-100 opacity-75' 
                          : isCancelled 
                            ? 'bg-red-50/20 border-red-100 opacity-60' 
                            : 'bg-white border-slate-150 hover:shadow-md'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-2">
                          {/* Patient Name */}
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Patient</span>
                            <h3 className="text-base font-extrabold text-slate-900">{appt.patient_name || 'Anonymous Patient'}</h3>
                          </div>

                          {/* Time & Details */}
                          <div className="flex flex-wrap gap-y-1 gap-x-4 text-xs font-semibold text-slate-500">
                            <span className="flex items-center gap-1">
                              <Calendar size={13} className="text-slate-400" />
                              {formatDate(appt.slot_date)}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock size={13} className="text-slate-400" />
                              {formatTime12(appt.slot_start_time)}
                            </span>
                          </div>
                        </div>

                        {/* Status Label */}
                        <div className="flex sm:flex-col items-start sm:items-end justify-between sm:justify-start gap-2">
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              <CheckCircle size={12} />
                              Completed
                            </span>
                          ) : isCancelled ? (
                            <span className="px-3 py-1 text-xs font-bold rounded-full bg-red-50 text-red-600 border border-red-100">
                              Cancelled
                            </span>
                          ) : (
                            <span className="px-3 py-1 text-xs font-bold rounded-full bg-blue-50 text-blue-600 border border-blue-100">
                              Upcoming
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Consultation Actions */}
                      {!isCompleted && !isCancelled && (
                        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                          {/* Join Video Room */}
                          <button
                            disabled={joinBtn.disabled}
                            onClick={() => window.open(appt.daily_room_url, '_blank', 'noopener,noreferrer')}
                            className={`flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold tracking-wide transition duration-150 ${joinBtn.className}`}
                          >
                            <Video size={16} strokeWidth={2.5} />
                            {joinBtn.text}
                          </button>

                          {/* Complete Call */}
                          <button
                            onClick={() => handleCompleteAppointment(appt.id)}
                            className="px-5 py-3 rounded-xl border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition text-sm font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle size={15} className="text-slate-400" />
                            Mark Done
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
