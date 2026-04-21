import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, CheckCircle2, RefreshCw, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchPendingDoctors, approveDoctor } from '@/services/platformAdminApi';
import { getAdminToken } from '@/services/api';
import { getApiErrorDetail } from '@/lib/apiError';
import {
  readPendingRegistryCache,
  writePendingRegistryCache,
  clearPendingRegistryCache,
} from '@/lib/adminRegistryCache';

function avatarInitials(name) {
  const parts = (name || '—').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Only the latest refresh may commit (StrictMode-safe). */
let pendingDoctorsFetchEpoch = 0;

function isAbortError(err) {
  return (
    err?.name === 'CanceledError' ||
    err?.code === 'ERR_CANCELED' ||
    (typeof err?.message === 'string' && /canceled|aborted/i.test(err.message))
  );
}

function isTimeoutLikeError(err) {
  return (
    err?.code === 'ECONNABORTED' ||
    (typeof err?.message === 'string' && /timeout/i.test(err.message))
  );
}

function normalizeApiRow(d) {
  return {
    id: d.user_id || d.id,
    user_id: d.user_id || d.id,
    name: d.name,
    email: d.email,
    role: d.doctor_profile ? 'doctor' : d.role || 'doctor',
    source: 'api',
  };
}

/** Debounce rapid events (storage, auth broadcast, visibility) so we do not stack overlapping fetches. */
const EVENT_DEBOUNCE_MS = 550;

export default function ApprovalQueue() {
  const navigate = useNavigate();
  const [rows, setRows] = useState(() => readPendingRegistryCache() ?? []);
  const [mode, setMode] = useState('api');
  /** First fetch attempt finished (success or failure) — drives skeleton vs empty message only. */
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  /** True while any in-flight request; UI uses this only when rows already exist (no blanking). */
  const [isRefreshing, setIsRefreshing] = useState(false);
  const warnedBackgroundRef = useRef(false);
  const inflightRef = useRef(0);

  const refresh = useCallback(async (opts) => {
    const signal = opts?.signal;
    const background = opts?.background === true;
    const token = getAdminToken();
    if (!token) {
      pendingDoctorsFetchEpoch += 1;
      clearPendingRegistryCache();
      setRows([]);
      setMode('unauthenticated');
      setInitialLoadDone(true);
      inflightRef.current = 0;
      setIsRefreshing(false);
      return;
    }

    const epoch = ++pendingDoctorsFetchEpoch;
    inflightRef.current += 1;
    setIsRefreshing(true);

    try {
      const { items, trustEmpty } = await fetchPendingDoctors({ signal });
      if (epoch !== pendingDoctorsFetchEpoch) return;

      setRows((prev) => {
        const next = items.map(normalizeApiRow);
        if (next.length === 0 && prev.length > 0 && !trustEmpty) return prev;
        if (trustEmpty) writePendingRegistryCache(next);
        return next;
      });
      setMode('api');
      warnedBackgroundRef.current = false;
    } catch (err) {
      if (isAbortError(err)) return;
      if (epoch !== pendingDoctorsFetchEpoch) return;

      const base = getApiErrorDetail(err, 'Could not load pending doctors. Check API URL and admin login.');
      const hint =
        err?.code === 'INSUFFICIENT_PERMISSIONS'
          ? ' Use the platform admin login (seed: admin@sehatnxt.com), not a doctor or clinic token.'
          : '';
      setMode('api');
      setRows((prev) => {
        if (prev.length > 0) {
          if (!background && !warnedBackgroundRef.current) {
            warnedBackgroundRef.current = true;
            const msg = isTimeoutLikeError(err)
              ? 'Request timed out. Showing last loaded list — try again or check backend/DB latency.'
              : getApiErrorDetail(err, 'Could not refresh pending list. Showing last loaded data.');
            toast.error(msg);
          }
          return prev;
        }
        toast.error(
          isTimeoutLikeError(err)
            ? 'Request timed out (slow DB or network). Check backend :8000 and retry.'
            : base + hint
        );
        return [];
      });
    } finally {
      inflightRef.current = Math.max(0, inflightRef.current - 1);
      setIsRefreshing(inflightRef.current > 0);
      setInitialLoadDone(true);
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    refresh({ signal: ac.signal });
    return () => {
      pendingDoctorsFetchEpoch += 1;
      ac.abort();
    };
  }, [refresh]);

  useEffect(() => {
    let debounceTimer;

    const scheduleBackground = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        refresh({ background: true });
      }, EVENT_DEBOUNCE_MS);
    };

    const onStorage = () => scheduleBackground();
    const onAdminAuth = () => scheduleBackground();

    let visTimer;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(visTimer);
      visTimer = setTimeout(() => refresh({ background: true }), EVENT_DEBOUNCE_MS);
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('sehatnxt-admin-auth', onAdminAuth);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(debounceTimer);
      clearTimeout(visTimer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('sehatnxt-admin-auth', onAdminAuth);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  const onVerify = async (userId) => {
    if (!getAdminToken() || !userId) {
      toast.message('Log in as platform admin to verify via API.');
      return;
    }
    try {
      await approveDoctor(userId);
      toast.success('Doctor approved');
      await refresh({ background: true });
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Approve failed'));
    }
  };

  const showInitialSkeleton =
    rows.length === 0 && !initialLoadDone && mode === 'api' && getAdminToken();
  const showEmpty = rows.length === 0 && initialLoadDone;
  const showUpdatingHint = rows.length > 0 && isRefreshing;

  return (
    <div className="admin-registry-page admin-registry-stack">
      <header>
        <p className="admin-registry-kicker">Stage 2 · Gatekeeper</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="admin-registry-title">Medical Registry</h1>
          {showUpdatingHint && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500"
              aria-live="polite"
            >
              <Loader2 size={12} className="animate-spin" />
              Updating
            </span>
          )}
        </div>
        <p className="admin-registry-lede">
          Doctors awaiting platform credential review. Data stays on screen while the list refreshes in the background.
          Use Sync after new registrations.
        </p>
        {getAdminToken() && (
          <div className="mt-4">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50"
              onClick={() => refresh({ background: true })}
              disabled={isRefreshing}
            >
              <RefreshCw size={16} strokeWidth={2.5} className={isRefreshing ? 'animate-spin' : ''} />
              Sync list
            </button>
          </div>
        )}
      </header>

      <div className="admin-registry-panel">
        <div className="admin-registry-table-wrap">
          <table className="admin-registry-table">
            <thead className="admin-registry-thead">
              <tr>
                <th className="admin-registry-th">Professional</th>
                <th className="admin-registry-th">Full name</th>
                <th className="admin-registry-th">Role</th>
                <th className="admin-registry-th">Review status</th>
                <th className="admin-registry-th admin-registry-th--right">Action</th>
              </tr>
            </thead>
            <tbody className="admin-registry-tbody">
              {showInitialSkeleton ? (
                <tr>
                  <td colSpan={5} className="admin-registry-empty">
                    <span className="inline-flex items-center gap-2 text-slate-500">
                      <Loader2 size={18} className="animate-spin text-slate-400" />
                      Loading registry…
                    </span>
                  </td>
                </tr>
              ) : showEmpty ? (
                <tr>
                  <td colSpan={5} className="admin-registry-empty">
                    {mode === 'unauthenticated'
                      ? 'Log in as platform admin to load pending doctors from the API.'
                      : 'No pending registrations.'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const email = encodeURIComponent((row.email || '').trim());
                  const uid = row.user_id || row.id;
                  return (
                    <tr key={row.id || row.email}>
                      <td className="admin-registry-td">
                        <div className="admin-avatar">{avatarInitials(row.name)}</div>
                      </td>
                      <td className="admin-registry-td admin-name-cell">
                        <strong>{row.name || '—'}</strong>
                        <small>{row.email}</small>
                      </td>
                      <td className="admin-registry-td">
                        <span className="admin-role-pill">{row.role || '—'}</span>
                      </td>
                      <td className="admin-registry-td">
                        <span className="admin-status-pulse">
                          <span className="admin-status-dot" aria-hidden />
                          Pending review
                        </span>
                      </td>
                      <td className="admin-registry-td admin-registry-td--right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {mode === 'api' && uid && getAdminToken() && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              onClick={() => onVerify(uid)}
                            >
                              <CheckCircle2 size={14} />
                              Verify
                            </button>
                          )}
                          <button
                            type="button"
                            className="admin-btn-audit"
                            onClick={() => navigate(`/admin/audit/${email}`)}
                          >
                            <ClipboardList size={16} strokeWidth={2.5} />
                            Audit profile
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
