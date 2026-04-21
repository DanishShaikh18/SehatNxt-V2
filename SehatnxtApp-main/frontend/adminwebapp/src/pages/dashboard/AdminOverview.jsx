import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Building2, UserCheck, Activity } from 'lucide-react';
import { toast } from 'sonner';
import { fetchAdminDashboardStats } from '@/services/platformAdminApi';
import { getAdminToken } from '@/services/api';

export default function AdminOverview() {
  const [stats, setStats] = useState({ pending: 0, verified: 0, clinics: 0 });
  const warnedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      const token = getAdminToken();
      if (!token) {
        if (!cancelled) setStats({ pending: 0, verified: 0, clinics: 0 });
        return;
      }
      try {
        const remote = await fetchAdminDashboardStats();
        if (!cancelled) {
          setStats((prev) => ({
            pending: remote.pending !== null ? remote.pending : prev.pending,
            verified: remote.verified !== null ? remote.verified : prev.verified,
            clinics: remote.clinics !== null ? remote.clinics : prev.clinics,
          }));
          warnedRef.current = false;
        }
      } catch (e) {
        if (!cancelled && !warnedRef.current) {
          warnedRef.current = true;
          const msg =
            e?.detail || e?.message || 'Cannot reach API. Use /login with admin token; check backend on :8000.';
          toast.error(String(msg));
        }
        /* Keep previous stats on transient errors — do not flash zeros after a successful load. */
      }
    };

    tick();
    /* Infrequent poll so numbers update without hammering the API; tab-visible also refreshes. */
    const id = setInterval(tick, 120_000);
    let visTimer;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(visTimer);
      visTimer = setTimeout(() => {
        if (!cancelled) tick();
      }, 400);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      clearInterval(id);
      clearTimeout(visTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const cards = [
    {
      label: 'Pending verifications',
      value: stats.pending,
      sub: 'Medical registry queue',
      icon: ClipboardList,
      href: '/admin/queue',
      accent: 'border-amber-200 bg-amber-50 text-amber-800',
    },
    {
      label: 'Verified professionals',
      value: stats.verified,
      sub: 'Platform approved',
      icon: UserCheck,
      href: '/admin/professionals',
      accent: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    },
    {
      label: 'Active clinics',
      value: stats.clinics,
      sub: 'On network directory',
      icon: Building2,
      href: '/admin/clinics',
      accent: 'border-blue-200 bg-blue-50 text-blue-800',
    },
  ];

  return (
    <div className="space-y-10">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-400 mb-2">Startup health</p>
        <h2 className="text-4xl md:text-5xl font-black italic tracking-tighter text-slate-950 leading-[0.95]">Platform overview</h2>
        <p className="text-slate-500 text-sm mt-3 max-w-xl">
          Monitor incoming credential reviews and growth of verified professionals and hospital stations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {cards.map((card) => {
          const CardIcon = card.icon;
          return (
          <Link
            key={card.label}
            to={card.href}
            className={`rounded-[56px] border shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] p-8 transition-all hover:scale-[1.01] ${card.accent}`}
          >
            <div className="flex items-start justify-between gap-4">
              <CardIcon size={28} className="opacity-90" />
              <Activity size={16} className="text-slate-400 animate-pulse" />
            </div>
            <p className="text-4xl font-black text-slate-950 mt-6 tabular-nums">{card.value}</p>
            <p className="text-sm font-bold mt-1">{card.label}</p>
            <p className="text-xs text-slate-500 mt-2">{card.sub}</p>
          </Link>
          );
        })}
      </div>

      <div className="rounded-[56px] border border-slate-200/80 bg-white shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] p-8 md:p-10">
        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em] mb-4">Workflow</h3>
        <ol className="space-y-3 text-sm text-slate-600">
          <li>
            <span className="text-blue-600 font-black">1.</span> Professionals register in the clinic app → appear in{' '}
            <Link to="/admin/queue" className="text-blue-600 hover:underline font-bold">
              Medical registry
            </Link>
            .
          </li>
          <li>
            <span className="text-blue-600 font-black">2.</span> Approve to set platform verification → user proceeds to
            choose hospital path in the clinic app (syncs within ~10s).
          </li>
          <li>
            <span className="text-blue-600 font-black">3.</span> Hospital owners approve staff separately (clinic app,
            Stage 4).
          </li>
        </ol>
      </div>
    </div>
  );
}
