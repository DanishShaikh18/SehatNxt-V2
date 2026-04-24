import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchBrowseDoctors, fetchPublicDoctorById, bookableDoctorFromBrowse } from '@/services/booking';
import { useAuth } from '@/context/AuthContext';
import { getCache, setCache } from '@/utils/cache';
import { getApiErrorDetail } from '@/services/api';

const SEARCH_TTL_MS = 120_000;
const PROFILE_TTL_MS = 300_000;

const searchCacheKey = (q, spec) => `userwebapp:desk_search:${(q || '').trim().toLowerCase()}:${spec || 'all'}`;
const profileCacheKey = (id) => `userwebapp:desk_doctor_profile:${id}`;

export default function PatientSearchView() {
  const { locationQuery, userLocation } = useAuth();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const runSearch = useCallback(async () => {
    const key = searchCacheKey(debounced, 'all');
    const hit = getCache(key);
    if (Array.isArray(hit)) {
      setRows(hit);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchBrowseDoctors(debounced, '', {
        location: locationQuery,
        lat: userLocation?.latitude,
        lng: userLocation?.longitude,
      });
      setRows(list);
      setCache(key, list, SEARCH_TTL_MS);
    } catch (e) {
      toast.error(getApiErrorDetail(e));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [debounced, locationQuery, userLocation?.latitude, userLocation?.longitude]);

  useEffect(() => {
    void runSearch();
  }, [runSearch]);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    let c = false;
    (async () => {
      const pk = profileCacheKey(detailId);
      const hit = getCache(pk);
      if (hit) {
        setDetail(hit);
        return;
      }
      setDetailLoading(true);
      try {
        const doc = await fetchPublicDoctorById(detailId);
        if (c) return;
        setDetail(doc);
        setCache(pk, doc, PROFILE_TTL_MS);
      } catch (e) {
        if (!c) toast.error(getApiErrorDetail(e));
      } finally {
        if (!c) setDetailLoading(false);
      }
    })();
    return () => {
      c = true;
    };
  }, [detailId]);

  const empty = useMemo(() => !loading && debounced && rows.length === 0, [loading, debounced, rows.length]);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-black text-slate-900">Find doctors</h2>
      <p className="text-sm text-slate-500">
        Debounced search with cached results (2 min) and doctor profile cache (5 min) for the detail panel.
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or specialty…"
          className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-3 text-sm font-medium shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : empty ? (
            <p className="py-8 text-center text-sm text-slate-500">No matches.</p>
          ) : (
            <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
              {rows.map((row) => {
                const doc = bookableDoctorFromBrowse(row);
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => setDetailId(String(doc.id))}
                      className={`flex w-full flex-col items-start gap-0.5 px-2 py-3 text-left text-sm transition hover:bg-slate-50 ${
                        detailId === String(doc.id) ? 'bg-blue-50' : ''
                      }`}
                    >
                      <span className="font-bold text-slate-900">{doc.full_name || doc.name}</span>
                      <span className="text-xs text-slate-500">{doc.specialization || 'Doctor'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {!detailId && <p className="py-12 text-center text-sm text-slate-500">Select a doctor.</p>}
          {detailId && detailLoading && (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          )}
          {detailId && !detailLoading && detail && (
            <div className="space-y-3">
              <p className="text-lg font-black text-slate-900">{detail.full_name || detail.name}</p>
              <p className="text-sm text-slate-600">{detail.specialization || '—'}</p>
              <p className="text-xs text-slate-500">{detail.bio || detail.about || ''}</p>
              <Link
                to={`/doctor/${detail.id}`}
                className="inline-block rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                Open full profile
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
