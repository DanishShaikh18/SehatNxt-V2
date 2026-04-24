import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Loader2, Search, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import { useClinicData } from '@/context/GlobalDataContext';
import { applyProfileToSession, LS } from '@/lib/approvalPipeline';
import { getApiErrorDetail } from '@/lib/apiError';
import { readPageNavCache, writePageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import { fetchClinicConsultationsHistory, fetchConsultationMeHistory } from '@/services/clinicApi';
import { getCache, setCache } from '@/utils/cache';

const LIST_TTL_MS = 120_000;
const PATIENT_ROW_TTL_MS = 300_000;

function readPatientsNavBootRows() {
  if (!getAccessToken()) return null;
  try {
    const role = localStorage.getItem(LS.user_role);
    const cid = localStorage.getItem(LS.clinic_id);
    const snap = readPageNavCache(pageNavKeys.patients(role, cid));
    return Array.isArray(snap?.rows) ? snap.rows : null;
  } catch {
    return null;
  }
}

function mergeCachedNotes(rows) {
  return rows.map((r) => {
    const hit = getCache(`patient_${r.id}`);
    if (hit?.doctorNote != null) return { ...r, doctor_note: hit.doctorNote };
    return r;
  });
}

export default function Patients() {
  const bootRows = useMemo(() => readPatientsNavBootRows(), []);
  const { currentUser: profile, loading: profileLoading } = useClinicData();
  const [rows, setRows] = useState(() => mergeCachedNotes(bootRows ?? []));
  const [loading, setLoading] = useState(() => bootRows == null);
  const [localSearch, setLocalSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(localSearch.trim()), 300);
    return () => window.clearTimeout(t);
  }, [localSearch]);

  const loadHistory = useCallback(
    async (mode = 'foreground') => {
      if (!getAccessToken() || !profile) return;
      const role = (profile.role || '').toLowerCase();
      const cid = profile.clinic_id;
      const navKey = pageNavKeys.patients(profile.role, cid);
      const listCacheKey = `patients_list:${role}:${cid ?? 'none'}`;
      const background = mode === 'background';
      if (!background) {
        const mem = getCache(listCacheKey);
        if (Array.isArray(mem)) {
          setRows(mergeCachedNotes(mem));
          setLoading(false);
          void loadHistory('background');
          return;
        }
        const snap = readPageNavCache(navKey);
        if (snap && Array.isArray(snap.rows)) {
          setRows(mergeCachedNotes(snap.rows));
          setLoading(false);
          setCache(listCacheKey, snap.rows, LIST_TTL_MS);
          void loadHistory('background');
          return;
        }
      }
      if (!background) {
        setLoading(true);
        setLoadError(false);
      }
      try {
        let data;
        if ((role === 'receptionist' || role === 'owner') && cid != null) {
          data = await fetchClinicConsultationsHistory(cid);
        } else if (role === 'doctor') {
          data = await fetchConsultationMeHistory();
        } else {
          data = [];
        }
        const next = Array.isArray(data) ? data : [];
        const merged = mergeCachedNotes(next);
        setRows(merged);
        setCache(listCacheKey, next, LIST_TTL_MS);
        writePageNavCache(navKey, { rows: next });
      } catch (err) {
        if (!background) {
          setRows([]);
          setLoadError(true);
          toast.error(getApiErrorDetail(err, 'Could not load visit history'));
        }
      } finally {
        setLoading(false);
      }
    },
    [profile],
  );

  useEffect(() => {
    if (!getAccessToken()) {
      setLoading(false);
      setRows([]);
      return;
    }
    if (!profile && profileLoading) return;
    if (!profile) {
      setLoading(false);
      return;
    }
    applyProfileToSession(profile);
    void loadHistory();
  }, [profile, profileLoading, loadHistory]);

  const saveNote = (row, text) => {
    const trimmed = text.trim();
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, doctor_note: trimmed } : r)));
    setCache(`patient_${row.id}`, { doctorNote: trimmed }, PATIENT_ROW_TTL_MS);
    toast.success('Saved');
    const role = (profile?.role || '').toLowerCase();
    const cid = profile?.clinic_id;
    const listCacheKey = `patients_list:${role}:${cid ?? 'none'}`;
    const cached = getCache(listCacheKey);
    if (Array.isArray(cached)) {
      const nextList = cached.map((r) => (r.id === row.id ? { ...r, doctor_note: trimmed } : r));
      setCache(listCacheKey, nextList, LIST_TTL_MS);
    }
  };

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const name = (r.patient_name || r.patient?.full_name || '').toLowerCase();
      return name.includes(q);
    });
  }, [rows, debouncedSearch]);

  const emptyMessage = useMemo(() => {
    if (loadError) return 'Could not load visit history.';
    if (rows.length === 0) return 'No history found.';
    return 'No records match your search.';
  }, [loadError, rows.length]);

  return (
    <div className="space-y-8 font-jakarta">
      <header className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-slate-900 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Patient history
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Patients <span className="text-blue-600">consulted</span>
          </h1>
          <p className="text-sm font-medium text-slate-500">Completed visits from the queue</p>
        </div>
        <div className="relative w-full max-w-md lg:shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 shadow-sm outline-none ring-0 transition-all placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
            placeholder="Filter by patient name…"
          />
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <ClipboardList size={20} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">Consultation roster</h2>
              <p className="text-xs font-medium text-slate-500">Historical visits</p>
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {loading ? '…' : `${filtered.length} RECORDS`}
          </p>
        </div>

        {loading ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 py-12">
            <Loader2 className="h-10 w-10 animate-spin text-blue-600" aria-hidden />
            <span className="text-sm font-medium text-slate-500">Loading history…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm font-medium text-slate-500">{emptyMessage}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Token</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Patient</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Visit</th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Note</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const patientLabel = row.patient_name || row.patient?.full_name || '—';
                  const visitLabel =
                    row.visit_type ||
                    (row.booking_type === 'online'
                      ? 'Online'
                      : row.booking_type === 'walkin'
                        ? 'Walk-in'
                        : row.booking_type || '—');
                  return (
                    <tr key={row.id} className="border-b border-slate-50 transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-4">
                        <span className="text-3xl font-bold leading-none tracking-tight text-blue-600">
                          #{row.token_number}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                            <UserRound className="h-5 w-5" strokeWidth={2} />
                          </div>
                          <span className="font-semibold text-slate-900">{patientLabel}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold leading-snug text-slate-600">{visitLabel}</td>
                      <td className="max-w-[280px] px-5 py-4">
                        <div className="flex flex-col gap-2">
                          <textarea
                            defaultValue={row.doctor_note || ''}
                            key={row.id}
                            rows={2}
                            className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100"
                            placeholder="Private note…"
                            onBlur={(e) => {
                              const next = e.target.value;
                              if (next.trim() !== String(row.doctor_note || '').trim()) saveNote(row, next);
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
