import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ClinicFlowTopBar from '@/components/clinic/ClinicFlowTopBar';
import {
  Search,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { searchClinicsRequest, joinClinicRequest } from '@/services/clinicApi';
import { fetchUserProfile } from '@/services/userProfile';
import { getApiErrorDetail } from '@/lib/apiError';
import { applyProfileToSession, LS } from '@/lib/approvalPipeline';
import { geocodeClinicQuery, approximateCoordsFromSeed } from '@/lib/geocode';
import { ClinicMapPreview } from '@/components/maps/ClinicMap';
import { INDIA_OVERVIEW } from '@/components/maps/mapDefaults';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function JoinClinic() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [results, setResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedClinic, setSelectedClinic] = useState(null);
  const [days, setDays] = useState(() => new Set(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']));
  const [joining, setJoining] = useState(false);
  const [mapTarget, setMapTarget] = useState({
    center: INDIA_OVERVIEW.center,
    zoom: INDIA_OVERVIEW.zoom,
    marker: null,
    loading: false,
  });

  const appRole = localStorage.getItem(LS.user_role) || 'doctor';
  const isReceptionist = appRole === 'receptionist';

  useEffect(() => {
    const t = setTimeout(() => setDebounced(searchQuery.trim()), 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const runSearch = useCallback(async () => {
    setSearchLoading(true);
    try {
      const list = await searchClinicsRequest(debounced);
      setResults(Array.isArray(list) ? list : []);
    } catch (err) {
      setResults([]);
      toast.error(getApiErrorDetail(err, 'Clinic search failed. Is the API running?'));
    } finally {
      setSearchLoading(false);
    }
  }, [debounced]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const toggleDay = (d) => {
    setDays((prev) => {
      const n = new Set(prev);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });
  };

  const handleSendRequest = async () => {
    if (!selectedClinic || selectedClinic.id == null) {
      toast.error('Select a clinic first.');
      return;
    }
    if (!isReceptionist && days.size === 0) {
      toast.error('Choose at least one working day.');
      return;
    }
    setJoining(true);
    try {
      const clinicIdStr = String(selectedClinic.id);
      const payload = isReceptionist
        ? { clinic_id: clinicIdStr }
        : { clinic_id: clinicIdStr, working_days: [...days] };
      const joined = await joinClinicRequest(payload);
      let profile = await fetchUserProfile({ force: true });
      const clinicId =
        profile.clinic_id ?? joined?.id ?? (selectedClinic?.id != null ? String(selectedClinic.id) : null);
      if (clinicId != null) {
        profile = {
          ...profile,
          clinic_id: clinicId,
          is_clinic_approved: true,
          is_clinic_owner: !!profile.is_clinic_owner,
          role: profile.role || 'doctor',
        };
      }
      applyProfileToSession(profile);
      if (!isReceptionist) {
        localStorage.setItem(LS.user_role, profile.is_clinic_owner ? 'owner' : 'doctor');
      }
      const { invalidateAllPageNavCaches } = await import('@/lib/pageNavCache');
      invalidateAllPageNavCaches();
      window.dispatchEvent(new Event('sehatnxt-session'));
      toast.success('Request sent — the main doctor will activate your access.');
      navigate('/staff-pending', { replace: true });
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not join clinic.'));
    } finally {
      setJoining(false);
    }
  };

  const labelFor = (c) => {
    const name = c.name ?? c.clinic_name ?? 'Clinic';
    const city = c.city ?? '';
    const loc = c.address ?? c.location ?? '';
    return { name, city, loc, fees: c.fees ?? c.consultation_fee ?? c.fee };
  };

  const selectedLabel = selectedClinic ? labelFor(selectedClinic) : null;

  useEffect(() => {
    if (!selectedClinic) {
      setMapTarget({
        center: INDIA_OVERVIEW.center,
        zoom: INDIA_OVERVIEW.zoom,
        marker: null,
        loading: false,
      });
      return;
    }
    const { name, city, loc } = labelFor(selectedClinic);
    const seed = [name, city, loc].filter(Boolean).join('|');
    let cancelled = false;
    setMapTarget((prev) => ({ ...prev, loading: true }));
    (async () => {
      const q = [name, city, 'India'].filter(Boolean).join(', ');
      try {
        const g = await geocodeClinicQuery(q);
        if (cancelled) return;
        if (g && Number.isFinite(g.lat) && Number.isFinite(g.lng)) {
          setMapTarget({
            center: { lat: g.lat, lng: g.lng },
            zoom: 13,
            marker: { lat: g.lat, lng: g.lng },
            loading: false,
          });
          return;
        }
      } catch {
        /* CORS / network — fall back */
      }
      if (cancelled) return;
      const a = approximateCoordsFromSeed(seed);
      setMapTarget({
        center: { lat: a.lat, lng: a.lng },
        zoom: 9,
        marker: { lat: a.lat, lng: a.lng },
        loading: false,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedClinic]);

  return (
    <div className="min-h-screen bg-[#F9FAFB] px-4 py-10 font-jakarta md:px-10">
      <div className="mx-auto max-w-6xl">
        <ClinicFlowTopBar>
          {appRole === 'doctor' && (
            <Link to="/onboarding" className="text-sm font-bold text-[#2563eb] hover:underline">
              ← Clinic path
            </Link>
          )}
        </ClinicFlowTopBar>
      </div>
      <header className="mx-auto max-w-6xl">
        <div className="inline-flex items-center gap-2 rounded-2xl bg-blue-50 px-4 py-2 text-[10px] font-black uppercase tracking-[0.3em] text-blue-600">
          <ShieldCheck size={14} /> {isReceptionist ? 'Receptionist onboarding' : 'Platform verified'}
        </div>
        <p className="mt-6 text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Join existing facility</p>
        <h1 className="mt-2 text-5xl font-black italic tracking-tighter text-slate-950 md:text-6xl">Join a clinic</h1>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.25em] text-slate-500">
          Search via your API — no mock clinic list
        </p>
      </header>

      <div className="mx-auto mt-10 grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-6">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-300"
              aria-hidden
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by clinic name, city…"
              className="w-full rounded-[28px] border border-slate-100 bg-white py-4 pl-14 pr-6 text-sm font-semibold text-slate-800 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] outline-none placeholder:text-slate-400 focus:border-blue-200 focus:ring-2 focus:ring-blue-100"
            />
            {searchLoading && (
              <Loader2 className="absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-slate-400" />
            )}
          </div>

          <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
            {results.map((clinic) => {
              const { name, city, loc, fees } = labelFor(clinic);
              const active = selectedClinic?.id === clinic.id;
              return (
                <button
                  key={clinic.id}
                  type="button"
                  onClick={() => setSelectedClinic(clinic)}
                  className={`w-full rounded-[48px] border-2 p-8 text-left transition-all ${
                    active
                      ? 'border-[#2563eb] bg-blue-50/40 shadow-xl shadow-blue-100/40'
                      : 'border-slate-100 bg-white shadow-sm hover:border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 space-y-2">
                      <h3 className="text-xl font-black italic tracking-tight text-slate-900">{name}</h3>
                      <div className="flex items-center gap-2 text-slate-500">
                        <MapPin size={16} />
                        <span className="truncate text-[10px] font-black uppercase tracking-widest">
                          {[city, loc].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </div>
                    </div>
                    {fees != null && (
                      <div className="text-right">
                        <p className="text-[10px] font-black uppercase tracking-widest text-blue-500">Fee</p>
                        <p className="text-lg font-black italic text-slate-800">{String(fees)}</p>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
            {!searchLoading && results.length === 0 && (
              <p className="py-12 text-center text-sm font-semibold text-slate-400">
                No clinics returned. Ensure the backend implements GET /api/v1/clinics/search
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-8">
          <div className="relative overflow-hidden rounded-[40px] border border-slate-100 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)]">
            <ClinicMapPreview
              key={selectedClinic?.id ?? 'browse'}
              center={mapTarget.center}
              zoom={mapTarget.zoom}
              marker={mapTarget.marker}
              height={selectedClinic ? 260 : 320}
            >
              <div className="pointer-events-none absolute inset-0 z-[1001] flex flex-col justify-between bg-gradient-to-t from-slate-900/45 via-transparent to-transparent p-5">
                <div />
                <div className="rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
                  {selectedClinic && selectedLabel ? (
                    <>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-600">Selected</p>
                      <p className="mt-1 font-black italic text-slate-900">{selectedLabel.name}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                        {[selectedLabel.city, selectedLabel.loc].filter(Boolean).join(' · ') || 'Location from search'}
                      </p>
                      <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        Map pin is approximate (Google Geocoding or fallback) until the API returns coordinates.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Browse</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">Pick a clinic on the left to zoom the map</p>
                    </>
                  )}
                </div>
              </div>
              {mapTarget.loading && (
                <div className="absolute inset-0 z-[1002] flex items-center justify-center bg-white/60 backdrop-blur-[2px]">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              )}
            </ClinicMapPreview>
          </div>

          {selectedClinic ? (
            <div className="space-y-10 rounded-[48px] border border-slate-100 bg-white p-8 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.06)] md:p-12">
              {!isReceptionist && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500">Working days</p>
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {DAYS.map((day) => (
                      <label
                        key={day}
                        className="flex cursor-pointer flex-col items-center gap-2 rounded-[24px] border border-slate-100 bg-slate-50/80 p-4 transition-colors hover:border-blue-100 hover:bg-blue-50/50"
                      >
                        <input
                          type="checkbox"
                          checked={days.has(day)}
                          onChange={() => toggleDay(day)}
                          className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{day.slice(0, 3)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 pt-8">
                <button
                  type="button"
                  onClick={handleSendRequest}
                  disabled={joining}
                  className="flex w-full items-center justify-center gap-3 rounded-[28px] bg-[#2563eb] py-5 text-base font-black text-white shadow-xl shadow-blue-200/50 transition-all hover:bg-blue-700 disabled:opacity-60"
                >
                  {joining ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <>
                      {isReceptionist ? 'Send join request' : 'Apply to join clinic'} <ArrowRight size={22} />
                    </>
                  )}
                </button>
                {!isReceptionist && (
                  <p className="mt-6 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    POST /api/v1/clinics/join · linked staff go to the dashboard
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[32px] border border-dashed border-slate-200 bg-slate-50/80 px-6 py-8 text-center lg:px-10">
              <p className="text-sm font-semibold text-slate-500">
                Select a clinic from the list to preview it on the map and set your weekly availability.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
