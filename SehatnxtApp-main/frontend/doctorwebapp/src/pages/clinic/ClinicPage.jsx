import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Clock3, Edit3, Mail, Save, X } from 'lucide-react';
import { getAccessToken } from '@/services/api';
import {
  fetchProfileAndResolveClinic,
  resolveClinicId,
  readPersistedClinicIdFromStorage,
} from '@/services/userProfile';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import { fetchClinicById, patchClinic } from '@/services/clinicApi';
import { getApiErrorDetail, isConnectionFailure } from '@/lib/apiError';
import { readPageNavCache, writePageNavCache, pageNavKeys } from '@/lib/pageNavCache';
import { toast } from 'sonner';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parseAddressMeta(address) {
  const source = typeof address === 'string' ? address : '';
  const lines = source
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const readLine = (prefix) => {
    const row = lines.find((line) => line.toLowerCase().startsWith(prefix.toLowerCase()));
    return row ? row.slice(prefix.length).trim() : '';
  };

  const plainAddress = lines
    .filter(
      (line) =>
        !line.toLowerCase().startsWith('clinic email:') &&
        !line.toLowerCase().startsWith('hours:') &&
        !line.toLowerCase().startsWith('active days:')
    )
    .join('\n');

  const hoursRaw = readLine('Hours:');
  const [open = '', close = ''] = hoursRaw
    .split('–')
    .map((s) => s.trim())
    .map((s) => (s.length >= 5 ? s.slice(0, 5) : s));
  const daysRaw = readLine('Active days:');
  const daySet = new Set(daysRaw.split(',').map((s) => s.trim()).filter(Boolean));

  return {
    plainAddress,
    clinicEmail: readLine('Clinic email:'),
    startTime: open || '09:00',
    endTime: close || '18:00',
    activeDays: DAYS.reduce((acc, day) => ({ ...acc, [day]: daySet.size ? daySet.has(day) : day !== 'Sun' }), {}),
  };
}

function composeAddress(addressText, clinicEmail, startTime, endTime, activeDaysMap) {
  const dayList = DAYS.filter((day) => activeDaysMap?.[day]);
  const sections = [
    addressText?.trim(),
    clinicEmail?.trim() ? `Clinic email: ${clinicEmail.trim()}` : '',
    startTime && endTime ? `Hours: ${startTime} – ${endTime}` : '',
    dayList.length ? `Active days: ${dayList.join(', ')}` : '',
  ].filter(Boolean);
  return sections.join('\n');
}

function toFormState(clinicData) {
  const meta = parseAddressMeta(clinicData?.address);
  return {
    clinicName: clinicData?.name ?? '',
    clinicId: clinicData?.clinic_code ? String(clinicData.clinic_code) : clinicData?.id ? String(clinicData.id) : '',
    clinicEmail: meta.clinicEmail,
    phone: clinicData?.phone ?? '',
    startTime: meta.startTime,
    endTime: meta.endTime,
    activeDays: meta.activeDays,
    address: meta.plainAddress || '',
    city: clinicData?.city ?? '',
    state: clinicData?.state ?? '',
    pincode: clinicData?.pincode ?? '',
  };
}

