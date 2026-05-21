import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Video, 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Loader2,
  ExternalLink,
  ChevronLeft
} from 'lucide-react';
import { toast } from 'sonner';
import Header from '../components/Header';
import apiService, { getApiErrorDetail } from '../services/api';

export default function MyOnlineAppointments() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(new Date());

  // Update time reference every 10 seconds for real-time join unlocking
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.get('/online-appointments/mine');
      setAppointments(Array.isArray(response) ? response : response.data || []);
    } catch (err) {
      console.error('Failed to fetch user online appointments:', err);
      setError(getApiErrorDetail(err) || 'Could not load your online appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // Helper to format slot date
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

  // Helper to format slot time
  const formatTime12 = (rawTime) => {
    if (!rawTime) return '—';
    const s = String(rawTime);
    const iso = s.includes('T') ? s : `1970-01-01T${s}`;
    const dt = new Date(iso);
    return Number.isNaN(dt.getTime())
      ? s.slice(0, 5)
      : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  // Join Button Check (Dynamic 10 minute logic matching Doctor portal)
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
        className: 'bg-green-600 hover:bg-green-700 text-white shadow-md shadow-green-100 hover:shadow-lg hover:shadow-green-200 active:scale-[0.99] transition animate-pulse',
      };
    } else {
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
    <div className="flex flex-col bg-[#F8FAFC] min-h-screen pb-24 font-sans">
      <Header 
        variant="compact"
        title="My Teleconsultations"
        subtitle="Your scheduled virtual visits"
        showBack
      />

      <main className="max-w-4xl mx-auto px-4 py-6 w-full flex-1 flex flex-col">
        {/* Error State */}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3">
            <AlertCircle className="text-red-600 shrink-0" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-red-800">Connection Error</h4>
              <p className="text-xs text-red-600 font-medium">{error}</p>
            </div>
            <button
              onClick={fetchAppointments}
              className="px-4 py-2 bg-red-600 text-white font-bold text-xs rounded-xl hover:bg-red-700 transition"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <Loader2 className="h-10 w-10 text-blue-600 animate-spin mb-4" />
            <p className="text-sm font-bold text-slate-500">Loading your video bookings...</p>
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center bg-white border border-slate-100 rounded-[32px] p-8 md:p-12 shadow-sm my-auto">
            <div className="p-4 rounded-full bg-blue-50 text-[#3B82F6] mb-4">
              <Video size={40} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-bold text-slate-800">No Video Bookings Yet</h3>
            <p className="text-sm text-slate-500 max-w-sm mt-1 leading-relaxed">
              You haven't scheduled any online consultations. Find a doctor with open virtual slots to book a consultation.
            </p>
            <button
              onClick={() => navigate('/online-consultations')}
              className="mt-6 px-6 py-3 bg-[#3B82F6] hover:bg-blue-600 text-white font-bold text-sm rounded-xl transition shadow-md shadow-blue-100"
            >
              Find Virtual Doctors
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => {
              const joinBtn = getJoinButtonDetails(appt.scheduled_at);
              const isCompleted = appt.status === 'completed';
              const isCancelled = appt.status === 'cancelled';

              return (
                <div
                  key={appt.id}
                  className={`p-5 rounded-[24px] border transition-all ${
                    isCompleted 
                      ? 'bg-slate-50/50 border-slate-100 opacity-80' 
                      : isCancelled 
                        ? 'bg-red-50/10 border-red-100 opacity-60' 
                        : 'bg-white border-slate-150 shadow-sm hover:shadow-md'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Doctor</span>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {appt.doctor_name || 'Verified Doctor'}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-y-1 gap-x-4 text-xs font-semibold text-slate-500">
                        <span className="flex items-center gap-1">
                          <Calendar size={13} className="text-slate-400" />
                          {formatDate(appt.slot_date)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock size={13} className="text-slate-400" />
                          {formatTime12(appt.slot_start_time)} – {formatTime12(appt.slot_end_time)}
                        </span>
                      </div>
                    </div>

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
                          Upcoming Call
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Call Actions */}
                  {!isCompleted && !isCancelled && (
                    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                      <button
                        disabled={joinBtn.disabled}
                        onClick={() => window.open(appt.daily_room_url, '_blank', 'noopener,noreferrer')}
                        className={`flex-1 inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold tracking-wide transition duration-150 ${joinBtn.className}`}
                      >
                        <Video size={16} strokeWidth={2.5} />
                        {joinBtn.text}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
