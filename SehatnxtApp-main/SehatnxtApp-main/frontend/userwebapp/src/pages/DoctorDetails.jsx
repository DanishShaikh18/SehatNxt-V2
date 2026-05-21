import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  MapPin,
  Navigation,
  Calendar,
  Clock,
  ShieldCheck,
  CheckCircle,
  User as UserIcon,
  Video,
} from 'lucide-react';
import {
  bookableDoctorFromBrowse,
  clinicSummaryFromBrowse,
  fetchPublicDoctorById,
  getClinicById,
} from '../services/booking';
import apiService, { API_ROOT } from '../services/api';
import Header from '../components/Header';

function formatDailySchedule(raw) {
  if (raw == null) return 'See clinic for hours';
  let value = raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return 'See clinic for hours';
    try {
      value = JSON.parse(t);
    } catch {
      return t;
    }
  }
  if (!Array.isArray(value) || value.length === 0) return 'See clinic for hours';
  const lines = [];
  for (const r of value) {
    if (!r || typeof r !== 'object') continue;
    const day = typeof r.day === 'string' ? r.day.trim() : '';
    const start = typeof r.start_time === 'string' ? r.start_time.trim() : '';
    const end = typeof r.end_time === 'string' ? r.end_time.trim() : '';
    if (day && (start || end)) {
      lines.push(`${day}: ${start}${start && end ? ' – ' : ''}${end}`);
    } else if (day) {
      lines.push(day);
    } else if (start || end) {
      lines.push(`${start}${start && end ? ' – ' : ''}${end}`);
    }
  }
  return lines.length > 0 ? lines.join('\n') : 'See clinic for hours';
}