export default function ClinicPage() {
  const boot = useMemo(() => readPageNavCache(pageNavKeys.clinicPage()), []);
  const hasBootContent = !!(boot && (boot.clinic != null || boot.hint));
  const [clinic, setClinic] = useState(() => boot?.clinic ?? null);
  const [profileRole, setProfileRole] = useState(() => boot?.profileRole ?? null);
  const [isClinicOwner, setIsClinicOwner] = useState(() => !!boot?.isClinicOwner);
  const [hint, setHint] = useState(() => boot?.hint ?? null);
  const [isLoading, setIsLoading] = useState(() => !hasBootContent);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState(() => toFormState(boot?.clinic ?? null));

  const isMainDoctor = useMemo(() => {
    return (
      isClinicOwner ||
      profileRole === 'owner' ||
      profileRole === 'main_doctor' ||
      profileRole === 'doctor_owner'
    );
  }, [isClinicOwner, profileRole]);
  const canEdit = isMainDoctor;
  const fieldsDisabled = !canEdit || !isEditing || isSaving;

  const load = useCallback(async () => {
    if (!getAccessToken()) return;
    const warm = readPageNavCache(pageNavKeys.clinicPage());
    if (!warm?.clinic && !warm?.hint) setIsLoading(true);
    setHint(null);
    try {
      const persistedCid = readPersistedClinicIdFromStorage();
      const clinicEarlyPromise =
        persistedCid != null ? fetchClinicById(persistedCid).catch(() => null) : null;

      const { profile: p } = await fetchProfileAndResolveClinic();
      setProfileRole(p?.role || null);
      setIsClinicOwner(!!(p?.is_owner ?? p?.is_clinic_owner));
      applyProfileToSession(p);
      const cid = resolveClinicId(p);
      if (!cid) {
        setClinic(null);
        setForm(toFormState(null));
        setHint('Link your account to a clinic to see details.');
        writePageNavCache(pageNavKeys.clinicPage(), {
          clinic: null,
          profileRole: p?.role || null,
          isClinicOwner: !!(p?.is_owner ?? p?.is_clinic_owner),
          hint: 'Link your account to a clinic to see details.',
        });
        return;
      }
      let data = null;
      if (persistedCid != null && String(persistedCid) === String(cid) && clinicEarlyPromise) {
        data = await clinicEarlyPromise;
      }
      if (!data) {
        data = await fetchClinicById(cid);
      }
      setClinic(data);
      setForm(toFormState(data));
      writePageNavCache(pageNavKeys.clinicPage(), {
        clinic: data,
        profileRole: p?.role || null,
        isClinicOwner: !!(p?.is_owner ?? p?.is_clinic_owner),
        hint: null,
      });
    } catch (e) {
      setClinic(null);
      if (isConnectionFailure(e)) {
        toast.error(getApiErrorDetail(e, 'Could not load clinic'));
      } else {
        setHint(e?.detail || e?.message || 'Could not load clinic.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setField = (key) => (e) => {
    const val = e.target.value;
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const toggleDay = (day) => {
    setForm((prev) => ({
      ...prev,
      activeDays: { ...prev.activeDays, [day]: !prev.activeDays[day] },
    }));
  };

  const onCancel = () => {
    setIsEditing(false);
    setForm(toFormState(clinic));
  };

  const onSave = async () => {
    if (!clinic?.id) return;
    setIsSaving(true);
    try {
      const payload = {
        name: form.clinicName.trim(),
        phone: form.phone.trim(),
        address: composeAddress(form.address, form.clinicEmail, form.startTime, form.endTime, form.activeDays),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
      };
      const updated = await patchClinic(clinic.id, payload);
      const nextClinic = updated?.data || updated || { ...clinic, ...payload };
      setClinic(nextClinic);
      setForm(toFormState(nextClinic));
      setIsEditing(false);
      writePageNavCache(pageNavKeys.clinicPage(), {
        clinic: nextClinic,
        profileRole,
        isClinicOwner,
        hint: null,
      });
      toast.success('Clinic details saved');
    } catch (e) {
      toast.error(getApiErrorDetail(e, 'Could not save clinic details'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12 font-jakarta">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-slate-400">Your facility</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Clinic Details</h1>
          <p className="text-sm font-medium text-slate-500">
            View mode is available for all staff. Edit mode is available only to Main Doctor.
          </p>
        </div>
        {canEdit && !isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <Edit3 className="h-4 w-4" />
            Edit
          </button>
        )}
      </header>

      {!clinic && hint && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {hint}
        </p>
      )}

      {isLoading && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm font-medium text-slate-500 shadow-sm">
          Loading clinic details...
        </section>
      )}

      {clinic && !isLoading && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-6 flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                <Building2 className="h-6 w-6 text-[#2563eb]" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Clinic Identity</h2>
                <p className="text-sm text-slate-500">Basic clinic identifiers.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Clinic Name">
                <input
                  value={form.clinicName}
                  onChange={setField('clinicName')}
                  disabled={fieldsDisabled}
                  className={inputClass(fieldsDisabled)}
                />
              </Field>
              <Field label="Clinic ID (Unique)">
                <input
                  value={form.clinicId}
                  readOnly
                  disabled
                  className={inputClass(true)}
                />
              </Field>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-6 flex items-start gap-3">
              <Clock3 className="mt-0.5 h-5 w-5 text-slate-400" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">Operational Info</h3>
                <p className="text-sm text-slate-500">Timings and active working days.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Opening Time">
                <input
                  type="time"
                  value={form.startTime}
                  onChange={setField('startTime')}
                  disabled={fieldsDisabled}
                  className={inputClass(fieldsDisabled)}
                />
              </Field>
              <Field label="Closing Time">
                <input
                  type="time"
                  value={form.endTime}
                  onChange={setField('endTime')}
                  disabled={fieldsDisabled}
                  className={inputClass(fieldsDisabled)}
                />
              </Field>
              <div className="md:col-span-2">
                <p className="mb-2 text-xs font-semibold text-slate-600">Active Days</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                  {DAYS.map((day) => (
                    <label
                      key={day}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        fieldsDisabled ? 'bg-slate-50 text-slate-500' : 'bg-white text-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={!!form.activeDays?.[day]}
                        onChange={() => toggleDay(day)}
                        disabled={fieldsDisabled}
                        className="h-4 w-4 rounded border-slate-300 text-[#2563eb] focus:ring-blue-400"
                      />
                      {day}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-6 flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 text-slate-400" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">Contact Info</h3>
                <p className="text-sm text-slate-500">Primary communication details.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Email">
                <input
                  type="email"
                  value={form.clinicEmail}
                  onChange={setField('clinicEmail')}
                  disabled={fieldsDisabled}
                  className={inputClass(fieldsDisabled)}
                />
              </Field>
              <Field label="Phone Number">
                <input
                  value={form.phone}
                  onChange={setField('phone')}
                  disabled={fieldsDisabled}
                  className={inputClass(fieldsDisabled)}
                />
              </Field>
            </div>
          </div>

          {canEdit && isEditing && (
            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function inputClass(disabled) {
  return `w-full rounded-xl border px-4 py-2.5 text-sm font-medium outline-none ${
    disabled
      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500'
      : 'border-slate-300 bg-white text-slate-900 focus:border-blue-400 focus:ring-2 focus:ring-blue-100'
  }`;
}
