import React, { useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ChevronRight } from 'lucide-react';
import { getQueue } from '../services/booking';
// import { loadQueueTrackingSession } from '../services/queueTrackingStorage'; // stub until ported

function deriveCurrentServing(tokens) {
  const inC = tokens.find((t) => t.status === 'in_consultation');
  if (inC) return inC.token_number;
  const arrived = tokens
    .filter((t) => t.status === 'arrived')
    .sort((a, b) => a.token_number - b.token_number);
  if (arrived.length) return arrived[0].token_number;
  return null;
}

const LiveTrackingBar = () => {
  const navigate = useNavigate();
  const [currentServing, setCurrentServing] = useState(null);
  const [userToken, setUserToken] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Temporary stub for loadQueueTrackingSession
      const s = JSON.parse(localStorage.getItem('queue_session') || 'null');
      if (!s || cancelled) {
        setVisible(false);
        return;
      }
      setUserToken(s.myTokenNumber);
      try {
        const q = await getQueue(s.doctorId, s.queueDate);
        if (cancelled) return;
        const mine = q.find(
          (t) => t.token_number === s.myTokenNumber && t.status === 'completed'
        );
        if (mine) {
          setVisible(false);
          return;
        }
        const cur = deriveCurrentServing(q);
        setCurrentServing(cur);
        setVisible(true);
      } catch (e) {
        if (!cancelled) {
          setCurrentServing(null);
          setVisible(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible || userToken <= 0) return null;

  const patientsAhead =
    currentServing != null && userToken > currentServing ? userToken - currentServing : 0;

  if (currentServing != null && userToken < currentServing) return null;

  return (
    <div className="fixed bottom-[80px] left-0 right-0 z-50 flex justify-center pointer-events-none">
      <button
        onClick={() => navigate('/tracking')}
        className="pointer-events-auto bg-green-600 w-[90%] max-w-[400px] rounded-2xl py-2 px-3 flex flex-row items-center shadow-lg transition transform hover:scale-[1.02] active:scale-[0.98]"
        aria-label="Live Tracking"
      >
        <div className="w-10 h-10 rounded-full bg-white flex justify-center items-center relative flex-shrink-0">
          <Activity size={22} className="text-green-600" />
          <div className="absolute top-[-2px] right-[-2px] w-3 h-3 rounded-full bg-red-500 border-2 border-white animate-pulse" />
        </div>
        
        <div className="flex-1 ml-3 text-left overflow-hidden">
          <div className="text-white text-sm font-extrabold truncate tracking-tight">
            {patientsAhead === 0 && currentServing != null && userToken === currentServing
              ? "It's your turn now!"
              : 'Live OPD tracking'}
          </div>
          <div className="text-white/90 text-[11px] font-semibold mt-0.5 truncate">
            {currentServing != null
              ? `Now serving #${currentServing} · You are #${userToken}${patientsAhead > 0 ? ` (${patientsAhead} before you)` : ''}`
              : `Your token #${userToken} · updating queue`}
          </div>
        </div>
        
        <div className="flex flex-row items-center bg-white/20 px-2 py-1 rounded-lg ml-2 flex-shrink-0">
          <span className="text-white text-[10px] font-black mr-1">VIEW</span>
          <ChevronRight size={14} color="white" strokeWidth={3} />
        </div>
      </button>
    </div>
  );
};

export default LiveTrackingBar;