const DoctorDetailsScreen = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { id: routeDoctorId } = useParams();
  const state = routeLocation.state || {};

  const id = routeDoctorId != null ? String(routeDoctorId).trim() : '';
  const doctorFromNav =
    state.doctor && id && String(state.doctor.id) === id ? state.doctor : null;
  const clinicFromNav = doctorFromNav ? (state.clinic ?? null) : null;

  const [fetchedDoctor, setFetchedDoctor] = useState(null);
  const [fetchedClinic, setFetchedClinic] = useState(null);
  const [loadingDoctor, setLoadingDoctor] = useState(false);
  const [doctorLoadError, setDoctorLoadError] = useState(null);

  const doctor = doctorFromNav ?? fetchedDoctor;
  const clinic = clinicFromNav ?? fetchedClinic;

  const [clinicDetails, setClinicDetails] = useState(null);
  const [loadingClinic, setLoadingClinic] = useState(false);

  useEffect(() => {
    if (!id) {
      const t = window.setTimeout(() => {
        setFetchedDoctor(null);
        setFetchedClinic(null);
        setDoctorLoadError(null);
        setLoadingDoctor(false);
      }, 0);
      return () => window.clearTimeout(t);
    }
    if (doctorFromNav) {
      const t = window.setTimeout(() => {
        setFetchedDoctor(null);
        setFetchedClinic(null);
        setDoctorLoadError(null);
        setLoadingDoctor(false);
      }, 0);
      return () => window.clearTimeout(t);
    }
    let active = true;
    const t0 = window.setTimeout(() => {
      setLoadingDoctor(true);
      setDoctorLoadError(null);
    }, 0);
    (async () => {
      try {
        const row = await fetchPublicDoctorById(id);
        if (!active) return;
        setFetchedDoctor(bookableDoctorFromBrowse(row));
        setFetchedClinic(clinicSummaryFromBrowse(row));
      } catch (e) {
        if (import.meta.env.DEV) {
          console.warn(
            '[DoctorDetails] GET failed — URL:',
            `${API_ROOT}/api/v1/doctors/${encodeURIComponent(id)}`,
            e
          );
        }
        if (active) {
          setFetchedDoctor(null);
          setFetchedClinic(null);
          setDoctorLoadError('Could not load this doctor. Check the API or try again.');
        }
      } finally {
        if (active) setLoadingDoctor(false);
      }
    })();
    return () => {
      active = false;
      window.clearTimeout(t0);
    };
  }, [id, doctorFromNav]);

  const [hasOnlineSlots, setHasOnlineSlots] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      try {
        const slots = await apiService.get(`/online-slots/${id}`);
        const list = Array.isArray(slots) ? slots : [];
        const hasActive = list.some(s => s.is_active !== false && !s.is_booked);
        if (active) setHasOnlineSlots(hasActive);
      } catch (err) {
        console.warn('Failed to load slots status:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!doctor || !doctor.clinic_id) return;
    let active = true;
    (async () => {
      setLoadingClinic(true);
      try {
        const liveClinic = await getClinicById(doctor.clinic_id);
        if (active) setClinicDetails(liveClinic);
      } catch (e) {
        console.warn('Clinic detail load failed', e);
      } finally {
        if (active) setLoadingClinic(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [doctor]);

  if (loadingDoctor) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50 p-6 pt-12 items-center justify-center">
        <p className="text-slate-600 font-semibold">Loading doctor…</p>
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50 p-6 pt-12">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 p-2 bg-white rounded-full w-10 shadow-sm"
        >
          <ChevronLeft size={24} className="text-slate-800" />
        </button>
        <h1 className="text-xl font-bold text-slate-800">Doctor not found</h1>
        <p className="text-slate-500 mt-2">
          {doctorLoadError ||
            'Go back to Home or Doctors and pick a doctor. Open the browser console to see the exact API URL if this persists.'}
        </p>
      </div>
    );
  }

  const workingDays = Array.isArray(doctor.working_days) && doctor.working_days.length > 0
    ? doctor.working_days.join(', ') : '—';
  const scheduleHint = formatDailySchedule(doctor.daily_schedule);
  const scheduleLines = scheduleHint.split('\n').map((s) => s.trim()).filter(Boolean);
  const about = `${doctor.full_name} is a ${doctor.specialization} with ${doctor.qualification}. ${doctor.experience_years}+ years experience.`;
  const ratingDisplay =
    doctor.rating != null && doctor.rating !== ''
      ? String(doctor.rating)
      : doctor.avg_rating != null && doctor.avg_rating !== ''
        ? String(doctor.avg_rating)
        : '—';
  
  const clinicLabel = clinicDetails?.name || clinic?.name || 'Clinic';
  const streetFromApi = (clinicDetails?.address ?? clinic?.address ?? '').trim();
  const cityStatePin = [clinicDetails?.city ?? clinic?.city, clinicDetails?.state ?? clinic?.state, clinicDetails?.pincode ?? clinic?.pincode]
    .filter(Boolean).join(', ');
  const clinicAddressDisplay = streetFromApi && cityStatePin
      ? `${streetFromApi}, ${cityStatePin}`
      : streetFromApi || cityStatePin || 'Address unavailable';

  const openMaps = () => {
    const lat = clinicDetails?.latitude || clinic?.latitude;
    const lng = clinicDetails?.longitude || clinic?.longitude;
    if (lat && lng) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
    } else {
      alert("Location coordinates not available.");
    }
  };

  const goBook = () =>
    navigate('/book/' + doctor.id, {
      state: {
        doctorId: doctor.id,
        doctorName: doctor.full_name,
        specialty: doctor.specialization,
      },
    });

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 relative pb-36 md:pb-8">
      <Header
        variant="compact"
        title="Doctor profile"
        subtitle="Consultation details"
        showBack
      />

      <div className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-20 lg:px-40 pt-4 md:pt-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 lg:gap-10 pb-6 md:pb-10">
          {/* Left: sticky profile card (1/3) */}
          <aside className="md:col-span-4 lg:col-span-4 md:self-start md:sticky md:top-6">
            <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden">
              <div className="flex flex-col items-center pt-6 pb-4 px-4 md:pt-8 md:pb-5 md:px-6">
                <div className="relative">
                  <div className="w-[100px] h-[100px] md:w-[120px] md:h-[120px] rounded-full border-4 border-slate-50 bg-slate-100 flex flex-col items-center justify-center">
                    <UserIcon className="w-[52px] h-[52px] md:w-14 md:h-14 text-slate-400" strokeWidth={1.5} />
                  </div>
                  <div className="absolute bottom-1 right-1 bg-blue-500 w-7 h-7 rounded-full border-[3px] border-white flex items-center justify-center shadow-sm">
                    <ShieldCheck size={14} color="white" />
                  </div>
                </div>

                <h2 className="text-xl md:text-3xl font-extrabold text-slate-900 mt-4 text-center leading-tight px-1">
                  {doctor.full_name}
                </h2>
                <p className="text-sm md:text-base font-semibold text-blue-500 mt-1.5 text-center">
                  {doctor.specialization}
                </p>

                <div className="bg-slate-100 px-3 py-1.5 rounded-lg mt-2 max-w-full">
                  <span className="text-xs md:text-sm font-semibold text-slate-500 text-center block">
                    {doctor.qualification}
                  </span>
                </div>

                <div className="flex flex-row items-center bg-green-50 px-3 py-1.5 rounded-full mt-4 border border-green-100 max-w-full">
                  <CheckCircle size={14} className="text-green-600 shrink-0" />
                  <span className="text-[10px] md:text-xs font-bold text-green-800 ml-1.5 truncate">
                    Verified doctor
                  </span>
                </div>

                {hasOnlineSlots && (
                  <div className="flex flex-row items-center bg-blue-50 px-3 py-1.5 rounded-full mt-2 border border-blue-100 max-w-full">
                    <Video size={14} className="text-blue-600 shrink-0 animate-pulse" />
                    <span className="text-[10px] md:text-xs font-bold text-blue-800 ml-1.5 truncate">
                      Available for Online Consultation
                    </span>
                  </div>
                )}
              </div>

              {/* Stats — row with breathing room on mobile */}
              <div className="flex flex-row items-stretch px-3 py-4 md:px-5 md:py-5 gap-1 sm:gap-2 border-t border-slate-100 bg-slate-50/80">
                <div className="flex-1 min-w-0 flex flex-col items-center justify-center px-1.5 py-2 rounded-xl bg-white/90 border border-slate-100/80">
                  <span className="text-sm sm:text-base font-extrabold text-slate-800 tabular-nums">
                    {doctor.experience_years} Yrs
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-0.5 text-center">
                    Exp.
                  </span>
                </div>
                <div className="flex-1 min-w-0 flex flex-col items-center justify-center px-1.5 py-2 rounded-xl bg-white/90 border border-slate-100/80">
                  <span className="text-sm sm:text-base font-extrabold text-slate-800 tabular-nums">
                    {doctor.avg_consultation_time} min
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-0.5 text-center">
                    Avg. time
                  </span>
                </div>
                <div className="flex-1 min-w-0 flex flex-col items-center justify-center px-1.5 py-2 rounded-xl bg-white/90 border border-slate-100/80">
                  <span className="text-sm sm:text-base font-extrabold text-slate-800 tabular-nums">
                    {ratingDisplay}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-0.5 text-center">
                    Rating
                  </span>
                </div>
              </div>

              {/* Desktop / tablet book CTA */}
              <div className="hidden md:block p-4 md:p-5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={goBook}
                  className="w-auto min-w-[200px] mx-auto block bg-blue-500 hover:bg-blue-600 text-white px-8 py-3.5 rounded-2xl shadow-md font-extrabold text-[15px] transition active:scale-[0.98]"
                >
                  Book Appointment
                </button>
              </div>
            </div>
          </aside>

          {/* Right: schedule, about, clinic (2/3) */}
          <div className="md:col-span-8 lg:col-span-8 space-y-6 md:space-y-8">
            <section>
              <h3 className="text-base md:text-lg font-extrabold text-slate-800 mb-3">
                Working Schedule
              </h3>
              <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-100 shadow-sm">
                <div className="flex flex-row items-center mb-3 md:mb-4">
                  <Calendar size={18} className="text-slate-500 shrink-0 md:w-5 md:h-5" />
                  <span className="text-sm md:text-base text-slate-600 font-medium ml-2.5">
                    {workingDays}
                  </span>
                </div>

                {/* Mobile: simple list */}
                <div className="md:hidden flex flex-row items-start gap-2">
                  <Clock size={18} className="text-slate-500 shrink-0 mt-0.5" />
                  <ul className="text-sm text-slate-600 font-medium space-y-2 flex-1 min-w-0">
                    {scheduleLines.length > 0 ? (
                      scheduleLines.map((line) => (
                        <li key={line} className="leading-snug border-b border-slate-100 last:border-0 pb-2 last:pb-0">
                          {line}
                        </li>
                      ))
                    ) : (
                      <li className="whitespace-pre-line">{scheduleHint}</li>
                    )}
                  </ul>
                </div>

                {/* md+: table-like grid */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="py-3 px-4 font-extrabold text-slate-700">Day / slot</th>
                        <th className="py-3 px-4 font-extrabold text-slate-700">Hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scheduleLines.length > 0 ? (
                        scheduleLines.map((line) => {
                          const colon = line.indexOf(':');
                          const dayPart = colon >= 0 ? line.slice(0, colon).trim() : line;
                          const timePart = colon >= 0 ? line.slice(colon + 1).trim() : '—';
                          return (
                            <tr
                              key={line}
                              className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80"
                            >
                              <td className="py-3 px-4 font-semibold text-slate-800 align-top">
                                {dayPart}
                              </td>
                              <td className="py-3 px-4 text-slate-600 align-top">{timePart}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={2} className="py-3 px-4 text-slate-600 whitespace-pre-line">
                            {scheduleHint}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section>
              <h3 className="text-base md:text-lg font-extrabold text-slate-800 mb-2 md:mb-3">
                About Doctor
              </h3>
              <p className="text-sm md:text-base text-slate-500 leading-relaxed">{about}</p>
            </section>

            <section>
              <h3 className="text-base md:text-lg font-extrabold text-slate-800">
                Consulting At
              </h3>
              <p className="text-xs md:text-sm font-semibold text-slate-400 mt-0.5 mb-3">
                Clinic information
              </p>

              <div className="bg-white rounded-2xl md:rounded-3xl border border-slate-200 p-4 md:p-5 mb-3 shadow-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  Consulting at
                </p>
                <h4 className="text-[15px] md:text-lg font-extrabold text-slate-900 mt-1">
                  {clinicLabel}
                </h4>
                <p className="text-[13px] md:text-sm text-slate-600 mt-1 leading-snug">
                  {clinicAddressDisplay}
                </p>
              </div>

              {loadingClinic ? (
                <div className="w-full h-[140px] md:h-[180px] rounded-2xl border border-slate-200 bg-white flex items-center justify-center">
                  <span className="text-[13px] md:text-sm font-semibold text-slate-500">
                    Loading clinic location...
                  </span>
                </div>
              ) : clinicDetails?.latitude || clinic?.latitude ? (
                <div className="relative w-full h-[200px] md:h-[240px] rounded-2xl md:rounded-3xl border border-slate-200 overflow-hidden bg-slate-200">
                  <img
                    src={`https://placehold.co/600x400/F1F5F9/94A3B8?text=Map+View\n${clinicDetails?.latitude || clinic?.latitude},${clinicDetails?.longitude || clinic?.longitude}`}
                    alt="Map"
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                    <MapPin size={32} className="text-blue-600 fill-blue-100" />
                  </div>
                </div>
              ) : (
                <div className="w-full h-[140px] rounded-2xl border border-slate-200 bg-white flex items-center justify-center">
                  <span className="text-[13px] font-semibold text-slate-500">
                    Map coordinates missing
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={openMaps}
                className="mt-3 w-full md:w-auto md:min-w-[200px] bg-blue-600 hover:bg-blue-700 transition h-12 rounded-2xl md:rounded-[48px] flex flex-row items-center justify-center shadow-md active:scale-[0.98] px-6"
              >
                <Navigation size={18} color="white" />
                <span className="text-white font-extrabold text-[15px] ml-2">Open in Maps</span>
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* Mobile-only sticky footer — fixed bottom-0 z-50 */}
      <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white border-t border-slate-100 shadow-[0_-4px_12px_rgba(15,23,42,0.08)] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto flex flex-col gap-3">
          <div className="flex flex-row justify-between items-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                Consultation
              </p>
              <p className="text-base font-extrabold text-slate-800">As per clinic</p>
            </div>
          </div>
          <button
            type="button"
            onClick={goBook}
            className="w-full bg-blue-500 hover:bg-blue-600 text-white py-3.5 rounded-2xl shadow-md font-extrabold text-[15px] transition active:scale-[0.98]"
          >
            Book Appointment
          </button>
        </div>
      </div>
    </div>
  );
};

export default DoctorDetailsScreen;
