import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL, getAccessToken } from '@/services/api';

/**
 * Build SSE URL for GET /api/v1/clinics/{clinicId}/queue/stream
 * (EventSource cannot send Authorization — token is passed as query param).
 */
function buildQueueStreamUrl(clinicId, { queueDate, followUpOnly, accessToken }) {
  const base = String(API_BASE_URL || '').replace(/\/$/, '');
  const u = new URL(`${base}/api/v1/clinics/${encodeURIComponent(clinicId)}/queue/stream`);
  if (queueDate) u.searchParams.set('queue_date', queueDate);
  if (followUpOnly) u.searchParams.set('follow_up_only', 'true');
  u.searchParams.set('access_token', accessToken);
  return u.toString();
}

/**
 * Live queue updates via Server-Sent Events (clinic aggregate view — same payload as /queue/snapshot).
 *
 * @param {string | null} clinicId — pass null to disconnect (e.g. per-doctor filter)
 * @param {{ queueDate: string, followUpOnly: boolean }} options
 * @returns {{ data: object | null, isConnected: boolean, error: Error | null }}
 */
export function useQueueStream(clinicId, { queueDate, followUpOnly }) {
  const [data, setData] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const esRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const stoppedRef = useRef(false);

  useEffect(() => {
    stoppedRef.current = false;
    if (!clinicId) {
      setData(null);
      setIsConnected(false);
      setError(null);
      return undefined;
    }
    const token = getAccessToken();
    if (!token) {
      setData(null);
      setIsConnected(false);
      setError(null);
      return undefined;
    }

    const clearReconnectTimer = () => {
      if (reconnectTimerRef.current != null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const closeEs = () => {
      if (esRef.current) {
        if (esRef.current.__streamErrorHandler) {
          esRef.current.removeEventListener('stream_error', esRef.current.__streamErrorHandler);
        }
        esRef.current.close();
        esRef.current = null;
      }
    };

    const scheduleReconnect = (connectFn) => {
      clearReconnectTimer();
      const attempt = reconnectAttemptRef.current;
      const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5));
      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        if (!stoppedRef.current) connectFn();
      }, delay);
    };

    const connect = () => {
      if (stoppedRef.current) return;
      clearReconnectTimer();
      closeEs();
      const t = getAccessToken();
      if (!t) {
        setIsConnected(false);
        setError(new Error('Not authenticated'));
        return;
      }
      let url;
      try {
        url = buildQueueStreamUrl(clinicId, {
          queueDate,
          followUpOnly,
          accessToken: t,
        });
      } catch (e) {
        setError(e instanceof Error ? e : new Error(String(e)));
        return;
      }

      const es = new EventSource(url);
      esRef.current = es;

      es.onopen = () => {
        if (stoppedRef.current) return;
        setIsConnected(true);
        setError(null);
        reconnectAttemptRef.current = 0;
      };

      es.onmessage = (ev) => {
        if (stoppedRef.current) return;
        try {
          const parsed = JSON.parse(ev.data);
          setData(parsed);
        } catch (e) {
          setError(e instanceof Error ? e : new Error('Invalid SSE JSON'));
        }
      };

      const onStreamError = (ev) => {
        if (stoppedRef.current) return;
        try {
          const parsed = JSON.parse(ev.data || '{}');
          if (parsed?.message === 'Unauthorized') {
            stoppedRef.current = true;
            clearReconnectTimer();
            closeEs();
            setIsConnected(false);
            setError(new Error('Unauthorized'));
          }
        } catch {
          /* ignore */
        }
      };
      es.addEventListener('stream_error', onStreamError);
      es.__streamErrorHandler = onStreamError;

      es.onerror = () => {
        if (stoppedRef.current) return;
        setIsConnected(false);
        closeEs();
        reconnectAttemptRef.current += 1;
        scheduleReconnect(connect);
      };
    };

    connect();

    return () => {
      stoppedRef.current = true;
      clearReconnectTimer();
      closeEs();
      setIsConnected(false);
    };
  }, [clinicId, queueDate, followUpOnly]);

  return { data, isConnected, error };
}
