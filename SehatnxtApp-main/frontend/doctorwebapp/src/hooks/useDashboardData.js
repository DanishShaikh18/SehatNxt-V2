import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';

const emptyData = () => ({
  stats: { total: 0, active: 0, completed: 0, waiting: 0, pending_followups: 0 },
  live_queue: [],
  followups: [],
});

function normalizeRpcResult(raw) {
  if (raw == null) return emptyData();
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return emptyData();
    }
  }
  if (typeof obj !== 'object' || obj === null) return emptyData();
  const s = obj.stats || {};
  return {
    stats: {
      total: Number(s.total) || 0,
      active: Number(s.active) || 0,
      completed: Number(s.completed) || 0,
      waiting: Number(s.waiting) || 0,
      pending_followups: Number(s.pending_followups ?? s.pending_follow_ups) || 0,
    },
    live_queue: Array.isArray(obj.live_queue) ? obj.live_queue : [],
    followups: Array.isArray(obj.followups) ? obj.followups : [],
  };
}

/** Coalesce rapid `queue_tokens` events (multi-column updates, replicas) into one RPC. */
const REALTIME_REFETCH_DEBOUNCE_MS = 600;

/**
 * Single RPC load for doctor-day dashboard + realtime refresh on queue_tokens.
 * Pass falsy doctorId to disable (no RPC, no channel).
 */
export function useDashboardData(doctorId, date = new Date().toISOString().split('T')[0]) {
  const [data, setData] = useState(() => emptyData());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  const fetchData = useCallback(
    async (opts = {}) => {
      const soft = opts.soft === true;
      if (!doctorId || !supabase) {
        const empty = emptyData();
        setData(empty);
        setError(null);
        setLoading(false);
        setRefreshing(false);
        return empty;
      }
      if (soft) setRefreshing(true);
      else setLoading(true);
      setError(null);
      let normalized = emptyData();
      try {
        const { data: result, error: rpcError } = await supabase.rpc('get_dashboard_data', {
          p_doctor_id: doctorId,
          p_date: date,
        });
        if (rpcError) throw rpcError;
        normalized = normalizeRpcResult(result);
        if (mountedRef.current) setData(normalized);
      } catch (err) {
        if (mountedRef.current) {
          setError(err?.message || String(err));
          setData(emptyData());
        }
        normalized = emptyData();
      } finally {
        if (mountedRef.current) {
          if (soft) setRefreshing(false);
          else setLoading(false);
        }
      }
      return normalized;
    },
    [doctorId, date],
  );

  useEffect(() => {
    mountedRef.current = true;
    void fetchData({ soft: false });
    if (!doctorId || !supabase) {
      return () => {
        mountedRef.current = false;
      };
    }
    let channel;
    let debounceTimer = null;
    const scheduleSoftRefetch = () => {
      if (debounceTimer != null) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void fetchData({ soft: true });
      }, REALTIME_REFETCH_DEBOUNCE_MS);
    };
    try {
      channel = supabase
        .channel(`queue-${doctorId}-${date}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'queue_tokens',
            filter: `doctor_id=eq.${doctorId}`,
          },
          () => {
            scheduleSoftRefetch();
          },
        )
        .subscribe();
    } catch {
      channel = null;
    }
    return () => {
      mountedRef.current = false;
      if (debounceTimer != null) clearTimeout(debounceTimer);
      if (channel && supabase) {
        Promise.resolve(supabase.removeChannel(channel)).catch(() => {});
      }
    };
  }, [doctorId, date, fetchData]);

  /** Stable identity — callers (e.g. QueueManagement refreshQueueData) must not get a new ref every render. */
  const refetch = useCallback(() => fetchData({ soft: true }), [fetchData]);

  return {
    data,
    loading,
    refreshing,
    error,
    refetch,
  };
}
