"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Users,
  UserCheck,
  Clock,
  Stethoscope,
  ChevronRight,
  UserCircle2,
  Loader2,
} from 'lucide-react';
import { getAccessToken } from '@/services/api';
import { fetchProfileAndResolveClinic, resolveClinicId } from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import { getApiErrorDetail, isBenignDashboardDataError, isConnectionFailure } from '@/lib/apiError';
import { fetchClinicMembers, fetchClinicStats, setClinicMemberActive } from '@/services/clinicApi';
import { todayIsoLocal } from '@/lib/queueMetrics';
import {
  readMainOwnerDashboardNavCache,
  writeMainOwnerDashboardNavCache,
  invalidateMainOwnerDashboardNavCache,
} from '@/lib/dashboardNavCache';
import StaffRequestsPanel from './StaffRequestsPanel';

function MetricCard({ label, value, icon, iconBg, valueClassName = 'text-3xl font-bold tracking-tight text-slate-900' }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-slate-300">
      <div className="min-w-0 space-y-1 pr-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className={valueClassName}>{value}</p>
      </div>
      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>{icon}</div>
    </div>
  );
}

function ActivityPanel({ title, icon, iconWrap, children, footerHref, footerLabel, footerColor, sectionId }) {
  const footer = footerHref.startsWith('#') ? (
    <a
      href={footerHref}
      className={`inline-flex items-center gap-1 text-sm font-semibold transition-all active:scale-[0.99] ${footerColor}`}
    >
      {footerLabel}
      <ChevronRight className="h-4 w-4" />
    </a>
  ) : (
    <Link
      to={footerHref}
      className={`inline-flex items-center gap-1 text-sm font-semibold transition-all active:scale-[0.99] ${footerColor}`}
    >
      {footerLabel}
      <ChevronRight className="h-4 w-4" />
    </Link>
  );

  return (
    <div
      id={sectionId}
      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconWrap}`}>{icon}</div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
      </div>
      <div className="flex-1 space-y-8 px-6 py-6">{children}</div>
      <div className="border-t border-slate-100 px-6 py-3">{footer}</div>
    </div>
  );
}

function SectionLabel({ children }) {
  return <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{children}</p>;
}

function PersonRow({ name, subtitle, status, onApprove, approving }) {
  const approved = status === 'Approved';
  const pending = status === 'Pending';
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
          {name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .replace(/\./g, '')
            .slice(0, 2)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
          {subtitle && <p className="truncate text-xs font-medium text-slate-500">{subtitle}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {pending && typeof onApprove === 'function' && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onApprove();
            }}
            disabled={!!approving}
            className="inline-flex items-center gap-1 rounded-lg bg-[#2563eb] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            {approving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
            Approve
          </button>
        )}
        <span
          className={`inline-flex items-center gap-0.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.99] ${
            approved ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {status}
          <ChevronRight className="h-3.5 w-3.5 opacity-70" />
        </span>
      </div>
    </div>
  );
}

function MemberList({ pending, approved, emptyHint, onApproveMember, approvingId }) {
  if (!pending.length && !approved.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center text-sm text-slate-500">{emptyHint}</p>;
  }
  return (
    <>
      <div className="space-y-4">
        <SectionLabel>Pending</SectionLabel>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          {pending.length ? (
            pending.map((m) => (
              <PersonRow
                key={m.id}
                name={m.name || '—'}
                subtitle={m.subtitle}
                status="Pending"
                onApprove={onApproveMember ? () => onApproveMember(m.id) : undefined}
                approving={approvingId === m.id}
              />
            ))
          ) : (
            <p className="py-3 text-center text-xs text-slate-400">None</p>
          )}
        </div>
      </div>
      <div className="space-y-4">
        <SectionLabel>Approved</SectionLabel>
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          {approved.length ? (
            approved.map((m) => (
              <PersonRow
                key={m.id}
                name={m.name || '—'}
                subtitle={m.subtitle}
                status="Approved"
              />
            ))
          ) : (
            <p className="py-3 text-center text-xs text-slate-400">None</p>
          )}
        </div>
      </div>
    </>
  );
}

const DASHBOARD_TOAST_ID = 'main-owner-dashboard-fetch';
const STATS_POLL_MS = 45_000;

