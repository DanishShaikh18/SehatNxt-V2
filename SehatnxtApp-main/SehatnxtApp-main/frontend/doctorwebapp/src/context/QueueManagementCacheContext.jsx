import { createContext, useCallback, useContext, useMemo, useRef } from 'react';

/**
 * In-memory stale-while-revalidate cache for Queue Management.
 * Survives route changes (e.g. Patients → Queue) while the dashboard shell is mounted.
 */
export function queueManagementCacheKey(clinicId, queueDate, filterDoctorId) {
  return `${clinicId || ''}|${queueDate}|${filterDoctorId}`;
}

const QueueManagementCacheContext = createContext(null);

export function QueueManagementCacheProvider({ children }) {
  const mapRef = useRef(new Map());

  const get = useCallback((key) => {
    const entry = mapRef.current.get(key);
    if (!entry) return null;
    return {
      stats: entry.stats,
      rows: entry.rows,
      updatedAt: entry.updatedAt,
    };
  }, []);

  const set = useCallback((key, stats, rows) => {
    mapRef.current.set(key, {
      stats,
      rows: Array.isArray(rows) ? rows : [],
      updatedAt: Date.now(),
    });
  }, []);

  const value = useMemo(() => ({ get, set }), [get, set]);

  return (
    <QueueManagementCacheContext.Provider value={value}>{children}</QueueManagementCacheContext.Provider>
  );
}

export function useQueueManagementCache() {
  const ctx = useContext(QueueManagementCacheContext);
  if (!ctx) {
    return {
      get: () => null,
      set: () => {},
    };
  }
  return ctx;
}
