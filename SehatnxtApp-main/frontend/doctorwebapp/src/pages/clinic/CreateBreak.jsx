import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import { fetchProfileAndResolveClinic, resolveClinicId } from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import {
  createScheduledBreaks,
  fetchScheduledBreaks,
  fetchBookableDoctors,
  fetchClinicMembers,
  fetchClinicById,
} from '@/services/clinicApi';
import { getApiErrorDetail, isConnectionFailure } from '@/lib/apiError';
import { useUserRole } from '@/context/UserRoleContext';
import { todayIsoLocal } from '@/lib/queueMetrics';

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

function emptySlot() {
  return { id: crypto.randomUUID(), start: '12:30', end: '13:00', reason: '' };
}

export default function CreateBreak() {
  const { role, isDoctor, isReceptionist, isClinicOwner } = useUserRole();
  const useMembersList = role === 'owner' || isClinicOwner;
  const showDoctorSelect = useMembersList || isReceptionist;
  const [me, setMe] = useState(null);
  const [clinicLabel, setClinicLabel] = useState('');
  const [doctorOptions, setDoctorOptions] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [breakDate, setBreakDate] = useState(() => todayIsoLocal());
  const [slots, setSlots] = useState(() => [emptySlot()]);
  const [submitting, setSubmitting] = useState(false);
  const [viewDate, setViewDate] = useState(() => todayIsoLocal());
  const [listed, setListed] = useState([]);
  const [listLoading, setListLoading] = useState(false);

  const clinicId = me != null ? resolveClinicId(me) : null;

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

  const loadBreakList = useCallback(async () => {
    if (!clinicId || !getAccessToken()) {
      setListed([]);
      return;
    }
    setListLoading(true);
    try {
      const doctorId =
        showDoctorSelect && selectedDoctorId ? selectedDoctorId : undefined;
      const rows = await fetchScheduledBreaks(clinicId, {
        breakDate: viewDate,
        doctorId,
      });
      setListed(Array.isArray(rows) ? rows : []);
    } catch (e) {
      setListed([]);
      if (isConnectionFailure(e)) {
        toast.error(getApiErrorDetail(e, 'Could not load breaks'));
      }
    } finally {
      setListLoading(false);
    }
  }, [clinicId, viewDate, selectedDoctorId, isDoctor, showDoctorSelect]);

  useEffect(() => {
    void loadBreakList();
  }, [loadBreakList]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!clinicId || !selectedDoctorId) {
      toast.error('Select a doctor');
      return;
    }
    const payloadSlots = slots.map((s) => ({
      start_time: s.start,
      end_time: s.end,
      reason: s.reason?.trim() || null,
    }));
    setSubmitting(true);
    try {
      await createScheduledBreaks(clinicId, {
        doctor_id: selectedDoctorId,
        break_date: breakDate,
        slots: payloadSlots,
      });
      toast.success('Breaks saved');
      setSlots([emptySlot()]);
      void loadBreakList();
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not save breaks'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-24 font-jakarta md:space-y-10">
      <header className="space-y-1">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Operations</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Create Break</h1>
        <p className="text-sm font-medium text-slate-500">
          Schedule planned breaks for a doctor. They are stored for reporting and staff visibility.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h2 className="text-lg font-bold text-slate-900">Create Break</h2>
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

        <form onSubmit={onSubmit} className="mt-8 space-y-6">
          {showDoctorSelect && (
            <div>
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

          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Calendar className="h-4 w-4 text-slate-500" strokeWidth={2} />
              Break Date
            </label>
            <input
              type="date"
              value={breakDate}
              onChange={(e) => setBreakDate(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-800">Break Slots</span>
              <button
                type="button"
                onClick={() => setSlots((s) => [...s, emptySlot()])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                Add Break
              </button>
            </div>
            <div className="mt-4 space-y-4">
              {slots.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-[1fr_1fr_1fr_auto]"
                >
                  <div>
                    <label className="text-xs font-bold text-slate-600">Start Time</label>
                    <input
                      type="time"
                      value={row.start}
                      onChange={(e) => {
                        const v = e.target.value;
                        setSlots((s) => s.map((x, i) => (i === idx ? { ...x, start: v } : x)));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">End Time</label>
                    <input
                      type="time"
                      value={row.end}
                      onChange={(e) => {
                        const v = e.target.value;
                        setSlots((s) => s.map((x, i) => (i === idx ? { ...x, end: v } : x)));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600">Reason</label>
                    <input
                      type="text"
                      value={row.reason}
                      onChange={(e) => {
                        const v = e.target.value;
                        setSlots((s) => s.map((x, i) => (i === idx ? { ...x, reason: v } : x)));
                      }}
                      placeholder="Lunch / Emergency"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                  <div className="flex items-end sm:justify-end">
                    {slots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSlots((s) => s.filter((_, i) => i !== idx))}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove slot"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !clinicId}
            className="w-full rounded-2xl bg-slate-950 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Saving…' : 'Create Break'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <h2 className="text-lg font-bold text-slate-900">Break Times</h2>
        <div className="mt-4">
          <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Calendar className="h-4 w-4 text-slate-500" strokeWidth={2} />
            Select Date
          </label>
          <input
            type="date"
            value={viewDate}
            onChange={(e) => setViewDate(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
          />
          <p className="mt-2 text-xs font-medium text-slate-500">{formatDateLong(viewDate)}</p>
        </div>

        <div className="mt-6 min-h-[80px]">
          {listLoading ? (
            <p className="text-center text-sm text-slate-500">Loading…</p>
          ) : listed.length === 0 ? (
            <p className="text-center text-sm font-medium text-slate-400">No breaks found for this date</p>
          ) : (
            <ul className="space-y-3">
              {listed.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col gap-1 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-semibold text-slate-900">
                    {b.start_time} – {b.end_time}
                  </span>
                  {b.reason ? (
                    <span className="text-slate-600">{b.reason}</span>
                  ) : (
                    <span className="text-slate-400">No reason</span>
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
