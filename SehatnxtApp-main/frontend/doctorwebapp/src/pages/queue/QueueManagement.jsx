import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Activity,
  CheckCircle2,
  UserPlus,
  RefreshCw,
  ChevronDown,
  Calendar,
  Bell,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import { resolveClinicId, readPersistedClinicIdFromStorage } from '@/services/userProfile';
import { useClinicData } from '@/context/GlobalDataContext';
import {
  getApiErrorDetail,
  isBenignQueueCompleteDuplicateError,
  isConnectionFailure,
} from '@/lib/apiError';
import { isUuidString } from '@/lib/dateLocal';
import { useUserRole } from '@/context/UserRoleContext';
import DoctorDashboard from '@/pages/dashboard/DoctorDashboard';
import { slotHasServerBreakFlag } from '@/lib/slotScheduledBreaks';
import {
  fetchClinicQueueLive,
  fetchClinicQueueCompleted,
  fetchClinicQueueSnapshot,
  fetchCompletedQueueByDoctorQueues,
  fetchBookableDoctors,
  fetchAvailableSlots,
  patchTokenStatus,
  fetchQueueStats,
  reorderQueueToken,
  deleteToken,
} from '@/services/clinicApi';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useQueueStream } from '@/hooks/useQueueStream';
import { followupsToCompletedRows } from '@/lib/dashboardRpcMap';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import EndConsultationSplit from '@/components/queue/EndConsultationSplit';
import { todayIsoLocal } from '@/lib/queueMetrics';
import {
  useQueueManagementCache,
  queueManagementCacheKey,
} from '@/context/QueueManagementCacheContext';
import { mergePageNavCache, readPageNavCache, writePageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import {
  mergeLiveRowsWithPending,
  mergeCompletedWithPending,
  mergeReorderTokenRow,
} from '@/lib/queueTokenMerge';

function isAbortError(err) {
  const c = err?.code;
  const n = err?.name;
  return c === 'ERR_CANCELED' || n === 'CanceledError' || n === 'AbortError';
}

function formatQueueDateLong(iso) {
  const parts = String(iso || '').split('-');
  if (parts.length !== 3) return '';
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatTime12(raw) {
  if (!raw) return '—';
  const iso = String(raw).includes('T') ? String(raw) : `1970-01-01T${String(raw)}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(raw).slice(0, 5);
  return dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

function isUuid(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

/** API / DB may return boolean or legacy string; treat only clear truthy as follow-up. */
function rowIsFollowUp(row) {
  const v = row?.is_follow_up;
  return v === true || v === 'true' || v === 't' || v === 1 || v === '1';
}

export default function QueueManagement() {
  const { isDoctor, isOwner, isReceptionist } = useUserRole();
  const { currentUser: me, clinicId: ctxClinicId, members: clinicMembers } = useClinicData();
  const cache = useQueueManagementCache();
  const abortRef = useRef(null);
  const pendingActionsRef = useRef(new Set());
  const pendingUnlockTimersRef = useRef(new Map());
  const mutationRefreshTimerRef = useRef(null);
  const processingIdsRef = useRef(new Set());
  const completedFallbackFetchedRef = useRef(false);
  const slotCacheRef = useRef({});
  const [filterDoctorId, setFilterDoctorId] = useState('all');
  const [bookableDoctors, setBookableDoctors] = useState([]);
  const [queueStats, setQueueStats] = useState(null);
  /** Full-screen skeleton only when we have no stats yet for the current view (first paint). */
  const [statsLoading, setStatsLoading] = useState(true);
  const [liveRows, setLiveRows] = useState([]);
  const [slotBoard, setSlotBoard] = useState([]);
  const [slotBoardLoading, setSlotBoardLoading] = useState(false);
  const [bgRefreshing, setBgRefreshing] = useState(false);
  const [loadingTokenIds, setLoadingTokenIds] = useState(() => new Set());
  const [queueDate, setQueueDate] = useState(() => todayIsoLocal());
  const [completedRows, setCompletedRows] = useState([]);
  const [showFollowUpOnly, setShowFollowUpOnly] = useState(false);

  /** Stable string id so in-memory + session caches match before/after `/auth/me`. */
  const clinicId = useMemo(() => {
    const fromCtx = ctxClinicId;
    const fromProfile = me != null ? resolveClinicId(me) : null;
    const fromSession = readPersistedClinicIdFromStorage();
    const raw = fromCtx ?? fromProfile ?? fromSession;
    return raw != null && raw !== '' ? String(raw) : null;
  }, [me, ctxClinicId]);

  const doctorListNavKey = clinicId ? pageNavKeys.queueClinicDoctorLists(clinicId) : null;

  const canReadClinicRoster = isOwner || isReceptionist;

  const apiMembers = canReadClinicRoster ? clinicMembers : null;

  useEffect(() => {
    if (!doctorListNavKey || !apiMembers?.doctors?.length) return;
    mergePageNavCache(doctorListNavKey, { apiMembers });
  }, [doctorListNavKey, apiMembers]);

  const loadBookable = useCallback(async () => {
    if (!clinicId || !getAccessToken() || canReadClinicRoster) return;
    const cached = readPageNavCache(doctorListNavKey);
    if (Array.isArray(cached?.bookableDoctors) && cached.bookableDoctors.length) {
      setBookableDoctors(cached.bookableDoctors);
    }
    try {
      const list = await fetchBookableDoctors(clinicId);
      const next = Array.isArray(list) ? list : [];
      setBookableDoctors(next);
      mergePageNavCache(doctorListNavKey, { bookableDoctors: next });
    } catch {
      if (!cached?.bookableDoctors?.length) {
        setBookableDoctors([]);
      }
    }
  }, [clinicId, isOwner, doctorListNavKey]);

  const doctorOptions = useMemo(() => {
    if (isOwner && apiMembers?.doctors?.length) {
      return apiMembers.doctors.map((d) => ({
        id: d.id,
        name: d.name,
        spec: d.role || d.specialization || 'Doctor',
      }));
    }
    if (bookableDoctors.length) {
      return bookableDoctors.map((d) => ({
        id: d.id,
        name: d.full_name || d.name,
        spec: d.specialization || 'Doctor',
      }));
    }
    return [];
  }, [apiMembers, bookableDoctors, isOwner]);

  const rpcDoctorFilterId = useMemo(
    () => (isUuid(filterDoctorId) ? filterDoctorId : null),
    [filterDoctorId],
  );
  const { refetch: refetchDashRpc } = useDashboardData(rpcDoctorFilterId, queueDate);

  const sseAllDoctors = filterDoctorId === 'all';
  const queueStream = useQueueStream(sseAllDoctors ? clinicId : null, {
    queueDate,
    followUpOnly: showFollowUpOnly,
  });

  /** Refs avoid stale closures; updated every render. */
  const queueStreamConnectedRef = useRef(false);
  queueStreamConnectedRef.current = Boolean(queueStream.isConnected);
  const filterDoctorAllRef = useRef(false);
  filterDoctorAllRef.current = filterDoctorId === 'all';

  const clearPendingUnlock = useCallback((tokenId) => {
    const id = String(tokenId);
    const t = pendingUnlockTimersRef.current.get(id);
    if (t != null) {
      clearTimeout(t);
      pendingUnlockTimersRef.current.delete(id);
    }
  }, []);

  const schedulePendingUnlock = useCallback(
    (tokenId) => {
      const id = String(tokenId);
      clearPendingUnlock(id);
      const t = setTimeout(() => {
        pendingUnlockTimersRef.current.delete(id);
        pendingActionsRef.current.delete(id);
      }, 6000);
      pendingUnlockTimersRef.current.set(id, t);
    },
    [clearPendingUnlock],
  );

  const addLoadingId = useCallback((id) => {
    setLoadingTokenIds((p) => new Set([...p, String(id)]));
  }, []);

  const removeLoadingId = useCallback((id) => {
    setLoadingTokenIds((p) => {
      const n = new Set(p);
      n.delete(String(id));
      return n;
    });
  }, []);

  const isTokenLoading = useCallback((id) => loadingTokenIds.has(String(id)), [loadingTokenIds]);

  const refreshQueueData = useCallback(
    async (mode = 'foreground', opts = {}) => {
      const force = opts.force === true;
      if (!getAccessToken() || !clinicId) return;
      const key = queueManagementCacheKey(clinicId, queueDate, filterDoctorId);
      const background = mode === 'background';

      /** Aggregate + SSE: snapshot duplicates stream + creates canceled XHR noise. */
      if (!force && filterDoctorId === 'all' && queueStreamConnectedRef.current) {
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const ac = new AbortController();
      abortRef.current = ac;
      const { signal } = ac;

      if (background) {
        setBgRefreshing(true);
      } else {
        const snap = cache.get(key);
        if (!snap) {
          setStatsLoading(true);
        }
      }

      try {
        if (isUuid(filterDoctorId)) {
          if (isSupabaseConfigured) {
            const dash = await refetchDashRpc();
            if (signal.aborted) return;
            if (!dash?.stats) {
              if (!signal.aborted) {
                toast.error('Dashboard data unavailable. Check Supabase RPC and keys.');
              }
              setQueueStats(null);
              setLiveRows([]);
              setCompletedRows([]);
              return;
            }
            const statsData = {
              total: dash.stats.total,
              active: dash.stats.active,
              completed: dash.stats.completed,
              waiting: dash.stats.waiting,
              pending_follow_ups: dash.stats.pending_followups,
            };
            const list = Array.isArray(dash.live_queue) ? dash.live_queue : [];
            const dn = doctorOptions.find((d) => String(d.id) === String(filterDoctorId))?.name;
            let doneList = followupsToCompletedRows(dash.followups, filterDoctorId, dn);
            if (showFollowUpOnly) {
              doneList = doneList.filter((r) => rowIsFollowUp(r));
            }
            setQueueStats(statsData);
            setLiveRows((prev) => mergeLiveRowsWithPending(prev, list, pendingActionsRef.current));
            setCompletedRows((prev) => mergeCompletedWithPending(prev, doneList, pendingActionsRef.current));
            cache.set(key, statsData, list);
            writePageNavCache(pageNavKeys.queueManagement(String(clinicId), queueDate, filterDoctorId), {
              stats: statsData,
              rows: list,
            });
          } else {
            const statsPromise = fetchQueueStats({ doctorId: filterDoctorId, queueDate, signal });
            const rowsPromise = fetchClinicQueueLive(clinicId, {
              queueDate,
              doctorId: filterDoctorId,
              signal,
            });
            const [statsData, rows] = await Promise.all([statsPromise, rowsPromise]);
            if (signal.aborted) return;
            const list = Array.isArray(rows) ? rows : [];

            let doneList = [];
            try {
              doneList = await fetchClinicQueueCompleted(clinicId, {
                queueDate,
                doctorId: filterDoctorId,
                followUpOnly: showFollowUpOnly,
                signal,
              });
            } catch (err) {
              if (!isAbortError(err) && !signal.aborted) {
                console.warn('[QueueManagement] /queue/completed failed:', err);
              }
            }
            if (!Array.isArray(doneList)) doneList = [];

            const completedCount = Number(statsData?.completed ?? 0);
            const needDoctorQueueFallback =
              !signal.aborted &&
              doneList.length === 0 &&
              completedCount > 0 &&
              isUuid(filterDoctorId);

            if (needDoctorQueueFallback) {
              try {
                let merged = await fetchCompletedQueueByDoctorQueues(
                  queueDate,
                  [filterDoctorId],
                  { signal },
                );
                merged = merged.filter((t) => String(t.doctor_id) === String(filterDoctorId));
                if (showFollowUpOnly) {
                  merged = merged.filter((r) => rowIsFollowUp(r));
                }
                doneList = merged;
              } catch (err) {
                if (!isAbortError(err) && !signal.aborted) {
                  console.warn('[QueueManagement] completed fallback (per-doctor queues) failed:', err);
                }
              }
            }

            setQueueStats(statsData);
            setLiveRows((prev) => mergeLiveRowsWithPending(prev, list, pendingActionsRef.current));
            setCompletedRows((prev) => mergeCompletedWithPending(prev, doneList, pendingActionsRef.current));
            cache.set(key, statsData, list);
            writePageNavCache(pageNavKeys.queueManagement(String(clinicId), queueDate, filterDoctorId), {
              stats: statsData,
              rows: list,
            });
          }
        } else {
          if (filterDoctorId !== 'all') {
            if (!signal.aborted) setStatsLoading(false);
            if (!signal.aborted) setBgRefreshing(false);
            setCompletedRows([]);
            return;
          }
          /** One HTTP round-trip: backend uses a single DB session (important when API uses NullPool). */
          const pack = await fetchClinicQueueSnapshot(clinicId, {
            queueDate,
            followUpOnly: showFollowUpOnly,
            signal,
          });
          if (signal.aborted) return;
          const statsData = pack.stats || {};
          const list = pack.live;

          let doneList = Array.isArray(pack.completed) ? pack.completed : [];

          const completedCount = Number(statsData?.completed ?? 0);
          const needDoctorQueueFallback =
            !signal.aborted &&
            doneList.length === 0 &&
            completedCount > 0 &&
            doctorOptions.some((d) => isUuid(d.id));

          if (needDoctorQueueFallback) {
            const doctorIds = doctorOptions.map((d) => d.id).filter((id) => isUuid(id));
            try {
              let merged = await fetchCompletedQueueByDoctorQueues(queueDate, doctorIds, { signal });
              if (showFollowUpOnly) {
                merged = merged.filter((r) => rowIsFollowUp(r));
              }
              doneList = merged;
            } catch (err) {
              if (!isAbortError(err) && !signal.aborted) {
                console.warn('[QueueManagement] completed fallback (per-doctor queues) failed:', err);
              }
            }
          }

          setQueueStats(statsData);
          setLiveRows((prev) => mergeLiveRowsWithPending(prev, list, pendingActionsRef.current));
          setCompletedRows((prev) => mergeCompletedWithPending(prev, doneList, pendingActionsRef.current));
          cache.set(key, statsData, list);
          writePageNavCache(pageNavKeys.queueManagement(String(clinicId), queueDate, filterDoctorId), {
            stats: statsData,
            rows: list,
          });
        }
      } catch (err) {
        if (isAbortError(err) || signal.aborted) return;
        const snap = cache.get(key);
        if (!snap) {
          setQueueStats(null);
          setLiveRows([]);
        }
        if (isConnectionFailure(err) && !background) {
          toast.error(getApiErrorDetail(err, 'Could not load queue'));
        }
      } finally {
        if (!signal.aborted) {
          setStatsLoading(false);
          setBgRefreshing(false);
        }
      }
    },
    [clinicId, queueDate, filterDoctorId, showFollowUpOnly, doctorOptions, cache, refetchDashRpc],
  );

  /** After row mutations: skip REST refresh when aggregate SSE is live (next tick confirms). */
  const maybeRefreshAfterMutation = useCallback(() => {
    if (filterDoctorId === 'all' && queueStreamConnectedRef.current) return;
    if (mutationRefreshTimerRef.current != null) {
      clearTimeout(mutationRefreshTimerRef.current);
    }
    mutationRefreshTimerRef.current = setTimeout(() => {
      mutationRefreshTimerRef.current = null;
      void refreshQueueData('background');
    }, 350);
  }, [filterDoctorId, refreshQueueData]);

  useEffect(() => {
    pendingActionsRef.current.clear();
    completedFallbackFetchedRef.current = false;
    for (const t of pendingUnlockTimersRef.current.values()) {
      clearTimeout(t);
    }
    pendingUnlockTimersRef.current.clear();
  }, [clinicId, queueDate, filterDoctorId, showFollowUpOnly]);

  useEffect(() => {
    if (!getAccessToken()) {
      setQueueStats(null);
      setLiveRows([]);
      setStatsLoading(false);
      setBgRefreshing(false);
      return;
    }
    if (!clinicId) {
      setStatsLoading(false);
      setBgRefreshing(false);
      return;
    }
    const key = queueManagementCacheKey(clinicId, queueDate, filterDoctorId);
    const snap = cache.get(key);
    const navKey = pageNavKeys.queueManagement(String(clinicId), queueDate, filterDoctorId);
    const navSnap = readPageNavCache(navKey);

    /** All-doctors view: SSE delivers updates — only hydrate from cache; no snapshot polling. */
    if (sseAllDoctors) {
      if (snap) {
        setQueueStats(snap.stats);
        setLiveRows(snap.rows);
        setStatsLoading(false);
      } else if (navSnap?.stats != null && Array.isArray(navSnap.rows)) {
        setQueueStats(navSnap.stats);
        setLiveRows(navSnap.rows);
        cache.set(key, navSnap.stats, navSnap.rows);
        setStatsLoading(false);
      } else {
        setStatsLoading(true);
      }
      return;
    }

    if (snap) {
      setQueueStats(snap.stats);
      setLiveRows(snap.rows);
      setStatsLoading(false);
      void refreshQueueData('background');
    } else if (navSnap?.stats != null && Array.isArray(navSnap.rows)) {
      setQueueStats(navSnap.stats);
      setLiveRows(navSnap.rows);
      cache.set(key, navSnap.stats, navSnap.rows);
      setStatsLoading(false);
      void refreshQueueData('background');
    } else {
      void refreshQueueData('foreground');
    }
  }, [clinicId, queueDate, filterDoctorId, cache, refreshQueueData]);

  /** Apply SSE payload (aggregate view) + same completed-table fallback as snapshot. */
  useEffect(() => {
    if (!sseAllDoctors || !clinicId || !queueStream.data) return;

    const run = async () => {
      const statsData = queueStream.data.stats || {};
      const list = Array.isArray(queueStream.data.live) ? queueStream.data.live : [];
      let doneList = Array.isArray(queueStream.data.completed) ? queueStream.data.completed : [];

      const completedCount = Number(statsData?.completed ?? 0);
      const needDoctorQueueFallback =
        doneList.length === 0 &&
        completedCount > 0 &&
        doctorOptions.some((d) => isUuid(d.id));

      if (needDoctorQueueFallback && !completedFallbackFetchedRef.current) {
        completedFallbackFetchedRef.current = true;
        const doctorIds = doctorOptions.map((d) => d.id).filter((id) => isUuid(id));
        try {
          let merged = await fetchCompletedQueueByDoctorQueues(queueDate, doctorIds);
          if (showFollowUpOnly) {
            merged = merged.filter((r) => rowIsFollowUp(r));
          }
          doneList = merged;
        } catch (err) {
          console.warn('[QueueManagement] SSE completed fallback failed:', err);
        }
      }

      const key = queueManagementCacheKey(clinicId, queueDate, filterDoctorId);
      setQueueStats(statsData);
      setLiveRows((prev) => mergeLiveRowsWithPending(prev, list, pendingActionsRef.current));
      setCompletedRows((prev) => mergeCompletedWithPending(prev, doneList, pendingActionsRef.current));
      cache.set(key, statsData, list);
      writePageNavCache(pageNavKeys.queueManagement(String(clinicId), queueDate, filterDoctorId), {
        stats: statsData,
        rows: list,
      });
      setStatsLoading(false);
      setBgRefreshing(false);
    };

    void run();
  }, [
    sseAllDoctors,
    clinicId,
    filterDoctorId,
    queueDate,
    queueStream.data,
    doctorOptions,
    showFollowUpOnly,
    cache,
  ]);

  useEffect(() => {
    const onQueueChanged = (e) => {
      const newToken = e?.detail?.newToken;
      if (newToken && newToken.id != null) {
        setLiveRows((prev) => {
          const exists = prev.some((r) => String(r.id) === String(newToken.id));
          if (exists) return prev;
          return [...prev, newToken];
        });
        setQueueStats((s) =>
          s
            ? {
                ...s,
                total: Number(s.total ?? 0) + 1,
                active: Number(s.active ?? 0) + 1,
              }
            : s,
        );
      }
      if (filterDoctorAllRef.current && queueStreamConnectedRef.current) return;
      void refreshQueueData('background');
    };
    window.addEventListener('sehatnxt-queue-changed', onQueueChanged);
    return () => window.removeEventListener('sehatnxt-queue-changed', onQueueChanged);
  }, [refreshQueueData]);

  useEffect(() => {
    if (!clinicId || canReadClinicRoster) return;
    void loadBookable();
  }, [canReadClinicRoster, clinicId, loadBookable]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (mutationRefreshTimerRef.current != null) {
        clearTimeout(mutationRefreshTimerRef.current);
        mutationRefreshTimerRef.current = null;
      }
      for (const t of pendingUnlockTimersRef.current.values()) {
        clearTimeout(t);
      }
      pendingUnlockTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadSlots = async () => {
      if (!isUuid(filterDoctorId)) {
        setSlotBoard([]);
        return;
      }
      const key = filterDoctorId + '_' + queueDate;
      if (slotCacheRef.current[key]) {
        setSlotBoard(slotCacheRef.current[key]);
        setSlotBoardLoading(false);
        return;
      }
      setSlotBoardLoading(true);
      try {
        const res = await fetchAvailableSlots(filterDoctorId, queueDate, { clinicId });
        if (cancelled) return;
        const grouped = res?.grouped || {};
        const all = ['Morning', 'Afternoon', 'Evening', 'Night']
          .flatMap((p) => (Array.isArray(grouped[p]) ? grouped[p] : []))
          .sort((a, b) => String(a?.start_time || '').localeCompare(String(b?.start_time || '')));
        slotCacheRef.current[key] = all;
        setSlotBoard(all);
      } catch {
        if (!cancelled) setSlotBoard([]);
      } finally {
        if (!cancelled) setSlotBoardLoading(false);
      }
    };
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, [filterDoctorId, queueDate, clinicId]);

  useEffect(() => {
    if (!isUuid(filterDoctorId) || !clinicId) return;
    const today = new Date();
    for (let i = 1; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const key = filterDoctorId + '_' + iso;
      if (slotCacheRef.current[key]) continue;
      void fetchAvailableSlots(filterDoctorId, iso, { clinicId })
        .then((res) => {
          const grouped = res?.grouped || {};
          const all = ['Morning', 'Afternoon', 'Evening', 'Night']
            .flatMap((p) => (Array.isArray(grouped[p]) ? grouped[p] : []))
            .sort((a, b) => String(a?.start_time || '').localeCompare(String(b?.start_time || '')));
          slotCacheRef.current[key] = all;
        })
        .catch(() => {});
    }
  }, [filterDoctorId, clinicId]);

  if (isDoctor && !isOwner) {
    return <DoctorDashboard />;
  }

  const assignHref = isUuidString(filterDoctorId)
    ? `/dashboard/queue/assign?doctorId=${encodeURIComponent(filterDoctorId)}`
    : '/dashboard/queue/assign';
  const assignDraftNavKey = clinicId ? pageNavKeys.assignPatientDraft(clinicId) : null;

  const warmAssignSlots = useCallback(async () => {
    if (!assignDraftNavKey || !clinicId || !isUuid(filterDoctorId)) return;
    const iso = queueDate || todayIsoLocal();
    const warmKey = `${filterDoctorId}_${iso}`;
    const snap = readPageNavCache(assignDraftNavKey);
    if (snap?.warmSlots && typeof snap.warmSlots === 'object' && snap.warmSlots[warmKey]) return;
    try {
      const res = await fetchAvailableSlots(filterDoctorId, iso, { clinicId });
      const grouped = res?.grouped && typeof res.grouped === 'object' ? res.grouped : {};
      mergePageNavCache(assignDraftNavKey, {
        warmSlots: {
          ...(snap?.warmSlots && typeof snap.warmSlots === 'object' ? snap.warmSlots : {}),
          [warmKey]: grouped,
        },
      });
    } catch {
      /* best-effort warmup */
    }
  }, [assignDraftNavKey, clinicId, filterDoctorId, queueDate]);

  const total = queueStats?.total ?? 0;
  const active = queueStats?.active ?? 0;
  const completed = queueStats?.completed ?? 0;
  const pendingFromCompletedTable = completedRows.filter((r) => rowIsFollowUp(r)).length;
  const pendingFollowUps = Math.max(
    queueStats?.pending_follow_ups ?? 0,
    pendingFromCompletedTable,
  );
  const canCancel = (status) => status === 'waiting' || status === 'arrived';
  const canShift = (status) => status === 'waiting' || status === 'arrived';
  const canStart = (status) => status === 'arrived';
  const canEnd = (status) => status === 'in_consultation';
  const tokenBySlotId = useMemo(() => {
    const map = new Map();
    for (const row of liveRows) {
      if (row?.slot_id) map.set(String(row.slot_id), row);
    }
    return map;
  }, [liveRows]);
  const slotIntervalLabel = useMemo(() => {
    if (!slotBoard.length) return 'Variable interval';
    const first = Number(slotBoard[0]?.slot_duration);
    if (!Number.isFinite(first) || first <= 0) return 'Variable interval';
    return `${first}-minute`;
  }, [slotBoard]);

  const sameTokenId = (a, b) => String(a) === String(b);

  const runStatus = async (tokenId, status, completionExtras = undefined, opts = {}) => {
    const { rethrowError = false } = opts;
    const tid = String(tokenId);

    if (processingIdsRef.current.has(tid)) return;
    processingIdsRef.current.add(tid);

    try {
      if (status === 'arrived') {
        pendingActionsRef.current.add(tid);
        const prevLiveRows = structuredClone(liveRows);
        setLiveRows((rows) =>
          rows.map((r) => (sameTokenId(r.id, tokenId) ? { ...r, status: 'arrived' } : r)),
        );
        addLoadingId(tid);
        try {
          await patchTokenStatus(tokenId, status);
          schedulePendingUnlock(tid);
          window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
          maybeRefreshAfterMutation();
          toast.success('Token updated');
        } catch (err) {
          clearPendingUnlock(tid);
          pendingActionsRef.current.delete(tid);
          setLiveRows(prevLiveRows);
          if (rethrowError) throw err;
          toast.error(
            getApiErrorDetail(
              err,
              'Failed to mark arrival. Please check backend connection.',
            ),
          );
        } finally {
          removeLoadingId(tid);
        }
        return;
      }

      if (status === 'in_consultation' || status === 'completed') {
        if (status === 'completed') {
          const rowEarly = liveRows.find((r) => sameTokenId(r.id, tokenId));
          const stEarly = String(rowEarly?.status ?? '').toLowerCase();
          if (!rowEarly) {
            if (completedRows.some((r) => sameTokenId(r.id, tokenId))) {
              return;
            }
            void maybeRefreshAfterMutation();
            return;
          }
          if (stEarly === 'completed') {
            return;
          }
          if (stEarly !== 'in_consultation') {
            toast.message('End consultation is only available when the visit is in consultation.');
            return;
          }
        }

        pendingActionsRef.current.add(tid);
        const prevLiveRows = structuredClone(liveRows);
        const prevStats = queueStats ? structuredClone(queueStats) : null;
        const prevCompletedRows = structuredClone(completedRows);
        const liveRow = liveRows.find((r) => sameTokenId(r.id, tokenId));

        const completionBody =
          status === 'completed'
            ? {
                is_follow_up: false,
                ...(completionExtras && typeof completionExtras === 'object' && !Array.isArray(completionExtras)
                  ? completionExtras
                  : {}),
              }
            : undefined;

        if (status === 'completed' && liveRow) {
          const mergedExtras =
            completionExtras && typeof completionExtras === 'object' && !Array.isArray(completionExtras)
              ? completionExtras
              : {};
          const completedRow = {
            ...liveRow,
            status: 'completed',
            patient_display_name: liveRow.patient_display_name || liveRow.patient_name,
            ...mergedExtras,
          };
          setCompletedRows((rows) => [completedRow, ...rows]);
        }

        if (status === 'completed') {
          setLiveRows((rows) => rows.filter((r) => !sameTokenId(r.id, tokenId)));
          setQueueStats((s) => {
            if (!s) return s;
            return {
              ...s,
              active: Math.max(0, Number(s.active ?? 0) - 1),
              completed: Number(s.completed ?? 0) + 1,
            };
          });
        } else {
          setLiveRows((rows) =>
            rows.map((r) =>
              sameTokenId(r.id, tokenId) ? { ...r, status: 'in_consultation' } : r,
            ),
          );
        }
        addLoadingId(tid);
        try {
          await patchTokenStatus(
            tokenId,
            status,
            status === 'completed' ? completionBody : undefined,
          );
          schedulePendingUnlock(tid);
          window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
          maybeRefreshAfterMutation();
          toast.success('Token updated');
        } catch (err) {
          if (status === 'completed' && isBenignQueueCompleteDuplicateError(err)) {
            clearPendingUnlock(tid);
            pendingActionsRef.current.delete(tid);
            window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
            maybeRefreshAfterMutation();
            removeLoadingId(tid);
            return;
          }
          clearPendingUnlock(tid);
          pendingActionsRef.current.delete(tid);
          setLiveRows(prevLiveRows);
          if (prevStats) setQueueStats(prevStats);
          setCompletedRows(prevCompletedRows);
          if (rethrowError) throw err;
          toast.error(getApiErrorDetail(err, 'Could not update token'));
        } finally {
          removeLoadingId(tid);
        }
        return;
      }

      pendingActionsRef.current.add(tid);
      const prevLiveRowsGeneric = structuredClone(liveRows);
      addLoadingId(tid);
      setLiveRows((rows) =>
        rows.map((r) => (sameTokenId(r.id, tokenId) ? { ...r, status } : r)),
      );
      try {
        await patchTokenStatus(tokenId, status);
        schedulePendingUnlock(tid);
        window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
        maybeRefreshAfterMutation();
        toast.success('Token updated');
      } catch (err) {
        clearPendingUnlock(tid);
        pendingActionsRef.current.delete(tid);
        setLiveRows(prevLiveRowsGeneric);
        toast.error(
          getApiErrorDetail(
            err,
            status === 'arrived'
              ? 'Failed to mark arrival. Please check backend connection.'
              : 'Could not update token',
          ),
        );
      } finally {
        removeLoadingId(tid);
      }
    } finally {
      processingIdsRef.current.delete(tid);
    }
  };

  const runShift = async (tokenId) => {
    const tid = String(tokenId);
    if (processingIdsRef.current.has(tid)) return;
    processingIdsRef.current.add(tid);
    pendingActionsRef.current.add(tid);
    const prevLiveRows = structuredClone(liveRows);
    addLoadingId(tid);
    try {
      const res = await reorderQueueToken(tokenId);
      setLiveRows((rows) =>
        rows.map((r) => (sameTokenId(r.id, tokenId) ? mergeReorderTokenRow(r, res) : r)),
      );
      schedulePendingUnlock(tid);
      window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
      maybeRefreshAfterMutation();
      const toTime = res?.slot_start_time ? ` to ${formatTime12(res.slot_start_time)}` : '';
      toast.success(`Token shifted${toTime}`);
    } catch (err) {
      clearPendingUnlock(tid);
      pendingActionsRef.current.delete(tid);
      setLiveRows(prevLiveRows);
      toast.error(getApiErrorDetail(err, 'Could not shift token'));
    } finally {
      processingIdsRef.current.delete(tid);
      removeLoadingId(tid);
    }
  };

  const runCancel = async (tokenId) => {
    const tid = String(tokenId);
    if (processingIdsRef.current.has(tid)) return;
    const ok = window.confirm('Cancel this token?');
    if (!ok) return;
    processingIdsRef.current.add(tid);
    pendingActionsRef.current.add(tid);
    const prevLiveRows = structuredClone(liveRows);
    const prevStats = queueStats ? structuredClone(queueStats) : null;
    const target = liveRows.find((r) => sameTokenId(r.id, tokenId));
    const st = String(target?.status || '').toLowerCase();
    const wasActive = st === 'waiting' || st === 'arrived' || st === 'in_consultation';

    addLoadingId(tid);
    setLiveRows((rows) => rows.filter((r) => !sameTokenId(r.id, tokenId)));
    setQueueStats((s) => {
      if (!s) return s;
      const total = Math.max(0, Number(s.total ?? 0) - 1);
      const active = wasActive ? Math.max(0, Number(s.active ?? 0) - 1) : Number(s.active ?? 0);
      return { ...s, total, active };
    });

    try {
      await deleteToken(tokenId);
      schedulePendingUnlock(tid);
      window.dispatchEvent(new CustomEvent('sehatnxt-queue-changed'));
      maybeRefreshAfterMutation();
      toast.success('Token cancelled');
    } catch (err) {
      clearPendingUnlock(tid);
      pendingActionsRef.current.delete(tid);
      setLiveRows(prevLiveRows);
      if (prevStats) setQueueStats(prevStats);
      toast.error(getApiErrorDetail(err, 'Could not cancel token'));
    } finally {
      processingIdsRef.current.delete(tid);
      removeLoadingId(tid);
    }
  };

  return (
    <div className="space-y-8 pb-4 font-jakarta md:space-y-10">
      <header className="flex flex-col justify-between gap-6 xl:flex-row xl:items-start">
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Hospital queue</span>
          <h1 className="text-4xl font-[900] italic tracking-tighter text-slate-950 md:text-6xl">Queue Management</h1>
          <p className="max-w-2xl text-base font-medium text-slate-500">
            Pick a date to load that day&apos;s queue (including future days). Filter by doctor to see that
            station&apos;s patients.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-end xl:w-auto xl:shrink-0">
          <button
            type="button"
            onClick={() => {
              void refreshQueueData('background', { force: true });
              if (!canReadClinicRoster) void loadBookable();
            }}
            disabled={bgRefreshing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={18} className={bgRefreshing ? 'animate-spin' : ''} />
            {bgRefreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link
            to="/dashboard/patients"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99]"
          >
            Patient registry
          </Link>
          <Link
            to={assignHref}
            onMouseEnter={() => {
              void warmAssignSlots();
            }}
            onFocus={() => {
              void warmAssignSlots();
            }}
            onTouchStart={() => {
              void warmAssignSlots();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2563eb] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.99]"
          >
            <UserPlus size={18} strokeWidth={2} />
            Assign patient
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3 rounded-[40px] border border-slate-100 bg-white p-5 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700">
          <span className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Doctor</span>
          <div className="relative">
            <select
              value={filterDoctorId}
              onChange={(e) => setFilterDoctorId(e.target.value)}
              className="w-full min-w-[220px] appearance-none rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-4 pr-10 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 sm:w-auto"
            >
              <option value="all">All doctors (aggregate)</option>
              {doctorOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.spec}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </label>
      </div>

      <section className="overflow-hidden rounded-[40px] bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] p-6 text-white shadow-[0_30px_90px_-20px_rgba(37,99,235,0.35)] md:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-[900] tracking-tight md:text-2xl">Patient queue</h2>
            <p className="mt-1 text-sm font-medium text-white/90">
              {formatQueueDateLong(queueDate) || '—'}
            </p>
          </div>
          <label className="flex w-full cursor-pointer items-center gap-2 rounded-2xl bg-white/15 px-3 py-2.5 backdrop-blur sm:w-auto">
            <Calendar className="h-4 w-4 shrink-0 text-white" strokeWidth={2} />
            <span className="text-[10px] font-black uppercase tracking-[0.35em] text-white/80">Queue date</span>
            <input
              type="date"
              value={queueDate}
              onChange={(e) => setQueueDate(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border-0 bg-white px-2 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-white/50 sm:min-w-[10.5rem]"
            />
          </label>
        </div>
        {statsLoading ? (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="flex min-h-[104px] animate-pulse items-center rounded-2xl bg-white/20"
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex min-h-[104px] items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-5 py-4 backdrop-blur">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white/75">Total</p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{total}</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Users className="h-6 w-6 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className="flex min-h-[104px] items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-5 py-4 backdrop-blur">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white/75">Active</p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{active}</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Activity className="h-6 w-6 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className="flex min-h-[104px] items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-5 py-4 backdrop-blur">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white/75">Completed</p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{completed}</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <CheckCircle2 className="h-6 w-6 text-white" strokeWidth={2} />
              </div>
            </div>
            <div className="flex min-h-[104px] items-center justify-between gap-3 rounded-2xl border border-cyan-300/30 bg-white/10 px-5 py-4 backdrop-blur">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-100">Pending follow-ups</p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{pendingFollowUps}</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-400/25">
                <Bell className="h-6 w-6 text-white" strokeWidth={2} />
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[40px] border border-slate-100 bg-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Live queue</h2>
          <div className="flex items-center gap-2">
            {sseAllDoctors && queueStream.isConnected && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700"
                title="Live updates connected"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                Live
              </span>
            )}
            {bgRefreshing && (
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Updating…
              </span>
            )}
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {liveRows.length} active
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Token</th>
                <th className="px-6 py-3">Patient</th>
                <th className="px-6 py-3">Doctor</th>
                <th className="px-6 py-3">Slot</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!statsLoading && liveRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm font-medium text-slate-500">
                    No active tokens right now.
                  </td>
                </tr>
              )}
              {statsLoading && liveRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm font-medium text-slate-400">
                    Loading queue…
                  </td>
                </tr>
              )}
              {liveRows.map((row) => (
                <tr key={row.id} className="bg-white">
                  <td className="px-6 py-3 font-semibold text-slate-900">#{row.token_number ?? '—'}</td>
                  <td className="px-6 py-3 font-medium text-slate-700">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {row.patient_name || 'Walk-in'}
                      {rowIsFollowUp(row) ? (
                        <span className="bg-blue-100 text-blue-600 text-[10px] font-black rounded-md px-2 py-0.5 uppercase">
                          Follow-up
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-slate-600">{row.doctor_name || 'Doctor'}</td>
                  <td className="px-6 py-3 text-slate-600">
                    {row.slot_start_time
                      ? `${formatTime12(row.slot_start_time)}${row.slot_end_time ? ` - ${formatTime12(row.slot_end_time)}` : ''}`
                      : '—'}
                  </td>
                  <td className="px-6 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                      {String(row.status || '').replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      {row.status === 'waiting' && (
                        <button
                          type="button"
                          disabled={isTokenLoading(row.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void runStatus(row.id, 'arrived');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {isTokenLoading(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : null}
                          Arrived
                        </button>
                      )}
                      {canCancel(row.status) && (
                        <button
                          type="button"
                          disabled={isTokenLoading(row.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void runCancel(row.id);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {isTokenLoading(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : null}
                          Cancel
                        </button>
                      )}
                      {canShift(row.status) && (
                        <button
                          type="button"
                          disabled={isTokenLoading(row.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void runShift(row.id);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {isTokenLoading(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : null}
                          Shift token
                        </button>
                      )}
                      {canStart(row.status) && (
                        <button
                          type="button"
                          disabled={isTokenLoading(row.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void runStatus(row.id, 'in_consultation');
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563eb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {isTokenLoading(row.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          ) : null}
                          Start consultation
                        </button>
                      )}
                      {canEnd(row.status) && (
                        <div className="min-w-[200px] max-w-[260px] shrink-0">
                          <EndConsultationSplit
                            compact
                            disabled={isTokenLoading(row.id)}
                            busy={isTokenLoading(row.id)}
                            onEndNormal={() =>
                              runStatus(row.id, 'completed', { is_follow_up: false }, { rethrowError: true })
                            }
                            onEndWithFollowUp={(payload) =>
                              runStatus(row.id, 'completed', payload, { rethrowError: true })
                            }
                          />
                        </div>
                      )}
                      {!canCancel(row.status) && !canShift(row.status) && !canStart(row.status) && !canEnd(row.status) && (
                        <span className="text-xs font-medium text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-[40px] border border-slate-100 bg-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Completed today</h2>
            <p className="text-xs font-medium text-slate-500">
              Finished visits for the selected date{filterDoctorId !== 'all' ? ' (filtered doctor)' : ''}.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              checked={showFollowUpOnly}
              onChange={(e) => setShowFollowUpOnly(e.target.checked)}
            />
            Show follow-up only
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Token</th>
                <th className="px-6 py-3">Patient</th>
                <th className="px-6 py-3">Doctor</th>
                <th className="px-6 py-3">Slot</th>
                <th className="px-6 py-3">Follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!statsLoading && completedRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm font-medium text-slate-500">
                    No completed visits for this view.
                  </td>
                </tr>
              )}
              {statsLoading && completedRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm font-medium text-slate-400">
                    Loading completed…
                  </td>
                </tr>
              )}
              {completedRows.map((row) => (
                <tr key={row.id} className="bg-white">
                  <td className="px-6 py-3 font-semibold text-slate-900">#{row.token_number ?? '—'}</td>
                  <td className="px-6 py-3 font-medium text-slate-700">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {row.patient_display_name || row.patient_name || 'Walk-in'}
                      {rowIsFollowUp(row) ? (
                        <span className="bg-blue-100 text-blue-600 text-[10px] font-black rounded-md px-2 py-0.5 uppercase">
                          Follow-up
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-slate-600">{row.doctor_name || 'Doctor'}</td>
                  <td className="px-6 py-3 text-slate-600">
                    {row.slot_start_time
                      ? `${formatTime12(row.slot_start_time)}${row.slot_end_time ? ` - ${formatTime12(row.slot_end_time)}` : ''}`
                      : row.appointment_time || '—'}
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-600">
                    {rowIsFollowUp(row) ? (
                      <div className="space-y-2">
                        <span className="inline-block bg-blue-100 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-blue-600 rounded-md">
                          Follow-up
                        </span>
                        {row.follow_up_date ? (
                          <p className="font-semibold text-slate-800">
                            {String(row.follow_up_date).slice(0, 10)}
                          </p>
                        ) : null}
                        {row.follow_up_instructions ? (
                          <p className="max-w-xs text-[11px] leading-snug text-slate-500">
                            {row.follow_up_instructions}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {isUuid(filterDoctorId) && (
        <section className="overflow-hidden rounded-[40px] border border-slate-100 bg-white shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">{slotIntervalLabel} slot grid</h2>
            <p className="text-xs font-medium text-slate-500">
              Grid follows doctor slot duration from schedule
            </p>
          </div>
          <div className="p-6">
            {slotBoardLoading ? (
              <p className="text-sm text-slate-500">Loading slot grid…</p>
            ) : slotBoard.length === 0 ? (
              <p className="text-sm text-slate-500">No slots configured for this doctor/date.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {slotBoard.map((slot) => {
                  const row = tokenBySlotId.get(String(slot.id));
                  const occupied = !!row;
                  const inBreak = slotHasServerBreakFlag(slot);
                  return (
                    <div
                      key={slot.id}
                      className={`rounded-2xl border px-4 py-3 ${
                        inBreak
                          ? 'border-amber-200 bg-amber-50'
                          : occupied
                            ? 'border-blue-200 bg-blue-50'
                            : 'border-emerald-200 bg-emerald-50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-500">
                        {formatTime12(slot.start_time)} - {formatTime12(slot.end_time)}
                      </p>
                      {inBreak ? (
                        <>
                          <p className="mt-1 text-sm font-bold text-amber-900">Scheduled break</p>
                          <p className="text-xs text-amber-800/90">Not bookable · staff visibility only</p>
                          {occupied ? (
                            <p className="mt-1 text-[11px] font-medium text-amber-900/80">
                              Token #{row.token_number} mapped here — resolve if unintended
                            </p>
                          ) : null}
                        </>
                      ) : occupied ? (
                        <>
                          <p className="mt-1 text-sm font-bold text-slate-900">Token #{row.token_number}</p>
                          <p className="text-xs text-slate-600">{row.patient_name || 'Walk-in'}</p>
                          <p className="text-[11px] font-medium capitalize text-slate-500">
                            {String(row.status || '').replace('_', ' ')}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="mt-1 text-sm font-bold text-emerald-700">Available Slot</p>
                          <p className="text-xs text-emerald-600">Token will map by slot time.</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

    </div>
  );
}
