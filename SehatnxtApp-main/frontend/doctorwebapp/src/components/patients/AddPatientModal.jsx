"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, X, UserPlus, Phone, Clipboard, Calendar, Stethoscope } from 'lucide-react';
import { fetchUserProfile } from '@/services/userProfile';
import {
  fetchClinicMembers,
  fetchBookableDoctors,
  fetchAvailableSlots,
  fetchScheduledBreaks,
  postWalkIn,
} from '@/services/clinicApi';
import { slotHasServerBreakFlag } from '@/lib/slotScheduledBreaks';
import { getApiErrorDetail } from '@/lib/apiError';
import { useClinicData } from '@/context/GlobalDataContext';
import {
  pageNavKeys,
  readPageNavCache,
  writePageNavCache,
  invalidatePageNavCache,
} from '@/lib/pageNavCache';

function todayLocalYyyyMmDd() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function slotTimeLabel(s) {
  const raw = s.start_time;
  if (!raw) return '—';
  const iso = raw.includes('T') ? raw : `1970-01-01T${raw}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime())
    ? String(raw).slice(0, 5)
    : dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function AddPatientModal({ isOpen, onClose, selectedDoctor, initialDoctorId, variant = 'modal' }) {
  const navigate = useNavigate();
  const { currentUser, clinicId: ctxClinicId, members } = useClinicData();
  const [patientType, setPatientType] = useState('new');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [profile, setProfile] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** True when this doctor+today has any planned break (even if no slot row overlaps yet). */
  const [dayHasScheduledBreaks, setDayHasScheduledBreaks] = useState(false);
  const draftHydratedRef = useRef(false);

  const inline = variant === 'inline';

  const isOwner = !!(profile?.is_owner ?? profile?.raw?.doctor_profile?.is_clinic_owner);
  const clinicId =
    profile?.clinic_id ??
    profile?.raw?.doctor_profile?.clinic_id ??
    profile?.raw?.receptionist_profile?.clinic_id ??
    null;
  const draftNavKey = pageNavKeys.assignPatientDraft(clinicId ?? 'modal');

  useEffect(() => {
    draftHydratedRef.current = false;
  }, [draftNavKey]);

  useEffect(() => {
    if (draftHydratedRef.current) return;
    const snap = readPageNavCache(draftNavKey);
    if (!snap) {
      draftHydratedRef.current = true;
      return;
    }
    if (typeof snap.patientType === 'string') setPatientType(snap.patientType);
    if (typeof snap.patientName === 'string') setName(snap.patientName);
    if (typeof snap.patientPhone === 'string') setPhone(snap.patientPhone);
    if (typeof snap.patientNotes === 'string') setSymptoms(snap.patientNotes);
    if (snap.selectedSlot && typeof snap.selectedSlot === 'object') setSelectedSlot(snap.selectedSlot);
    draftHydratedRef.current = true;
  }, [draftNavKey]);

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    writePageNavCache(draftNavKey, {
      patientType,
      patientName: name,
      patientPhone: phone,
      patientNotes: symptoms,
      selectedSlot,
    });
  }, [draftNavKey, patientType, name, phone, symptoms, selectedSlot]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingMeta(true);
      try {
        const roleFromCtx = String(currentUser?.role || '').toLowerCase();
        const ownerFromCtx = Boolean(currentUser?.is_owner ?? currentUser?.raw?.doctor_profile?.is_clinic_owner);
        const clinicFromCtx =
          ctxClinicId ??
          currentUser?.clinic_id ??
          currentUser?.raw?.doctor_profile?.clinic_id ??
          currentUser?.raw?.receptionist_profile?.clinic_id ??
          null;

        if (currentUser?.id) {
          setProfile((prev) => prev ?? currentUser);
          if (roleFromCtx === 'doctor' && !ownerFromCtx) {
            const singleDoctor = [
              {
                id: currentUser.id,
                name: currentUser.name || 'Me',
                role: currentUser.raw?.doctor_profile?.specialization || 'Doctor',
              },
            ];
            setDoctors(singleDoctor);
            setDoctorId(String(currentUser.id));
            setLoadingMeta(false);
            return;
          }
          if ((ownerFromCtx || roleFromCtx === 'receptionist') && Array.isArray(members?.doctors) && members.doctors.length) {
            const mapped = members.doctors.map((d) => ({
              id: d.id,
              name: d.name,
              role: d.role || d.specialization || 'Doctor',
            }));
            setDoctors(mapped);
            if (initialDoctorId && mapped.some((d) => String(d.id) === String(initialDoctorId))) {
              setDoctorId(String(initialDoctorId));
            } else if (mapped[0]) {
              setDoctorId(String(mapped[0].id));
            }
            if (clinicFromCtx != null) {
              setLoadingMeta(false);
              return;
            }
          }
        }

        const p = await fetchUserProfile();
        if (cancelled) return;
        setProfile(p);
        const owner = !!(p.is_owner ?? p.raw?.doctor_profile?.is_clinic_owner);
        const role = (p.role || '').toLowerCase();
        const cid =
          p.clinic_id ?? p.raw?.doctor_profile?.clinic_id ?? p.raw?.receptionist_profile?.clinic_id ?? null;

        if (role === 'doctor' && !owner && p.id) {
          setDoctorId(String(p.id));
          setDoctors([
            {
              id: p.id,
              name: p.name || 'Me',
              role: p.raw?.doctor_profile?.specialization || 'Doctor',
            },
          ]);
          return;
        }

        if (owner && cid) {
          const m = await fetchClinicMembers(cid, 'doctor');
          const list = Array.isArray(m?.doctors) ? m.doctors : [];
          setDoctors(list);
          if (initialDoctorId && list.some((d) => String(d.id) === String(initialDoctorId))) {
            setDoctorId(String(initialDoctorId));
          } else if (list[0]) {
            setDoctorId(String(list[0].id));
          }
          return;
        }

        if (role === 'receptionist' && cid) {
          const raw = await fetchBookableDoctors(cid);
          const list = Array.isArray(raw) ? raw : [];
          const mapped = list.map((d) => ({
            id: d.id,
            name: d.full_name || d.name,
            role: d.specialization || 'Doctor',
          }));
          setDoctors(mapped);
          if (initialDoctorId && mapped.some((d) => String(d.id) === String(initialDoctorId))) {
            setDoctorId(String(initialDoctorId));
          } else if (mapped[0]) {
            setDoctorId(String(mapped[0].id));
          }
        }
      } catch (err) {
        if (!cancelled) toast.error(getApiErrorDetail(err, 'Could not load'));
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialDoctorId, currentUser, ctxClinicId, members]);

  useEffect(() => {
    if (!profile || !doctorId) return;
    let cancelled = false;
    (async () => {
      setLoadingSlots(true);
      setSelectedSlot(null);
      setDayHasScheduledBreaks(false);
      try {
        const day = todayLocalYyyyMmDd();
        const res = await fetchAvailableSlots(doctorId, day, { clinicId: clinicId || undefined });
        if (cancelled) return;
        const flat = res.flat || [];
        const hasFromSlots = flat.some((s) => slotHasServerBreakFlag(s));
        let hasBreaks = hasFromSlots;
        if (!hasBreaks && clinicId) {
          try {
            const br = await fetchScheduledBreaks(clinicId, { breakDate: day, doctorId });
            hasBreaks = Array.isArray(br) && br.length > 0;
          } catch {
            hasBreaks = false;
          }
        }
        setSlots(flat);
        setDayHasScheduledBreaks(hasBreaks);
      } catch (err) {
        if (!cancelled) {
          setSlots([]);
          setDayHasScheduledBreaks(false);
          toast.error(getApiErrorDetail(err, 'Could not load slots'));
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, doctorId, clinicId]);

  const doctorLabel = useMemo(() => {
    if (selectedDoctor) return selectedDoctor;
    const d = doctors.find((x) => String(x.id) === String(doctorId));
    return d ? `${d.name} — ${d.role || d.specialization || 'Doctor'}` : 'Doctor';
  }, [selectedDoctor, doctors, doctorId]);

  if (!inline && !isOpen) return null;

  const submitAssign = async () => {
    if (!name.trim() || !phone.trim() || !doctorId) return;
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      toast.error('Enter a valid phone number (at least 10 digits).');
      return;
    }
    if (dayHasScheduledBreaks && !selectedSlot?.id) {
      toast.error('This day has scheduled breaks. Pick a time slot above before assigning.');
      return;
    }
    if (selectedSlot && slotHasServerBreakFlag(selectedSlot)) {
      toast.error('That time is in a scheduled break. Pick another slot.');
      return;
    }
    setSubmitting(true);
    try {
      const dateStr = selectedSlot?.date
        ? String(selectedSlot.date).slice(0, 10)
        : todayLocalYyyyMmDd();
      await postWalkIn({
        patient_name: name.trim(),
        patient_phone: phone.trim(),
        doctor_id: doctorId,
        date: dateStr,
        slot_id: selectedSlot?.id || null,
      });
      toast.success('Patient assigned to queue');
      invalidatePageNavCache(draftNavKey);
      if (inline) {
        navigate('/dashboard');
      } else {
        onClose?.();
      }
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not assign patient'));
    } finally {
      setSubmitting(false);
    }
  };

  const form = (
    <>
      {!inline && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-6 top-6 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600"
          aria-label="Close"
        >
          <X size={22} />
        </button>
      )}

      <div className={inline ? 'mb-6' : 'mb-8'}>
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <UserPlus size={24} strokeWidth={2} />
        </div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 md:text-2xl">Assign patient to queue</h2>
        <p className="mt-1 text-sm font-medium text-slate-500">
          Assigning to <span className="font-semibold text-[#2563eb]">{doctorLabel}</span>
        </p>
      </div>

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submitAssign();
        }}
      >
        <div className="space-y-2">
          <label className="ml-0.5 text-xs font-semibold text-slate-500">Doctor</label>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus-within:border-blue-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
            <Stethoscope className="h-[18px] w-[18px] shrink-0 text-slate-400" />
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              disabled={(!isOwner && profile?.role?.toLowerCase() === 'doctor') || loadingMeta}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-800 outline-none disabled:opacity-70"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.role || d.specialization || 'Doctor'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex rounded-2xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setPatientType('new')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              patientType === 'new' ? 'bg-white text-[#2563eb] shadow-sm' : 'text-slate-500'
            }`}
          >
            New patient
          </button>
          <button
            type="button"
            onClick={() => setPatientType('follow-up')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all ${
              patientType === 'follow-up' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Follow-up
          </button>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <UserPlus className="absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Full name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              required
            />
          </div>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              placeholder="Phone number *"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              required
            />
          </div>
        </div>

        <div className="relative">
          <Clipboard className="absolute left-3 top-3 h-[18px] w-[18px] text-slate-400" />
          <textarea
            placeholder="Symptoms (optional)"
            rows={3}
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            className="w-full resize-none rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Available slots ({todayLocalYyyyMmDd()})
            </p>
          </div>
          {loadingSlots ? (
            <p className="text-sm text-slate-500">Loading slots…</p>
          ) : slots.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-500">
                No slots for today — walk-in can join the queue without a time only when there are no planned breaks.
              </p>
              {dayHasScheduledBreaks ? (
                <p className="text-sm font-semibold text-amber-800">
                  Planned breaks exist for today: you must pick a slot once the schedule shows times, or use Assign
                  patient with the calendar view.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-4">
              {slots.map((slot) => {
                const inBreak = slotHasServerBreakFlag(slot);
                const full = inBreak || (slot.available ?? 0) <= 0;
                const sel = selectedSlot?.id === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={full}
                    onClick={() => {
                      if (!inBreak) setSelectedSlot(slot);
                    }}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                      inBreak
                        ? 'cursor-not-allowed border-amber-200 bg-amber-50 text-amber-900'
                        : full
                          ? 'cursor-not-allowed border-transparent bg-slate-100 text-slate-300 line-through'
                          : sel
                            ? 'border-[#2563eb] bg-[#2563eb] text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {inBreak ? 'Break' : slotTimeLabel(slot)}
                  </button>
                );
              })}
            </div>
          )}
          {dayHasScheduledBreaks && slots.length > 0 ? (
            <p className="mt-2 text-xs font-medium text-amber-800">
              This day has scheduled breaks — select a non-break slot (required for walk-in).
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 pt-2 sm:flex-row">
          {inline && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 active:scale-[0.99]"
            >
              <ArrowLeft className="h-4 w-4" />
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={
              submitting ||
              loadingMeta ||
              !doctorId ||
              (dayHasScheduledBreaks && !selectedSlot?.id)
            }
            className="flex-1 rounded-2xl bg-slate-900 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#2563eb] active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? 'Saving…' : patientType === 'new' ? 'Assign new patient' : 'Assign follow-up'}
          </button>
        </div>
      </form>
    </>
  );

  if (inline) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        {form}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl md:p-8">
        {form}
      </div>
    </div>
  );
}