export default function MainOwnerDashboard() {
  const boot = useMemo(() => readMainOwnerDashboardNavCache(), []);
  const [tab, setTab] = useState('overview');
  const [clinicId, setClinicId] = useState(boot?.clinicId ?? null);
  const [doctors, setDoctors] = useState(boot?.doctors ?? []);
  const [receptionists, setReceptionists] = useState(boot?.receptionists ?? []);
  const [queueStats, setQueueStats] = useState(
    boot?.queueStats ?? { totalPatients: 0, completed: 0, avgMin: null },
  );
  const [loadError, setLoadError] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  /** Full-page skeleton only when there is no fresh dashboard nav cache (memory or sessionStorage). */
  const [initialLoading, setInitialLoading] = useState(!boot);
  /** Background refresh (30s poll / session) — subtle header indicator, never clear the grid. */
  const [refreshing, setRefreshing] = useState(false);

  const hasSuccessfulFetchRef = useRef(!!boot);
  /** When set, skip repeated `fetchProfileAndResolveClinic` on poll/refresh (invalidate on session). */
  const cachedClinicIdRef = useRef(boot?.clinicId ?? null);

  const refresh = useCallback(async () => {
    if (!getAccessToken()) {
      invalidateMainOwnerDashboardNavCache();
      cachedClinicIdRef.current = null;
      setInitialLoading(false);
      setRefreshing(false);
      return;
    }

    const isBackground = hasSuccessfulFetchRef.current;
    if (isBackground) setRefreshing(true);
    else setInitialLoading(true);

    setLoadError(null);
    try {
      let cid = cachedClinicIdRef.current;
      if (cid == null) {
        const { profile: p, clinicId: cidFromApi } = await fetchProfileAndResolveClinic();
        cid = cidFromApi ?? resolveClinicId(p);
        applyProfileToSession(p);
        if (cid != null) {
          cachedClinicIdRef.current = cid;
        }
      }
      setClinicId(cid);
      if (cid == null) {
        setDoctors([]);
        setReceptionists([]);
        setQueueStats({ totalPatients: 0, completed: 0, avgMin: null });
        hasSuccessfulFetchRef.current = true;
        writeMainOwnerDashboardNavCache({
          clinicId: null,
          doctors: [],
          receptionists: [],
          queueStats: { totalPatients: 0, completed: 0, avgMin: null },
        });
        return;
      }

      const day = todayIsoLocal();
      const [members, clinicStats] = await Promise.all([
        fetchClinicMembers(cid),
        fetchClinicStats(cid, day).catch(() => ({})),
      ]);
      const docList = Array.isArray(members?.doctors) ? members.doctors : [];
      const recList = Array.isArray(members?.receptionists) ? members.receptionists : [];
      setDoctors(docList);
      setReceptionists(recList);

      const queueTotal =
        typeof clinicStats.total === 'number' && !Number.isNaN(clinicStats.total)
          ? clinicStats.total
          : 0;
      const apptToday =
        typeof clinicStats.appointments_today === 'number' && !Number.isNaN(clinicStats.appointments_today)
          ? clinicStats.appointments_today
          : queueTotal;
      const completedConsult =
        typeof clinicStats.completed === 'number' && !Number.isNaN(clinicStats.completed)
          ? clinicStats.completed
          : 0;
      const nextStats = {
        totalPatients: apptToday,
        completed: completedConsult,
        avgMin: null,
      };
      setQueueStats(nextStats);
      writeMainOwnerDashboardNavCache({
        clinicId: cid,
        doctors: docList,
        receptionists: recList,
        queueStats: nextStats,
      });
      hasSuccessfulFetchRef.current = true;
    } catch (e) {
      if (isBenignDashboardDataError(e)) {
        setLoadError(null);
      } else if (isConnectionFailure(e)) {
        toast.error(getApiErrorDetail(e, 'Could not refresh dashboard. Showing last loaded data.'), {
          id: DASHBOARD_TOAST_ID,
        });
        if (!hasSuccessfulFetchRef.current) {
          setLoadError('Could not reach the server. Check that the API is running on port 8000.');
        } else {
          setLoadError('Could not refresh — showing last loaded data. Will retry on the next poll.');
        }
      } else {
        setLoadError(e?.detail || e?.message || 'Could not load dashboard.');
        toast.error(getApiErrorDetail(e, 'Could not load dashboard.'), { id: DASHBOARD_TOAST_ID });
      }
      // Stale-while-revalidate: never clear doctors / receptionists / queueStats on failure.
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onSession = () => {
      invalidateMainOwnerDashboardNavCache();
      cachedClinicIdRef.current = null;
      if (getAccessToken()) void refresh();
    };
    window.addEventListener('sehatnxt-session', onSession);
    return () => window.removeEventListener('sehatnxt-session', onSession);
  }, [refresh]);

  useEffect(() => {
    const id = setInterval(() => {
      refresh();
    }, STATS_POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const approveMember = useCallback(
    async (userId) => {
      if (clinicId == null || !userId) return;
      setApprovingId(userId);
      try {
        await setClinicMemberActive(clinicId, userId, true);
        toast.success('Staff activated — they can use the clinic dashboard now.');
        await refresh();
      } catch (e) {
        toast.error(getApiErrorDetail(e, 'Could not activate this member.'));
      } finally {
        setApprovingId(null);
      }
    },
    [clinicId, refresh]
  );

  const doctorPending = useMemo(
    () =>
      doctors
        .filter((d) => !d.active && !d.is_owner)
        .map((d) => ({
          id: d.id,
          name: d.name,
          subtitle: [d.role, d.is_owner ? 'Owner' : null].filter(Boolean).join(' · ') || undefined,
        })),
    [doctors]
  );
  const doctorApproved = useMemo(
    () =>
      doctors
        .filter((d) => d.active || d.is_owner)
        .map((d) => ({
          id: d.id,
          name: d.name,
          subtitle: [d.role, d.is_owner ? 'Owner' : null].filter(Boolean).join(' · ') || undefined,
        })),
    [doctors]
  );

  const recPending = useMemo(
    () =>
      receptionists
        .filter((r) => !r.active)
        .map((r) => ({
          id: r.id,
          name: r.name,
          subtitle: r.role || 'Receptionist',
        })),
    [receptionists]
  );
  const recApproved = useMemo(
    () =>
      receptionists
        .filter((r) => r.active)
        .map((r) => ({
          id: r.id,
          name: r.name,
          subtitle: r.role || 'Receptionist',
        })),
    [receptionists]
  );

  const avgLabel = queueStats.avgMin != null ? `${queueStats.avgMin} min` : '—';

  if (initialLoading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 pb-4 font-jakarta">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" aria-hidden />
        <p className="text-sm font-medium text-slate-500">Loading dashboard…</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Main doctor</h1>
              {refreshing ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  Updating
                </span>
              ) : null}
            </div>
            <p className="text-base font-medium text-slate-500">
              {tab === 'overview'
                ? "Today's clinic activity and team snapshot."
                : 'Approve join requests to activate staff dashboards.'}
            </p>
          </div>
          <div className="flex gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                tab === 'overview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                tab === 'staff' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Staff requests
            </button>
          </div>
        </div>
        {loadError && <p className="text-sm text-red-600">{loadError}</p>}
        {clinicId == null && !loadError && (
          <p className="text-sm text-amber-700">No clinic linked to this account yet.</p>
        )}
      </header>

      {tab === 'staff' && (
        <section className="space-y-4">
          <StaffRequestsPanel clinicId={clinicId} />
        </section>
      )}

      {tab === 'overview' && (
        <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Today's Patients"
          value={String(queueStats.totalPatients)}
          icon={<Users className="h-7 w-7 text-blue-600" strokeWidth={2} />}
          iconBg="bg-blue-50"
        />
        <MetricCard
          label="Total Patients Consulted"
          value={String(queueStats.completed)}
          icon={<UserCheck className="h-7 w-7 text-emerald-600" strokeWidth={2} />}
          iconBg="bg-emerald-50"
        />
        <MetricCard
          label="Avg. Consultation Time"
          value={avgLabel}
          icon={<Clock className="h-7 w-7 text-orange-600" strokeWidth={2} />}
          iconBg="bg-orange-50"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ActivityPanel
          title="Doctors"
          icon={<Stethoscope className="h-5 w-5 text-blue-600" />}
          iconWrap="bg-blue-50"
          footerHref="/dashboard/queue"
          footerLabel="Open queue"
          footerColor="text-[#2563eb] hover:text-blue-700"
          sectionId="doctors"
        >
          <MemberList
            pending={doctorPending}
            approved={doctorApproved}
            emptyHint="No doctors linked to this clinic yet."
            onApproveMember={approveMember}
            approvingId={approvingId}
          />
        </ActivityPanel>

        <ActivityPanel
          title="Receptionists"
          icon={<UserCircle2 className="h-5 w-5 text-violet-600" />}
          iconWrap="bg-violet-50"
          footerHref="/dashboard/queue"
          footerLabel="Manage queue"
          footerColor="text-[#2563eb] hover:text-blue-700"
          sectionId="receptionists"
        >
          <MemberList
            pending={recPending}
            approved={recApproved}
            emptyHint="No receptionists linked to this clinic yet."
            onApproveMember={approveMember}
            approvingId={approvingId}
          />
        </ActivityPanel>
      </div>
      <p className="text-center text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
        Stats refresh every {STATS_POLL_MS / 1000}s · queue data for {todayIsoLocal()}
      </p>
        </>
      )}
    </div>
  );
}
