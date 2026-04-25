import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { RefreshCw, Activity, Check, Loader2, Clock, MapPin } from 'lucide-react';
import Header from '../components/Header';
import { getQueueWebSocketUrl } from '../services/api';
import { getQueue } from '../services/booking';
import { loadQueueTrackingSession } from '../services/queueTrackingStorage';

// --- HELPERS ---
const statusLabel = (s) => {
  const labels = { waiting: 'Upcoming', arrived: 'Arrived', in_consultation: 'In Consultation', completed: 'Completed' };
  return labels[s] || 'Upcoming';
};

const recentStatusClasses = (status) => {
  switch (status) {
    case 'waiting':
      return 'bg-slate-100 text-slate-500';
    case 'arrived':
      return 'bg-orange-50 text-orange-600';
    case 'in_consultation':
      return 'bg-green-50 text-green-600';
    case 'completed':
      return 'bg-slate-900 text-white';
    default:
      return 'bg-slate-100 text-slate-500';
  }
};

const formatQueueDate = (raw) => {
  if (!raw) return '';
  const d = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
};

const deriveCurrentServing = (tokens) => {
  const active = tokens.find(t => t.status === 'in_consultation') || 
                 tokens.filter(t => t.status === 'arrived').sort((a,b) => a.token_number - b.token_number)[0];
  return active ? active.token_number : null;
};

const applyWsEvent = (prev, event, data) => {
  if (event === 'snapshot') return Array.isArray(data) ? data : [];
  if (event === 'token_booked' || event === 'status_changed') {
    const exists = prev.find(t => t.id === data.id);
    if (exists) return prev.map(t => t.id === data.id ? { ...t, ...data } : t);
    return [...prev, data].sort((a, b) => a.token_number - b.token_number);
  }
  return prev;
};

