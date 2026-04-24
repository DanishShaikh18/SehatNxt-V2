import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useGlobalData } from '@/context/GlobalDataContext';
import { getBookableDoctors } from '@/services/booking';
import {
  fetchAvailableSlotsGrouped,
  fetchScheduledBreaks,
  createScheduledBreaks,
  deleteScheduledBreak,
} from '@/services/staffClinic';
import { getCache, setCache } from '@/utils/cache';
import { getApiErrorDetail } from '@/services/api';
import { todayYyyyMmDd } from '@/lib/dateLocal';

const LIST_TTL_MS = 120_000;
const PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

function flattenSlots(grouped) {
  if (!grouped || typeof grouped !== 'object') return [];
  return PERIODS.flatMap((p) => (Array.isArray(grouped[p]) ? grouped[p] : [])).sort((a, b) =>
    String(a.start_time || '').localeCompare(String(b.start_time || '')),
  );
}

function slotLabel(s) {
  const a = String(s.start_time || '').slice(0, 5);
  const b = String(s.end_time || '').slice(0, 5);
  return `${a} – ${b}`;
}

const listKey = (cid, date, docId) => `userwebapp:desk_breaks:${cid}:${date}:${docId}`;

export default function BreakManagementView() {
  const { clinicId } = useGlobalData();
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(() => todayYyyyMmDd());
  const [grid, setGrid] = useState([]);
  const [gridLoading, setGridLoading] = useState(false);
  const [listed, setListed] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [startId, setStartId] = useState('');
  const [endId, setEndId] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelId, setCancelId] = useState(null);

  useEffect(() => {
    if (!clinicId) return;
    let c = false;
    (async () => {
      try {
        const list = await getBookableDoctors(clinicId);
        if (c) return;
        const arr = Array.isArray(list) ? list : [];
        setDoctors(arr);
        if (arr[0]?.id) setDoctorId(String(arr[0].id));
      } catch (e) {
        if (!c) toast.error(getApiErrorDetail(e));
      }
    })();
    return () => {
      c = true;
    };
  }, [clinicId]);

  useEffect(() => {
    if (!doctorId || !date) {
      setGrid([]);
      return;
    }
    let c = false;
    (async () => {
      setGridLoading(true);
      try {
        const raw = await fetchAvailableSlotsGrouped(doctorId, date);
        const g =
          raw && typeof raw === 'object'
            ? {
                Morning: raw.Morning || [],
                Afternoon: raw.Afternoon || [],
                Evening: raw.Evening || [],
                Night: raw.Night || [],
              }
            : { Morning: [], Afternoon: [], Evening: [], Night: [] };
        if (!c) setGrid(flattenSlots(g));
      } catch {
        if (!c) setGrid([]);
      } finally {
        if (!c) setGridLoading(false);
      }
    })();
    return () => {
      c = true;
    };
  }, [doctorId, date]);

  const loadList = useCallback(
    async (mode = 'fg') => {
      if (!clinicId || !doctorId) {
        setListed([]);
        return;
      }
      const lk = listKey(clinicId, date, doctorId);
      if (mode === 'fg') {
        const mem = getCache(lk);
        if (Array.isArray(mem)) {
          setListed(mem);
          void loadList('bg');
          return;
        }
        setListLoading(true);
      }
      try {
        const rows = await fetchScheduledBreaks(clinicId, { breakDate: date, doctorId });
        setListed(rows);
        setCache(lk, rows, LIST_TTL_MS);
      } catch {
        if (mode === 'fg') setListed([]);
      } finally {
        if (mode === 'fg') setListLoading(false);
      }
    },
    [clinicId, date, doctorId],
  );

  useEffect(() => {
    void loadList('fg');
  }, [loadList]);

  const slotIndex = useMemo(() => {
    const m = new Map();
    grid.forEach((s, i) => m.set(String(s.id), i));
    return m;
  }, [grid]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!clinicId || !doctorId || !startId || !endId) {
      toast.error('Select doctor, date, start and end slots');
      return;
    }
    const a = slotIndex.get(String(startId));
    const b = slotIndex.get(String(endId));
    if (a == null || b == null || a > b) {
      toast.error('Invalid slot range');
      return;
    }
    const startSlot = grid[a];
    const endSlot = grid[b];
    const startIso = String(startSlot.start_time || '').includes('T')
      ? String(startSlot.start_time).slice(11, 16)
      : String(startSlot.start_time).slice(0, 5);
    const endIso = String(endSlot.end_time || '').includes('T')
      ? String(endSlot.end_time).slice(11, 16)
      : String(endSlot.end_time).slice(0, 5);

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      start_time: startIso,
      end_time: endIso,
      reason: reason.trim() || null,
    };
    const prev = structuredClone(listed);
    setListed((L) => [optimistic, ...L]);
    setSubmitting(true);
    try {
      const created = await createScheduledBreaks(clinicId, {
        doctor_id: doctorId,
        break_date: date,
        slots: [{ start_time: startIso, end_time: endIso, reason: reason.trim() || null }],
      });
      const arr = Array.isArray(created) ? created : [];
      setListed((L) => {
        const rest = L.filter((x) => x.id !== tempId);
        const merged = [...arr, ...rest];
        setCache(listKey(clinicId, date, doctorId), merged, LIST_TTL_MS);
        return merged;
      });
      toast.success('Break saved');
      setStartId('');
      setEndId('');
      setReason('');
    } catch (err) {
      setListed(prev);
      toast.error(getApiErrorDetail(err));
    } finally {
      setSubmitting(false);
    }
  };

  const onCancel = async (b) => {
    if (!clinicId || String(b.id).startsWith('temp-')) return;
    const lk = listKey(clinicId, date, doctorId);
    const prev = structuredClone(listed);
    setListed((L) => L.filter((x) => x.id !== b.id));
    setCancelId(b.id);
    try {
      await deleteScheduledBreak(clinicId, b.id);
      const next = prev.filter((x) => x.id !== b.id);
      setCache(lk, next, LIST_TTL_MS);
      toast.success('Break removed');
    } catch (err) {
      setListed(prev);
      toast.error(getApiErrorDetail(err));
    } finally {
      setCancelId(null);
    }
  };

  if (!clinicId) return <p className="text-slate-600">No clinic linked.</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h2 className="text-2xl font-black text-slate-900">Break management</h2>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <label className="block text-xs font-black uppercase text-slate-400">Doctor</label>
        <select
          value={doctorId}
          onChange={(e) => setDoctorId(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
        >
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.full_name || d.name}
            </option>
          ))}
        </select>
        <label className="block text-xs font-black uppercase text-slate-400">Date</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
        />
      </div>

      <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <p className="text-sm font-bold text-slate-800">New break</p>
        {gridLoading ? (
          <p className="text-sm text-slate-500">Loading slots…</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-slate-600">From slot</label>
                <select
                  value={startId}
                  onChange={(e) => setStartId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                >
                  <option value="">Select…</option>
                  {grid.map((s) => (
                    <option key={s.id} value={s.id}>
                      {slotLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">To slot</label>
                <select
                  value={endId}
                  onChange={(e) => setEndId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                >
                  <option value="">Select…</option>
                  {grid
                    .filter((s) => !startId || (slotIndex.get(String(s.id)) ?? 0) >= (slotIndex.get(String(startId)) ?? 0))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {slotLabel(s)}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Reason</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                placeholder="Lunch / meeting"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !grid.length}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Saving…' : 'Save break'}
            </button>
          </>
        )}
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-bold text-slate-800">Scheduled for this day</p>
        {listLoading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
        ) : listed.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No breaks</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {listed.map((b) => (
              <li
                key={b.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-sm font-bold text-slate-900">
                  {b.start_time} – {b.end_time}
                  {b.reason ? <span className="ml-2 font-normal text-slate-600">{b.reason}</span> : null}
                </span>
                {!String(b.id).startsWith('temp-') && (
                  <button
                    type="button"
                    disabled={cancelId === b.id}
                    onClick={() => void onCancel(b)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700"
                  >
                    {cancelId === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
