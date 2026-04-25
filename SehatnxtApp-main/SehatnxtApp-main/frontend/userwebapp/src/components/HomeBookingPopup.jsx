import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, X } from 'lucide-react';

export default function HomeBookingPopup() {
  const navigate = useNavigate();
  const [popup, setPopup] = useState(null);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('home_booking_popup');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed?.tokenNumber || !parsed?.doctorName) return;
      setPopup(parsed);
    } catch {
      setPopup(null);
    }
  }, []);

  const headline = useMemo(() => {
    if (!popup?.tokenNumber) return '';
    return `Token #${popup.tokenNumber} booked`;
  }, [popup]);

  useEffect(() => {
    if (!headline) return;
    let i = 0;
    const t = window.setInterval(() => {
      i += 1;
      setTyped(headline.slice(0, i));
      if (i >= headline.length) window.clearInterval(t);
    }, 45);
    return () => window.clearInterval(t);
  }, [headline]);

  if (!popup) return null;

  const closePopup = () => {
    localStorage.removeItem('home_booking_popup');
    setPopup(null);
  };

  return (
    <div className="mb-6">
      <div className="relative overflow-hidden rounded-[28px] border-2 border-emerald-300 bg-[#0ea5e9] p-5 text-white shadow-[0_0_0_2px_rgba(16,185,129,0.25),0_18px_40px_rgba(14,165,233,0.3)] animate-[pulse_1.5s_ease-in-out_infinite]">
        <button
          type="button"
          onClick={closePopup}
          className="absolute right-3 top-3 rounded-full bg-white/20 p-1.5 hover:bg-white/30"
          aria-label="Dismiss token notification"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Activity size={20} className="animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/80">Active Token</p>
            <h3 className="text-xl font-black tracking-tight">{typed || headline}</h3>
            <p className="truncate text-sm font-semibold text-white/90">{popup.doctorName}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            navigate('/tracking', {
              state: {
                doctorId: popup.doctorId,
                queueDate: popup.queueDate,
                doctorName: popup.doctorName,
                myTokenNumber: Number(popup.tokenNumber),
              },
            });
            closePopup();
          }}
          className="mt-4 w-full rounded-2xl bg-[#00D061] px-4 py-3 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-emerald-400/40 hover:bg-[#00bc57]"
        >
          Track Your Turn
        </button>
      </div>
    </div>
  );
}
