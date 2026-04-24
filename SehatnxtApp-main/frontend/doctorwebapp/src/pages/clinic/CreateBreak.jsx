import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import {
  fetchProfileAndResolveClinic,
  resolveClinicId,
  readPersistedClinicIdFromStorage,
} from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import {
  createScheduledBreaks,
  fetchScheduledBreaks,
  fetchBookableDoctors,
  fetchClinicMembers,
  fetchClinicById,
  fetchAvailableSlots,
  deleteScheduledBreak,
} from '@/services/clinicApi';
import { getCache, setCache } from '@/utils/cache';
import { getApiErrorDetail, isConnectionFailure } from '@/lib/apiError';
import { readPageNavCache, writePageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import { useUserRole } from '@/context/UserRoleContext';
import { todayIsoLocal } from '@/lib/queueMetrics';

const SLOT_PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

function formatDateLong(iso) {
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
  const s = String(raw);
  const iso = s.includes('T') ? s : `1970-01-01T${s}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime())
    ? s.slice(0, 5)
    : dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
}

function flattenSlotsGroup(grouped) {
  const all = SLOT_PERIODS.flatMap((p) => (Array.isArray(grouped?.[p]) ? grouped[p] : []));
  return all.sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')));
}

function slotWallLabel(s) {
  return `${formatTime12(s.start_time)} – ${formatTime12(s.end_time)}`;
}

function emptyBreakRange() {
  return { id: crypto.randomUUID(), startSlotId: '', endSlotId: '', reason: '' };
}

const BREAK_LIST_TTL_MS = 120_000;
function breakListMemKey(clinicId, date, doctorId, useMembersList) {
  const d = doctorId || '_';
  return `scheduled_break_list:${clinicId}:${date}:${d}:${useMembersList ? 'm' : 'b'}`;
}

export default function CreateBreak() {
  const { role, isDoctor, isReceptionist, isClinicOwner } = useUserRole();
  const useMembersList = role === 'owner' || isClinicOwner;
  const showDoctorSelect = useMembersList || isReceptionist;
  const [me, setMe] = useState(null);
  const [clinicLabel, setClinicLabel] = useState('');
  const [doctorOptions, setDoctorOptions] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => todayIsoLocal());
  const [gridSlots, setGridSlots] = useState([]);
  const [gridLoading, setGridLoading] = useState(false);
  const [breakRanges, setBreakRanges] = useState(() => [emptyBreakRange()]);
  const [submitting, setSubmitting] = useState(false);
  const [listed, setListed] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [cancelingId, setCancelingId] = useState(null);

  const clinicId =
    me != null
      ? resolveClinicId(me)
      : isDoctor && !showDoctorSelect
        ? null
        : readPersistedClinicIdFromStorage();

  const loadContext = useCallback(async () => {
    if (!getAccessToken()) return;
    try {
      const { profile: p } = await fetchProfileAndResolveClinic();
      setMe(p);
      applyProfileToSession(p);
      const cid = resolveClinicId(p);
      if (cid) {
        const c = await fetchClinicById(cid);
        setClinicLabel(c?.name || 'Clinic');
      } else {
        setClinicLabel('');
      }
    } catch {
      setClinicLabel('');
    }
  }, []);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  useEffect(() => {
    if (!clinicId || !getAccessToken()) {
      setDoctorOptions([]);
      return;
    }
    (async () => {
      try {
        if (useMembersList) {
          const data = await fetchClinicMembers(clinicId);
          const docs = Array.isArray(data?.doctors) ? data.doctors : [];
          setDoctorOptions(
            docs.map((d) => ({
              id: String(d.id),
              name: d.name || 'Doctor',
              spec: d.role || d.specialization || '',
            })),
          );
        } else {
          const list = await fetchBookableDoctors(clinicId);
          setDoctorOptions(
            (Array.isArray(list) ? list : []).map((d) => ({
              id: String(d.id),
              name: d.full_name || d.name || 'Doctor',
              spec: d.specialization || '',
            })),
          );
        }
      } catch {
        setDoctorOptions([]);
      }
    })();
  }, [clinicId, useMembersList]);

  useEffect(() => {
    if (isDoctor && !showDoctorSelect && me?.id) {
      setSelectedDoctorId(String(me.id));
    }
  }, [isDoctor, showDoctorSelect, me?.id]);

  useEffect(() => {
    if (!selectedDoctorId && doctorOptions[0]) {
      setSelectedDoctorId(doctorOptions[0].id);
    }
  }, [doctorOptions, selectedDoctorId]);

  const selectedDoctorName = useMemo(() => {
    const d = doctorOptions.find((x) => x.id === selectedDoctorId);
    return d?.name || '—';
  }, [doctorOptions, selectedDoctorId]);

  useEffect(() => {
    if (!clinicId || !getAccessToken() || !selectedDoctorId) {
      setGridSlots([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setGridLoading(true);
      try {
        const res = await fetchAvailableSlots(selectedDoctorId, selectedDate, { clinicId });
        if (!cancelled) setGridSlots(flattenSlotsGroup(res?.grouped));
      } catch {
        if (!cancelled) {
          setGridSlots([]);
          toast.error('Could not load doctor slots for this date');
        }
      } finally {
        if (!cancelled) setGridLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clinicId, selectedDoctorId, selectedDate]);

  useEffect(() => {
    setBreakRanges([emptyBreakRange()]);
  }, [selectedDoctorId, selectedDate]);

  const slotIndex = useMemo(() => {
    const m = new Map();
    gridSlots.forEach((s, i) => {
      if (s?.id != null) m.set(String(s.id), i);
    });
    return m;
  }, [gridSlots]);

  const loadBreakList = useCallback(
    async (mode = 'foreground') => {
      if (!clinicId || !getAccessToken()) {
        setListed([]);
        return;
      }
      const key = pageNavKeys.createBreakList(
        clinicId,
        selectedDate,
        selectedDoctorId,
        useMembersList,
      );
      const memKey = breakListMemKey(clinicId, selectedDate, selectedDoctorId, useMembersList);
      const background = mode === 'background';
      if (!background) {
        const memHit = getCache(memKey);
        if (Array.isArray(memHit)) {
          setListed(memHit);
          setListLoading(false);
          void loadBreakList('background');
          return;
        }
        const snap = readPageNavCache(key);
        if (snap && Array.isArray(snap.listed)) {
          setListed(snap.listed);
          setListLoading(false);
          setCache(memKey, snap.listed, BREAK_LIST_TTL_MS);
          void loadBreakList('background');
          return;
        }
      }
      if (!background) setListLoading(true);
      try {
        const doctorId =
          showDoctorSelect && selectedDoctorId ? selectedDoctorId : undefined;
        const rows = await fetchScheduledBreaks(clinicId, {
          breakDate: selectedDate,
          doctorId,
        });
        const next = Array.isArray(rows) ? rows : [];
        setListed(next);
        setCache(memKey, next, BREAK_LIST_TTL_MS);
        writePageNavCache(key, { listed: next });
      } catch (e) {
        if (!background) {
          setListed([]);
          if (isConnectionFailure(e)) {
            toast.error(getApiErrorDetail(e, 'Could not load breaks'));
          }
        }
      } finally {
        setListLoading(false);
      }
    },
    [clinicId, selectedDate, selectedDoctorId, showDoctorSelect, useMembersList],
  );

  useEffect(() => {
    void loadBreakList();
  }, [loadBreakList]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!clinicId || !selectedDoctorId) {
      toast.error('Select a doctor');
      return;
    }
    if (!gridSlots.length) {
      toast.error('No slots for this day — check the doctor schedule first.');
      return;
    }
    const payloadSlots = [];
    for (const row of breakRanges) {
      if (!row.startSlotId || !row.endSlotId) {
        toast.error('Each break needs a start slot and an end slot.');
        return;
      }
      const a = slotIndex.get(String(row.startSlotId));
      const b = slotIndex.get(String(row.endSlotId));
      if (a == null || b == null) {
        toast.error('Pick slots from the loaded grid only.');
        return;
      }
      if (a > b) {
        toast.error('End slot must be the same as or after the start slot.');
        return;
      }
      for (let k = a; k < b; k += 1) {
        const cur = gridSlots[k];
        const nxt = gridSlots[k + 1];
        if (!cur || !nxt || String(cur.end_time) !== String(nxt.start_time)) {
          toast.error('Break must cover consecutive slots (no gaps).');
          return;
        }
      }
      const startSlot = gridSlots[a];
      const endSlot = gridSlots[b];
      const startIso = String(startSlot.start_time || '').includes('T')
        ? String(startSlot.start_time).slice(11, 16)
        : String(startSlot.start_time).slice(0, 5);
      const endIso = String(endSlot.end_time || '').includes('T')
        ? String(endSlot.end_time).slice(11, 16)
        : String(endSlot.end_time).slice(0, 5);
      payloadSlots.push({
        start_time: startIso,
        end_time: endIso,
        reason: row.reason?.trim() || null,
      });
    }
    const navKey = pageNavKeys.createBreakList(
      clinicId,
      selectedDate,
      selectedDoctorId,
      useMembersList,
    );
    const memKey = breakListMemKey(clinicId, selectedDate, selectedDoctorId, useMembersList);
    const tempRows = payloadSlots.map((slot, i) => ({
      id: `temp-${Date.now()}-${i}`,
      clinic_id: String(clinicId),
      doctor_id: String(selectedDoctorId),
      break_date: selectedDate,
      start_time: slot.start_time,
      end_time: slot.end_time,
      reason: slot.reason,
    }));
    const prevListed = structuredClone(listed);
    setListed((L) => [...tempRows, ...L]);
    setSubmitting(true);
    try {
      const created = await createScheduledBreaks(clinicId, {
        doctor_id: selectedDoctorId,
        break_date: selectedDate,
        slots: payloadSlots,
      });
      const createdArr = Array.isArray(created) ? created : [];
      setListed((L) => {
        const rest = L.filter((x) => !String(x.id).startsWith('temp-'));
        const merged = [...createdArr, ...rest];
        setCache(memKey, merged, BREAK_LIST_TTL_MS);
        writePageNavCache(navKey, { listed: merged });
        return merged;
      });
      toast.success('Breaks saved');
      setBreakRanges([emptyBreakRange()]);
    } catch (err) {
      setListed(prevListed);
      toast.error(getApiErrorDetail(err, 'Could not save breaks'));
    } finally {
      setSubmitting(false);
    }
  };

  const onCancelBreak = async (b) => {
    if (!clinicId || String(b.id).startsWith('temp-')) return;
    const navKey = pageNavKeys.createBreakList(
      clinicId,
      selectedDate,
      selectedDoctorId,
      useMembersList,
    );
    const memKey = breakListMemKey(clinicId, selectedDate, selectedDoctorId, useMembersList);
    const prev = structuredClone(listed);
    setListed((L) => L.filter((x) => x.id !== b.id));
    setCancelingId(b.id);
    try {
      await deleteScheduledBreak(clinicId, b.id);
      const next = prev.filter((x) => x.id !== b.id);
      setCache(memKey, next, BREAK_LIST_TTL_MS);
      writePageNavCache(navKey, { listed: next });
      toast.success('Break removed');
    } catch (err) {
      setListed(prev);
      toast.error(getApiErrorDetail(err, 'Could not remove break'));
    } finally {
      setCancelingId(null);
    }
  };

  const endSlotOptionsForRow = (startSlotId) => {
    if (!startSlotId) return gridSlots;
    const i = slotIndex.get(String(startSlotId));
    if (i == null) return gridSlots;
    return gridSlots.slice(i);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-24 font-jakarta md:space-y-10">
      <header className="space-y-1 scroll-mt-24" id="break-top">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Operations</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Create Break</h1>
        <p className="text-sm font-medium text-slate-500">
          Block consecutive <strong className="font-semibold text-slate-700">OPD slots</strong> (same
          intervals as the doctor&apos;s schedule). Patients won&apos;t see those times for booking; staff
          see them marked as break on slot boards.
        </p>
      </header>

      <nav className="flex flex-wrap gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-2 text-xs font-bold">
        <a
          href="#plan-break"
          className="rounded-xl bg-white px-4 py-2 text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          Plan break
        </a>
        <a
          href="#scheduled-breaks"
          className="rounded-xl px-4 py-2 text-slate-600 transition hover:bg-white hover:text-slate-900"
        >
          Scheduled for day
        </a>
      </nav>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h2 className="text-lg font-bold text-slate-900">Clinic &amp; day</h2>
        <div className="mt-4 space-y-1 text-sm">
          <p>
            <span className="font-semibold text-slate-600">Doctor:</span>{' '}
            <span className="font-bold text-slate-900">{selectedDoctorName}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-600">Clinic:</span>{' '}
            <span className="font-bold text-slate-900">{clinicLabel || '—'}</span>
          </p>
        </div>

        {showDoctorSelect && (
          <div className="mt-6">
            <label className="block text-sm font-bold text-slate-800">Doctor</label>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select doctor</option>
              {doctorOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.spec ? ` — ${d.spec}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-6">
          <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Calendar className="h-4 w-4 text-slate-500" strokeWidth={2} />
            Date (plan + list)
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
          />
          <p className="mt-2 text-xs font-medium text-slate-500">{formatDateLong(selectedDate)}</p>
        </div>

        <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3 text-xs font-medium text-slate-600">
          {gridLoading ? (
            <span>Loading slot grid…</span>
          ) : gridSlots.length ? (
            <span>
              {gridSlots.length} slot{gridSlots.length === 1 ? '' : 's'} loaded — pick a{' '}
              <strong className="font-semibold text-slate-800">start</strong> and{' '}
              <strong className="font-semibold text-slate-800">end</strong> token (e.g. 09:00–09:10 through
              11:00–11:10).
            </span>
          ) : (
            <span>No slots for this weekday — set working hours in the doctor profile, then open this page again.</span>
          )}
        </div>
      </section>

      <section
        id="plan-break"
        className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
      >
        <h2 className="text-lg font-bold text-slate-900">Plan break (slot range)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Each row is one break: from the <em>start</em> of the first slot through the <em>end</em> of the
          last slot. All slots in between are treated as break time.
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-800">Break ranges</span>
            <button
              type="button"
              onClick={() => setBreakRanges((rows) => [...rows, emptyBreakRange()])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              Add another break
            </button>
          </div>

          <div className="space-y-4">
            {breakRanges.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 lg:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <div>
                  <label className="text-xs font-bold text-slate-600">Break starts at slot</label>
                  <select
                    value={row.startSlotId}
                    disabled={!gridSlots.length || gridLoading}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBreakRanges((rows) =>
                        rows.map((r, i) =>
                          i === idx
                            ? {
                                ...r,
                                startSlotId: v,
                                endSlotId:
                                  r.endSlotId &&
                                  slotIndex.get(String(r.endSlotId)) != null &&
                                  slotIndex.get(String(v)) != null &&
                                  slotIndex.get(String(r.endSlotId)) < slotIndex.get(String(v))
                                    ? ''
                                    : r.endSlotId,
                              }
                            : r,
                        ),
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                  >
                    <option value="">Select first slot…</option>
                    {gridSlots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {slotWallLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Break ends after slot</label>
                  <select
                    value={row.endSlotId}
                    disabled={!gridSlots.length || gridLoading || !row.startSlotId}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBreakRanges((rows) => rows.map((r, i) => (i === idx ? { ...r, endSlotId: v } : r)));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                  >
                    <option value="">Select last slot…</option>
                    {endSlotOptionsForRow(row.startSlotId).map((s) => (
                      <option key={s.id} value={s.id}>
                        {slotWallLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Reason</label>
                  <input
                    type="text"
                    value={row.reason}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBreakRanges((rows) => rows.map((r, i) => (i === idx ? { ...r, reason: v } : r)));
                    }}
                    placeholder="Lunch / Emergency"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-end lg:justify-end">
                  {breakRanges.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setBreakRanges((rows) => rows.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Remove break"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={2} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting || !clinicId || gridLoading || !gridSlots.length}
            className="w-full rounded-2xl bg-slate-950 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Saving…' : 'Save break ranges'}
          </button>
        </form>
      </section>

      <section
        id="scheduled-breaks"
        className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8"
      >
        <h2 className="text-lg font-bold text-slate-900">Scheduled breaks (this day)</h2>
        <p className="mt-1 text-sm text-slate-500">Same date as above — pull to refresh by changing date away and back.</p>

        <div className="mt-6 min-h-[80px]">
          {listLoading ? (
            <p className="text-center text-sm text-slate-500">Loading…</p>
          ) : listed.length === 0 ? (
            <p className="text-center text-sm font-medium text-slate-400">No breaks for this date</p>
          ) : (
            <ul className="space-y-3">
              {listed.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="font-semibold text-slate-900">
                      {b.start_time} – {b.end_time}{' '}
                      <span className="text-xs font-normal text-slate-500">(wall time)</span>
                    </span>
                    {b.reason ? (
                      <span className="block text-slate-600">{b.reason}</span>
                    ) : (
                      <span className="block text-slate-400">No reason</span>
                    )}
                  </div>
                  {!String(b.id).startsWith('temp-') && (
                    <button
                      type="button"
                      disabled={cancelingId === b.id}
                      onClick={() => void onCancelBreak(b)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 shadow-sm hover:bg-rose-50 disabled:opacity-50"
                    >
                      {cancelingId === b.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      )}
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
