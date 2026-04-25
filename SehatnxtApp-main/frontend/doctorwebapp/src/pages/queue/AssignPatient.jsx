"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  UserPlus,
  Loader2,
  X,
  UserCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/services/api';
import { resolveClinicId, readPersistedClinicIdFromStorage } from '@/services/userProfile';
import {
  mergePageNavCache,
  readPageNavCache,
  writePageNavCache,
  invalidatePageNavCache,
  pageNavKeys,
} from '@/lib/pageNavCache';
import { postWalkIn, fetchAvailableSlots } from '@/services/clinicApi';
import { useClinicData } from '@/context/GlobalDataContext';
import { todayLocalYyyyMmDd, isUuidString } from '@/lib/dateLocal';
import { getApiErrorDetail } from '@/lib/apiError';
import { slotHasServerBreakFlag } from '@/lib/slotScheduledBreaks';
import { useUserRole } from '@/context/UserRoleContext';
import QueueSlotBoard from '@/components/queue/QueueSlotBoard';

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

const SLOT_PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

function emptySlotGrouped() {
  return Object.fromEntries(SLOT_PERIODS.map((p) => [p, []]));
}

function addDaysIso(isoYyyyMmDd, deltaDays) {
  const d = new Date(`${isoYyyyMmDd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoYyyyMmDd;
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDatesAhead(count = 7) {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return {
      label: i === 0 ? 'Today' : DAYS[d.getDay()],
      month: MONTHS[d.getMonth()],
      day: d.getDate(),
      dow: DAYS[d.getDay()],
      iso: `${yyyy}-${mm}-${dd}`,
    };
  });
}

/** e.g. "Tuesday, Apr 22" for slot panel subtitle */
function formatHumanWeekdayMonthDay(isoYyyyMmDd) {
  if (!isoYyyyMmDd) return '';
  const d = new Date(`${isoYyyyMmDd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

function formatTime12h(raw) {
  if (!raw) return '';
  const s = String(raw);
  if (s.includes('T')) {
    const d = new Date(s);
    if (!isNaN(d)) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  const [h, m] = s.split(':').map(Number);
  if (isFinite(h) && isFinite(m)) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  return s.slice(0, 5);
}

function FieldLabel({ children, required }) {
  return (
    <label className="block text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
      {children}
      {required && <span className="ml-1 text-rose-500">*</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, type = 'text' }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100 placeholder:font-normal placeholder:text-slate-400"
    />
  );
}

export default function AssignPatient() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isClinicOwner, isOwner, isReceptionist, role: roleFromCtx } = useUserRole();
  const { currentUser: me, clinicId: ctxClinicId, members: clinicMembers, membersLoading } =
    useClinicData();
  const slotCache = useRef({});

  /** Same stable id + session fallback as Queue Management so nav cache hits on return visits. */
  const clinicId = useMemo(() => {
    const fromCtx = ctxClinicId;
    const fromProfile = me != null ? resolveClinicId(me) : null;
    const fromSession = readPersistedClinicIdFromStorage();
    const raw = fromCtx ?? fromProfile ?? fromSession;
    return raw != null && raw !== '' ? String(raw) : null;
  }, [me, ctxClinicId]);

  const doctorListNavKey = clinicId ? pageNavKeys.queueClinicDoctorLists(clinicId) : null;
  const assignDraftNavKey = clinicId ? pageNavKeys.assignPatientDraft(clinicId) : null;
  const draftHydratedRef = useRef(false);
  const prevDoctorIdRef = useRef('');

  const presetDoctorId = searchParams.get('doctorId') ?? '';
  const [doctorOptions, setDoctorOptions] = useState([]);
  /** Block UI only when we have no roster to show yet (cached list skips this). */
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    isUuidString(presetDoctorId) ? presetDoctorId : '',
  );

  const applyPresetOrDefault = useCallback((list) => {
    if (!list?.length) return;
    if (isUuidString(presetDoctorId) && list.some((d) => d.id === presetDoctorId)) {
      setSelectedDoctorId(presetDoctorId);
    } else if (list[0]) {
      setSelectedDoctorId(list[0].id);
    }
  }, [presetDoctorId]);

  const prefetchWeekSlots = useCallback(
    async (docId) => {
      if (!docId || !clinicId) return;
      const t0 = todayLocalYyyyMmDd();
      const dates = Array.from({ length: 7 }, (_, i) => addDaysIso(t0, i));
      await Promise.all(
        dates.map(async (iso) => {
          const k = `${docId}_${iso}`;
          if (slotCache.current[k]) return;
          try {
            const res = await fetchAvailableSlots(docId, iso, { clinicId });
            const g =
              res?.grouped && typeof res.grouped === 'object' ? res.grouped : emptySlotGrouped();
            slotCache.current[k] = g;
          } catch {
            /* best-effort prefetch */
          }
        }),
      );
    },
    [clinicId],
  );

  useEffect(() => {
    if (!getAccessToken() || !clinicId || !doctorListNavKey) return;

    const roleLower = ((me?.role || roleFromCtx || '') + '').toLowerCase();
    const ownerEffective = Boolean(
      isOwner ||
        isClinicOwner ||
        me?.is_owner ||
        me?.raw?.doctor_profile?.is_clinic_owner,
    );
    const receptionistEffective = isReceptionist || roleLower === 'receptionist';
    const useClinicMembersRoster = ownerEffective || receptionistEffective;
    const staffDoctorOnly = roleLower === 'doctor' && !ownerEffective;

    if (staffDoctorOnly && !me?.id) {
      setDoctorsLoading(false);
      return;
    }

    const snap = readPageNavCache(doctorListNavKey);
    let cachedList = null;
    if (useClinicMembersRoster && clinicMembers?.doctors?.length) {
      cachedList = clinicMembers.doctors.map((d) => ({
        id: String(d.id),
        name: d.name,
        spec: d.role || d.specialization || 'Doctor',
      }));
    } else if (useClinicMembersRoster && snap?.apiMembers?.doctors?.length) {
      cachedList = snap.apiMembers.doctors.map((d) => ({
        id: String(d.id),
        name: d.name,
        spec: d.role || d.specialization || 'Doctor',
      }));
    } else if (
      receptionistEffective &&
      Array.isArray(snap?.bookableDoctors) &&
      snap.bookableDoctors.length
    ) {
      cachedList = snap.bookableDoctors.map((d) => ({
        id: String(d.id),
        name: d.full_name || d.name,
        spec: d.specialization || 'Doctor',
      }));
    }

    if (cachedList?.length) {
      setDoctorOptions(cachedList);
      applyPresetOrDefault(cachedList);
      setDoctorsLoading(false);
    } else if (useClinicMembersRoster && membersLoading) {
      setDoctorsLoading(true);
    } else {
      setDoctorsLoading(!cachedList?.length);
    }

    if (staffDoctorOnly && me?.id) {
      const list = [
        {
          id: String(me.id),
          name: me.name || 'Me',
          spec: me.raw?.doctor_profile?.specialization || 'Doctor',
        },
      ];
      setDoctorOptions(list);
      if (isUuidString(presetDoctorId) && list.some((d) => d.id === presetDoctorId)) {
        setSelectedDoctorId(presetDoctorId);
      } else {
        setSelectedDoctorId(String(me.id));
      }
      setDoctorsLoading(false);
      return;
    }

    if (useClinicMembersRoster && clinicId) {
      if (clinicMembers && Array.isArray(clinicMembers.doctors) && clinicMembers.doctors.length) {
        if (doctorListNavKey) mergePageNavCache(doctorListNavKey, { apiMembers: clinicMembers });
        const list = clinicMembers.doctors.map((d) => ({
          id: String(d.id),
          name: d.name,
          spec: d.role || d.specialization || 'Doctor',
        }));
        setDoctorOptions(list);
        applyPresetOrDefault(list);
      } else if (!membersLoading) {
        setDoctorOptions([]);
      }
      setDoctorsLoading(membersLoading && !(clinicMembers?.doctors?.length > 0));
      return;
    }

    setDoctorOptions([]);
    setDoctorsLoading(false);
  }, [
    clinicId,
    doctorListNavKey,
    me,
    clinicMembers,
    membersLoading,
    isClinicOwner,
    isOwner,
    isReceptionist,
    roleFromCtx,
    applyPresetOrDefault,
  ]);

  useEffect(() => {
    if (!isUuidString(selectedDoctorId) || !clinicId) return;
    void prefetchWeekSlots(selectedDoctorId);
  }, [selectedDoctorId, clinicId, prefetchWeekSlots]);

  useEffect(() => {
    if (!isUuidString(selectedDoctorId)) {
      prevDoctorIdRef.current = selectedDoctorId;
      return;
    }
    if (!draftHydratedRef.current) {
      prevDoctorIdRef.current = selectedDoctorId;
      return;
    }
    if (prevDoctorIdRef.current && prevDoctorIdRef.current !== selectedDoctorId) {
      setSelectedDateIdx(0);
    }
    prevDoctorIdRef.current = selectedDoctorId;
  }, [selectedDoctorId]);

  const selectedDoctor = useMemo(
    () => doctorOptions.find((d) => d.id === selectedDoctorId) ?? null,
    [doctorOptions, selectedDoctorId],
  );

  const dates = useMemo(() => getDatesAhead(7), []);
  const [selectedDateIdx, setSelectedDateIdx] = useState(0);
  /** `today` = only book for calendar today; `week` = pick any of the next 7 days. */
  const [dateScope, setDateScope] = useState('week');
  const selectedDate = dates[selectedDateIdx]?.iso ?? todayLocalYyyyMmDd();

  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [selectedSlotTime, setSelectedSlotTime] = useState(null);
  const [selectedSlotDuration, setSelectedSlotDuration] = useState(15);

  useEffect(() => {
    if (dateScope === 'today') {
      setSelectedDateIdx(0);
    }
  }, [dateScope]);

  useEffect(() => {
    setSelectedSlotId(null);
    setSelectedSlotTime(null);
    setSelectedSlotDuration(15);
  }, [selectedDoctorId, selectedDateIdx]);

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientNotes, setPatientNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    draftHydratedRef.current = false;
    prevDoctorIdRef.current = '';
  }, [assignDraftNavKey]);

  useEffect(() => {
    if (!assignDraftNavKey || draftHydratedRef.current) return;
    const snap = readPageNavCache(assignDraftNavKey);
    if (!snap) {
      draftHydratedRef.current = true;
      return;
    }
    if (isUuidString(snap.selectedDoctorId)) setSelectedDoctorId(String(snap.selectedDoctorId));
    if (typeof snap.selectedDateIdx === 'number' && snap.selectedDateIdx >= 0 && snap.selectedDateIdx < dates.length) {
      setSelectedDateIdx(snap.selectedDateIdx);
    }
    if (snap.dateScope === 'today' || snap.dateScope === 'week') {
      setDateScope(snap.dateScope);
    }
    if (typeof snap.patientName === 'string') setPatientName(snap.patientName);
    if (typeof snap.patientPhone === 'string') setPatientPhone(snap.patientPhone);
    if (typeof snap.patientNotes === 'string') setPatientNotes(snap.patientNotes);
    if (snap.selectedSlotId != null) setSelectedSlotId(snap.selectedSlotId);
    if (snap.selectedSlotTime != null) setSelectedSlotTime(snap.selectedSlotTime);
    if (typeof snap.selectedSlotDuration === 'number' && Number.isFinite(snap.selectedSlotDuration) && snap.selectedSlotDuration > 0) {
      setSelectedSlotDuration(snap.selectedSlotDuration);
    }
    if (snap.warmSlots && typeof snap.warmSlots === 'object') {
      for (const [k, grouped] of Object.entries(snap.warmSlots)) {
        if (k && grouped && typeof grouped === 'object') {
          slotCache.current[k] = grouped;
        }
      }
    }
    draftHydratedRef.current = true;
  }, [assignDraftNavKey, dates.length]);

  useEffect(() => {
    if (!assignDraftNavKey) return;
    writePageNavCache(assignDraftNavKey, {
      selectedDoctorId,
      selectedDateIdx,
      dateScope,
      selectedSlotId,
      selectedSlotTime,
      selectedSlotDuration,
      patientName,
      patientPhone,
      patientNotes,
    });
  }, [
    assignDraftNavKey,
    selectedDoctorId,
    selectedDateIdx,
    dateScope,
    selectedSlotId,
    selectedSlotTime,
    selectedSlotDuration,
    patientName,
    patientPhone,
    patientNotes,
  ]);

  const canSubmit =
    patientName.trim().length > 0 &&
    patientPhone.trim().length > 0 &&
    isUuidString(selectedDoctorId) &&
    selectedSlotId != null &&
    !submitting;

  const validationMessage = useMemo(() => {
    if (!patientName.trim()) return "Enter the patient's full name.";
    if (!patientPhone.trim()) return 'Enter a phone number.';
    if (!isUuidString(selectedDoctorId)) return 'Select a doctor.';
    if (!selectedSlotId) return 'Pick an available time slot on the right.';
    return null;
  }, [patientName, patientPhone, selectedDoctorId, selectedSlotId]);

  const handleAssign = async () => {
    if (!canSubmit) return;
    const phoneDigits = patientPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      toast.error('Enter a valid phone number (at least 10 digits).');
      return;
    }
    setSubmitting(true);
    try {
      const result = await postWalkIn({
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        doctor_id: selectedDoctorId,
        date: selectedDate,
        slot_id: selectedSlotId,
      });
      const newToken = result?.data ?? result;
      window.dispatchEvent(
        new CustomEvent('sehatnxt-queue-changed', {
          detail: { newToken },
        }),
      );
      toast.success(`${patientName.trim()} added to queue`);
      if (assignDraftNavKey) invalidatePageNavCache(assignDraftNavKey);
      navigate('/dashboard/queue');
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not assign patient'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSlotPick = useCallback((payload) => {
    if (!payload) return;
    if (payload.type === 'walkin' && payload.slot) {
      const s = payload.slot;
      if (slotHasServerBreakFlag(s)) {
        toast.error('That time is in a scheduled break. Pick another slot.');
        return;
      }
      setSelectedSlotId(s.id ?? null);
      setSelectedSlotTime(s.start_time ?? s.slot_start_time ?? null);
      const d = Number(s.slot_duration);
      setSelectedSlotDuration(Number.isFinite(d) && d > 0 ? d : 15);
      document.getElementById('assign-slot-board')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  return (
    <div className="space-y-6 pb-32 font-jakarta">
      <header className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-slate-400">
            <span className="text-slate-300">Queue workflow</span>
            <span className="mx-2 text-slate-300">›</span>
            <span className="text-slate-500">Assign patient to queue</span>
          </p>
          <h1 className="mt-1 text-3xl font-[900] tracking-tight text-slate-950 md:text-4xl">
            Assign patient to queue
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Fill in patient details and pick a slot (times follow the doctor&apos;s average consultation length from their profile).
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-4 rounded-[40px] border border-slate-100 bg-white p-5 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Doctor</span>
          <div className="relative">
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              disabled={doctorsLoading && doctorOptions.length === 0}
              className="min-w-[240px] appearance-none rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-4 pr-10 text-sm font-semibold text-slate-900 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            >
              <option value="">
                {doctorsLoading && doctorOptions.length === 0 ? 'Loading…' : 'Select doctor…'}
              </option>
              {doctorOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.spec}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]">
        <section className="rounded-[40px] border border-slate-100 bg-white p-6 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)] md:p-8">
          <div className="flex items-center gap-2">
            <UserCircle className="h-5 w-5 text-slate-400" strokeWidth={2} />
            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">
              Patient details
            </span>
          </div>
          <h2 className="mt-2 text-xl font-[900] tracking-tight text-slate-950">New walk-in</h2>

          <div className="mt-6 space-y-5">
            <div className="space-y-1.5">
              <FieldLabel required>Full name</FieldLabel>
              <TextInput
                value={patientName}
                onChange={setPatientName}
                placeholder="e.g. Priya Sharma"
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel required>Phone number</FieldLabel>
              <TextInput
                type="tel"
                value={patientPhone}
                onChange={setPatientPhone}
                placeholder="+91 98765 43210"
              />
            </div>

            <div className="space-y-1.5">
              <FieldLabel>Symptoms / notes</FieldLabel>
              <textarea
                value={patientNotes}
                onChange={(e) => setPatientNotes(e.target.value)}
                placeholder="Describe symptoms or reason for visit…"
                rows={4}
                className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100 placeholder:font-normal placeholder:text-slate-400"
              />
              <p className="text-[10px] text-slate-400">Stored locally for your reference; not sent to the API yet.</p>
            </div>

            {selectedDoctor && (
              <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-slate-600 shadow-sm ring-1 ring-slate-100">
                  {initials(selectedDoctor.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">Assigned clinician</p>
                  <p className="truncate text-sm font-bold text-slate-900">{selectedDoctor.name}</p>
                  <p className="truncate text-xs text-slate-500">{selectedDoctor.spec}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[40px] border border-slate-100 bg-white p-6 shadow-[0_30px_90px_-20px_rgba(0,0,0,0.04)] md:p-8">
          <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Time slot</span>
          <h2 className="mt-2 text-xl font-[900] tracking-tight text-slate-950">Select time slot</h2>
          <p className="mt-1 text-sm text-slate-500">
            Available intervals for{' '}
            <span className="font-semibold text-slate-800">
              {dates[selectedDateIdx]?.label === 'Today'
                ? 'today'
                : formatHumanWeekdayMonthDay(selectedDate)}
            </span>
          </p>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setDateScope('today')}
              className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${
                dateScope === 'today'
                  ? 'border-[#2563eb] bg-[#2563eb] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDateScope('week')}
              className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${
                dateScope === 'week'
                  ? 'border-[#2563eb] bg-[#2563eb] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              Calendar
            </button>
          </div>

          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            {dates.map((d, i) => {
              if (dateScope === 'today' && i !== 0) return null;
              return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDateIdx(i)}
                className={`flex shrink-0 flex-col items-center rounded-2xl border px-4 py-2.5 text-center transition-all ${
                  i === selectedDateIdx
                    ? 'border-[#2563eb] bg-[#2563eb] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold ${i === selectedDateIdx ? 'text-blue-100' : 'text-slate-400'}`}
                >
                  {d.month}
                </span>
                <span className="text-lg font-[900]">{d.day}</span>
                <span
                  className={`text-[10px] font-semibold ${i === selectedDateIdx ? 'text-blue-100' : 'text-slate-500'}`}
                >
                  {d.dow}
                </span>
              </button>
            );
            })}
          </div>

          <div className="mt-6 scroll-mt-24" id="assign-slot-board">
            {isUuidString(selectedDoctorId) ? (
              <QueueSlotBoard
                doctorId={selectedDoctorId}
                queueDate={selectedDate}
                selectedSlotId={selectedSlotId}
                onPickAvailable={handleSlotPick}
                clinicId={clinicId}
                slotCacheRef={slotCache}
              />
            ) : (
              <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50">
                <p className="text-sm font-medium text-slate-500">Select a doctor above to load available slots.</p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4">
            {[
              { label: 'Free', bg: 'bg-slate-50 border border-slate-200' },
              { label: 'Booked', bg: 'bg-slate-600' },
              { label: 'Selected', bg: 'bg-[#2563eb]' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div className={`h-3.5 w-3.5 rounded-md ${item.bg}`} />
                <span className="text-xs font-medium text-slate-500">{item.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-5xl -translate-x-1/2 pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex items-center justify-between gap-4 rounded-[40px] border border-slate-100 bg-white px-6 py-4 shadow-[0_30px_90px_-10px_rgba(0,0,0,0.15)]">
          <div className="min-w-0 flex-1">
            {canSubmit ? (
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500">Ready to assign</p>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {patientName} · {formatTime12h(selectedSlotTime)} · {selectedDoctor?.name}
                </p>
              </div>
            ) : (
              <p className="text-sm font-medium text-slate-500">{validationMessage}</p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Estimated wait</p>
              <p className="text-sm font-bold text-slate-800">~{selectedSlotDuration} min</p>
            </div>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <X className="h-4 w-4" strokeWidth={2} />
              Cancel
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleAssign()}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#2563eb] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                <>
                  <UserPlus size={18} strokeWidth={2} />
                  Assign new patient
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
