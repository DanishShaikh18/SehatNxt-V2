"use client";
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, X, UserPlus, Phone, Clipboard, Calendar, Stethoscope } from 'lucide-react';
import { fetchUserProfile } from '@/services/userProfile';
import {
  fetchClinicMembers,
  fetchBookableDoctors,
  fetchAvailableSlots,
  postWalkIn,
} from '@/services/clinicApi';
import { getApiErrorDetail } from '@/lib/apiError';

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

  const inline = variant === 'inline';

  const isOwner = !!(profile?.is_owner ?? profile?.raw?.doctor_profile?.is_clinic_owner);
  const clinicId =
    profile?.clinic_id ??
    profile?.raw?.doctor_profile?.clinic_id ??
    profile?.raw?.receptionist_profile?.clinic_id ??
    null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingMeta(true);
      try {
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
  }, [initialDoctorId]);

  useEffect(() => {
    if (!profile || !doctorId) return;
    let cancelled = false;
    (async () => {
      setLoadingSlots(true);
      setSelectedSlot(null);
      try {
        const day = todayLocalYyyyMmDd();
        const res = await fetchAvailableSlots(doctorId, day);
        if (!cancelled) setSlots(res.flat);
      } catch (err) {
        if (!cancelled) {
          setSlots([]);
          toast.error(getApiErrorDetail(err, 'Could not load slots'));
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, doctorId]);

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
            <p className="text-sm text-slate-500">No slots for today — walk-in will use today&apos;s queue date without a slot.</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-4">
              {slots.map((slot) => {
                const full = (slot.available ?? 0) <= 0;
                const sel = selectedSlot?.id === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={full}
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                      full
                        ? 'cursor-not-allowed border-transparent bg-slate-100 text-slate-300 line-through'
                        : sel
                          ? 'border-[#2563eb] bg-[#2563eb] text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    {slotTimeLabel(slot)}
                  </button>
                );
              })}
            </div>
          )}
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
            disabled={submitting || loadingMeta || !doctorId}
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
