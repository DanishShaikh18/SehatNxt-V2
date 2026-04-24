import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useGlobalData } from '@/context/GlobalDataContext';
import { getBookableDoctors } from '@/services/booking';
import { postWalkIn } from '@/services/staffClinic';
import { getApiErrorDetail } from '@/services/api';
import { todayYyyyMmDd } from '@/lib/dateLocal';
import StaffQueueSlotBoard from '@/components/staff/StaffQueueSlotBoard';

function getDatesAhead(count = 7) {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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

export default function AssignPatientView() {
  const navigate = useNavigate();
  const { clinicId } = useGlobalData();
  const slotCache = useRef({});

  const [doctors, setDoctors] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const dates = useMemo(() => getDatesAhead(7), []);
  const [dateIdx, setDateIdx] = useState(0);
  const selectedDate = dates[dateIdx]?.iso ?? todayYyyyMmDd();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [slotId, setSlotId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [optimistic, setOptimistic] = useState(null);

  useEffect(() => {
    if (!clinicId) {
      setDoctors([]);
      setLoadingDocs(false);
      return;
    }
    let c = false;
    (async () => {
      setLoadingDocs(true);
      try {
        const list = await getBookableDoctors(clinicId);
        if (c) return;
        const norm = Array.isArray(list) ? list : [];
        setDoctors(norm);
        if (norm[0]?.id) setDoctorId(String(norm[0].id));
      } catch (e) {
        if (!c) toast.error(getApiErrorDetail(e));
      } finally {
        if (!c) setLoadingDocs(false);
      }
    })();
    return () => {
      c = true;
    };
  }, [clinicId]);

  useEffect(() => {
    setDateIdx(0);
    setSlotId(null);
  }, [doctorId]);

  useEffect(() => {
    setSlotId(null);
  }, [dateIdx]);

  const selectedDoctorLabel = useMemo(() => {
    const d = doctors.find((x) => String(x.id) === String(doctorId));
    return d?.full_name || d?.name || 'Doctor';
  }, [doctors, doctorId]);

  const submit = async () => {
    const n = name.trim();
    const p = phone.trim();
    if (!n || !p) {
      toast.error('Name and phone required');
      return;
    }
    if (!doctorId || !slotId || !clinicId) {
      toast.error('Pick doctor and slot');
      return;
    }
    const digits = p.replace(/\D/g, '');
    if (digits.length < 10) {
      toast.error('Enter a valid phone (10+ digits)');
      return;
    }

    setOptimistic({
      patient_name: n,
      token_number: '…',
      doctor_name: selectedDoctorLabel,
      status: 'waiting',
    });
    setSubmitting(true);
    try {
      const res = await postWalkIn({
        patient_name: n,
        patient_phone: p,
        doctor_id: doctorId,
        date: selectedDate,
        slot_id: slotId,
      });
      setOptimistic({
        patient_name: n,
        token_number: res?.token_number ?? '?',
        doctor_name: selectedDoctorLabel,
        status: 'waiting',
      });
      toast.success(`Assigned · token #${res?.token_number ?? ''}`);
      setTimeout(() => navigate('/desk/queue'), 900);
    } catch (e) {
      setOptimistic(null);
      toast.error(getApiErrorDetail(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (!clinicId) {
    return <p className="text-slate-600">No clinic linked.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h2 className="text-2xl font-black text-slate-900">Assign walk-in</h2>

      {optimistic && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
          Adding {optimistic.patient_name} to queue · Token #{optimistic.token_number} · {optimistic.doctor_name}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block text-xs font-black uppercase text-slate-400">Doctor</label>
        <select
          value={doctorId}
          disabled={loadingDocs}
          onChange={(e) => setDoctorId(e.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
        >
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.full_name || d.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2">
        <div>
          <label className="block text-xs font-black uppercase text-slate-400">Patient name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-black uppercase text-slate-400">Phone</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-black uppercase text-slate-400">Day</p>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {dates.map((d, i) => (
            <button
              key={d.iso}
              type="button"
              onClick={() => setDateIdx(i)}
              className={`flex shrink-0 flex-col rounded-xl border px-3 py-2 text-center ${
                i === dateIdx ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <span className="text-[10px] font-bold opacity-80">{d.month}</span>
              <span className="text-lg font-black">{d.day}</span>
              <span className="text-[10px] font-bold opacity-80">{d.dow}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-black uppercase text-slate-400">Slot</p>
        {doctorId ? (
          <div className="mt-3">
            <StaffQueueSlotBoard
              doctorId={doctorId}
              queueDate={selectedDate}
              selectedSlotId={slotId}
              slotCacheRef={slotCache}
              onPick={(s) => setSlotId(s.id)}
            />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">Select a doctor</p>
        )}
      </div>

      <button
        type="button"
        disabled={submitting || !name.trim() || !phone.trim() || !slotId}
        onClick={() => void submit()}
        className="w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-black text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting ? 'Saving…' : 'Add to queue'}
      </button>
    </div>
  );
}