const LiveTrackingScreen = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};
  
  const [ctx, setCtx] = useState(null);
  const [loadingCtx, setLoadingCtx] = useState(true);
  const [tokens, setTokens] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);

  // 1. Resolve Context
  useEffect(() => {
    (async () => {
      if (state.doctorId && state.myTokenNumber) {
        setCtx({ ...state });
      } else {
        const stored = await loadQueueTrackingSession();
        setCtx(stored || null);
      }
      setLoadingCtx(false);
    })();
  }, [state]);

  // 2. Fetch Queue
  const fetchQueueStatus = useCallback(async () => {
    if (!ctx) return;
    setLoadingQueue(true);
    try {
      const list = await getQueue(ctx.doctorId, ctx.queueDate);
      setTokens(list);
    } catch (e) { console.error(e); }
    finally { setLoadingQueue(false); }
  }, [ctx]);

  useEffect(() => { if (ctx) fetchQueueStatus(); }, [ctx, fetchQueueStatus]);

  // 3. WebSocket
  useEffect(() => {
    if (!ctx) return;
    const connect = async () => {
      const url = await getQueueWebSocketUrl(ctx.doctorId, ctx.queueDate);
      const ws = new WebSocket(url);
      wsRef.current = ws;
      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.event) setTokens(prev => applyWsEvent(prev, msg.event, msg.data));
      };
      ws.onclose = () => setWsConnected(false);
    };
    connect();
    return () => wsRef.current?.close();
  }, [ctx]);

  // 4. Memos for Layout
  const currentServing = useMemo(() => deriveCurrentServing(tokens), [tokens]);
  const sorted = useMemo(() => [...tokens].sort((a, b) => a.token_number - b.token_number), [tokens]);
  const myTokenNumber = ctx?.myTokenNumber ?? 0;
  const myTokenRow = useMemo(
    () => sorted.find((t) => Number(t.token_number) === Number(myTokenNumber)) ?? null,
    [sorted, myTokenNumber],
  );
  const myAppointmentTime = myTokenRow?.appointment_time || myTokenRow?.slot_start_time || '—';
  const queueDateLabel = formatQueueDate(ctx?.queueDate);
  const statusHeadline = myTokenRow?.status
    ? statusLabel(myTokenRow.status)
    : 'Waiting for queue to start';
  const recentUpdates = useMemo(
    () => [...tokens].sort((a, b) => a.token_number - b.token_number).slice(0, 5),
    [tokens],
  );

  if (loadingCtx) return <div className="h-screen flex items-center justify-center"><Loader2 className="animate-spin text-blue-500" size={40} /></div>;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      
      <Header
        variant="compact"
        title="Track Your Appointment"
        subtitle={ctx?.doctorName || ctx?.clinicName || 'Live queue status'}
        showBack
      />

      {/* 🔹 MAIN CONTENT - Full Width Grid */}
      <main className="max-w-7xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: DASHBOARD CARD (md: 5/12) */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
            <button onClick={fetchQueueStatus} className="flex items-center gap-2 mb-2 group">
              <RefreshCw size={16} className={`text-blue-500 ${loadingQueue ? 'animate-spin' : ''}`} />
              <span className="text-blue-600 font-black text-sm tracking-tight">Refresh queue</span>
            </button>

            {/* Dashboard Card (Matches image_7f23c5.png) */}
            <div className="bg-[#4F8CFF] rounded-[2.5rem] shadow-2xl shadow-blue-500/20 overflow-hidden relative border-[6px] border-white/5">
              <div className="p-8 md:p-10 flex flex-col text-white">
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <span className="text-base font-bold text-white/90 truncate">{ctx?.clinicName || 'Clinic'}</span>
                    <span className="text-sm font-semibold text-white/70 mt-1 truncate">{ctx?.doctorName}</span>
                  </div>
                  <h2 className="text-7xl md:text-8xl font-black leading-none tracking-tighter drop-shadow-md">#{myTokenNumber}</h2>
                </div>
                
                <div className="mt-10 flex flex-col gap-1">
                  <div className="flex items-center gap-3">
                    <Clock size={20} className="text-white/80" strokeWidth={3} />
                    <span className="text-2xl font-black tracking-tight">{myAppointmentTime}</span>
                  </div>
                  <p className="text-sm font-bold text-white/70 tracking-wide uppercase opacity-80">{queueDateLabel || 'Queue date'}</p>
                </div>

                <div className="bg-white/15 px-6 py-4 rounded-2xl mt-8 border border-white/10 backdrop-blur-md">
                  <span className="text-base font-black text-white tracking-tight leading-tight block uppercase">
                    {statusHeadline}
                  </span>
                </div>
              </div>

              {/* Green Serving Bar */}
              <div className="bg-[#00D061] px-8 py-5 flex justify-between items-center">
                 <span className="text-base md:text-lg font-black text-white uppercase tracking-tight">
                   Currently serving: <span className="ml-1 opacity-90">{currentServing != null ? `#${currentServing}` : '—'}</span>
                 </span>
                 <Activity size={22} className="text-white animate-pulse" />
              </div>
            </div>

            {/* On-Time Badge */}
            <div className="bg-white border border-slate-100 p-3 pl-5 rounded-[2rem] flex items-center gap-4 shadow-sm">
               <div className="bg-green-100 text-green-700 px-4 py-2 rounded-full flex items-center gap-2 shrink-0">
                  <Check size={16} strokeWidth={4} />
                  <span className="text-[10px] font-black uppercase tracking-wider text-[10px]">On Time</span>
               </div>
               <p className="text-[12px] text-slate-500 font-bold leading-tight">Your visit is within the expected window</p>
            </div>
          </div>

          {/* RIGHT: QUEUE & RECENT GRID (md: 7/12) */}
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Queue Timeline Section */}
            <div className="space-y-6">
              <h3 className="text-xl font-black text-slate-800 px-1 tracking-tight">Queue status</h3>
              <div className="space-y-0">
                {sorted.map((item, index) => {
                  const isUser = item.token_number === myTokenNumber;
                  return (
                    <div key={item.id} className="flex gap-4 min-h-[85px]">
                      <div className="flex flex-col items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 z-10 transition-all
                          ${isUser ? 'bg-blue-500 border-blue-500 text-white shadow-lg' : 'bg-white border-slate-200 text-slate-400'}`}>
                          <span className="text-[10px] font-black">{item.token_number}</span>
                        </div>
                        {index !== sorted.length - 1 && <div className="w-0.5 flex-1 bg-slate-200 -my-1" />}
                      </div>
                      <div className={`flex-1 p-4 rounded-[1.75rem] border transition-all mb-4
                        ${isUser ? 'bg-blue-50/50 border-blue-500 shadow-sm border-2' : 'bg-white border-slate-100 shadow-sm'}`}>
                        <h4 className="text-sm font-black text-slate-900 leading-tight">Token #{item.token_number} {isUser && ' · You'}</h4>
                        <p className="text-[10px] font-black text-slate-400 mt-1 uppercase tracking-widest">{statusLabel(item.status)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity Section (Dark Header) */}
            <div className="space-y-6">
              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden md:sticky md:top-28">
                 <div className="bg-[#1B2537] py-4 text-center">
                    <span className="text-white text-[11px] font-black uppercase tracking-[0.3em]">Recent Activity</span>
                 </div>
                 <div className="p-6 space-y-6">
                   {recentUpdates.map(u => (
                     <div key={u.id} className="flex items-center justify-between group">
                       <span className="text-sm font-black text-slate-800 tracking-tight">#{u.token_number}</span>
                      <span className={`text-[9px] font-black uppercase tracking-tight px-3 py-1.5 rounded-lg ${recentStatusClasses(u.status)}`}>
                         {statusLabel(u.status)}
                       </span>
                     </div>
                   ))}
                   {recentUpdates.length === 0 && <p className="text-[10px] text-slate-400 font-bold text-center italic">Waiting for activity...</p>}
                 </div>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default LiveTrackingScreen;