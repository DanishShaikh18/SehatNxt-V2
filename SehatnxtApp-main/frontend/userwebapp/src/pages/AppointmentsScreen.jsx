import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiService from '../services/api';
import { Calendar, LogIn, ArrowRight, Loader2, Search } from 'lucide-react';
import { saveQueueTrackingSession } from '../services/queueTrackingStorage';

function formatApptDate(iso) {
  try {
    const d = new Date(iso + (iso.includes('T') ? '' : 'T00:00:00'));
    return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function formatStatus(s) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeQueueDate(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') return raw.slice(0, 10);
  return null;
}

const AppointmentsScreen = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [loadError, setLoadError] = useState(null);

  const fetchAppointments = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiService.get('/appointments/me');
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      const st = e.response?.status;
      if (st === 401 || st === 403) {
        setLoadError('auth');
      } else {
        setLoadError('other');
      }
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const showLoginGate = !isAuthenticated || loadError === 'auth';
  const hasAppointments = items.length > 0;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pb-24 relative">
      <div className="bg-[#4F8CFF] flex flex-col items-center pt-10 pb-6 rounded-b-[32px] shadow-lg shadow-blue-200 relative z-10">
        <h1 className="text-[22px] font-black text-white tracking-wide">Appointments</h1>
        <p className="text-[13px] text-white/80 font-semibold mt-1">Manage your health visits</p>
      </div>

      <div className="flex-1 w-full max-w-md mx-auto px-5 pt-5 overflow-y-auto">
        {authLoading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="animate-spin text-[#4F8CFF]" size={36} />
          </div>
        ) : showLoginGate ? (
          <div className="bg-white rounded-[32px] p-8 mt-5 flex flex-col items-center border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center">
            <div className="w-[100px] h-[100px] rounded-full bg-blue-50 flex items-center justify-center mb-5">
              <LogIn size={40} className="text-[#4F8CFF]" />
            </div>
            <h2 className="text-[20px] font-extrabold text-slate-800">Please sign in</h2>
            <p className="text-sm text-slate-500 mt-2.5 leading-relaxed px-2">
              Sign in so we can load your upcoming visits with your account.
            </p>
            <button
              onClick={() => navigate('/login')}
              className="mt-8 bg-[#4F8CFF] text-white px-8 py-4 rounded-[20px] flex flex-row items-center font-black shadow-md transition active:scale-95"
            >
              Go to sign in
              <ArrowRight size={18} className="ml-2" />
            </button>
          </div>
        ) : loading ? (
          <div className="py-10 flex flex-col items-center">
            <Loader2 className="animate-spin text-[#4F8CFF]" size={36} />
            <p className="mt-3 text-sm text-slate-500 font-semibold">Loading appointments…</p>
          </div>
        ) : loadError === 'other' ? (
          <div className="bg-white rounded-[32px] p-8 mt-5 flex flex-col items-center border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center">
            <h2 className="text-[20px] font-extrabold text-slate-800">Could not load appointments</h2>
            <p className="text-sm text-slate-500 mt-2.5 leading-relaxed">
              Check your connection and try opening this tab again.
            </p>
            <button
              onClick={fetchAppointments}
              className="mt-6 bg-[#4F8CFF] text-white px-8 py-3.5 rounded-[20px] flex flex-row items-center font-black shadow-md transition active:scale-95"
            >
              Retry
            </button>
          </div>
        ) : !hasAppointments ? (
          <div className="bg-white rounded-[32px] p-8 mt-5 flex flex-col items-center border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center">
            <div className="w-[100px] h-[100px] rounded-full bg-blue-50 flex items-center justify-center mb-5">
              <Calendar size={40} className="text-[#4F8CFF]" />
            </div>
            <h2 className="text-[20px] font-extrabold text-slate-800">No upcoming visits</h2>
            <p className="text-sm text-slate-500 mt-2.5 leading-relaxed px-2">
              You do not have any upcoming appointments. Find doctors near you and book a slot.
            </p>
            <button
              onClick={() => navigate('/doctors')}
              className="mt-8 bg-[#4F8CFF] text-white px-8 py-4 rounded-[20px] flex flex-row items-center font-black shadow-md transition active:scale-95"
            >
              Find a Doctor
              <Search size={18} className="ml-2" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 mt-2">
            {items.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={async () => {
                  const payload = {
                    doctorId: row.doctor_id,
                    queueDate: normalizeQueueDate(row.date),
                    doctorName: row.doctor_name ?? 'Doctor',
                    myTokenNumber: Number(row.token_number ?? 0),
                  };
                  await saveQueueTrackingSession(payload);
                  navigate('/tracking', { state: payload });
                }}
                className="w-full text-left bg-white rounded-3xl p-5 border border-slate-100 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-row justify-between items-center">
                  <h3 className="text-[17px] font-extrabold text-slate-900 flex-1 mr-2">{row.doctor_name ?? 'Doctor'}</h3>
                  <div className="bg-blue-50 px-3 py-1 rounded-xl">
                    <span className="text-[13px] font-extrabold text-blue-600">#{row.token_number}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-500 mt-2 font-medium">
                  {formatApptDate(row.date)}
                  {row.slot_start_time ? ` · ${row.slot_start_time}` : ''}
                </p>
                <div className="mt-2.5">
                   <span className="text-[13px] font-bold text-blue-500 bg-blue-50/50 px-2.5 py-1 rounded-lg">
                     {formatStatus(row.status)}
                   </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AppointmentsScreen;
