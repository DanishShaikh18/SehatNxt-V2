import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  const enabled = Boolean(doctorId && supabase);
  const queryKey = useMemo(() => ['dashboard-data', doctorId || 'none', date], [doctorId, date]);

  const query = useQuery({
    queryKey,
    enabled,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const { data: result, error: rpcError } = await supabase.rpc('get_dashboard_data', {
        p_doctor_id: doctorId,
        p_date: date,
      });
      if (rpcError) throw rpcError;
      return normalizeRpcResult(result);
    },
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let channel;
    let debounceTimer = null;
    const scheduleSoftRefetch = () => {
      if (debounceTimer != null) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void query.refetch();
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
      if (debounceTimer != null) clearTimeout(debounceTimer);
      if (channel && supabase) {
        Promise.resolve(supabase.removeChannel(channel)).catch(() => {});
      }
    };
  }, [enabled, doctorId, date, query]);

  return {
    data: enabled ? query.data || emptyData() : emptyData(),
    loading: enabled ? query.isLoading : false,
    refreshing: enabled ? query.isFetching && !query.isLoading : false,
    error: query.error ? query.error?.message || String(query.error) : null,
    refetch: query.refetch,
  };
}
