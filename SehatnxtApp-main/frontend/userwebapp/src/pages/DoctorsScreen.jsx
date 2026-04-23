import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import SpecialtyGrid from '../components/SpecialtyGrid';
import { useAuth } from '../context/AuthContext';
import { bookableDoctorFromBrowse, clinicSummaryFromBrowse, fetchBrowseDoctors } from '../services/booking';
import { getApiErrorDetail, isAxiosNetworkError } from '../services/api';
import { Search, Loader2, User, Phone, CheckCircle, Stethoscope } from 'lucide-react';

const DoctorsScreen = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const state = routeLocation.state || {};
  const { locationQuery, userLocation } = useAuth();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [searchQuery, setSearchQuery] = useState(state.initialSearch || '');
  const [debouncedSearch, setDebouncedSearch] = useState(state.initialSearch || '');
  const [selectedSpecialty, setSelectedSpecialty] = useState(state.initialSpecialty || 'All');
  const [doctorsError, setDoctorsError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    setDoctorsError(null);
    try {
      const spec = selectedSpecialty === 'All' ? '' : selectedSpecialty;
      const list = await fetchBrowseDoctors(debouncedSearch, spec, {
        location: locationQuery,
        lat: userLocation?.latitude,
        lng: userLocation?.longitude,
      });
      setDoctors(list.filter((d) => d.is_verified !== false));
    } catch (e) {
      setDoctors([]);
      let detail = isAxiosNetworkError(e)
        ? `Cannot reach the API (no connection).`
        : getApiErrorDetail(e) || 'Could not load doctors.';
      setDoctorsError(detail);
    } finally {
      setLoadingDoctors(false);
    }
  }, [debouncedSearch, selectedSpecialty, locationQuery, userLocation?.latitude, userLocation?.longitude]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const sortedDoctors = useMemo(() => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    return [...doctors].sort((a, b) => {
      const wa = Array.isArray(a.working_days) ? a.working_days.map((d) => d.toLowerCase()) : [];
      const wb = Array.isArray(b.working_days) ? b.working_days.map((d) => d.toLowerCase()) : [];
      const aToday = wa.some((day) => day.startsWith(today.slice(0, 3)));
      const bToday = wb.some((day) => day.startsWith(today.slice(0, 3)));
      return Number(bToday) - Number(aToday);
    });
  }, [doctors]);

  return (
    <div className="flex flex-col bg-[#F0F2F5] min-h-screen pb-24">
      {/* Reused App Header Component */}
      <Header />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-4 w-full">

        {!!doctorsError && (
          <div className="mx-4 mb-2 p-3.5 rounded-2xl bg-red-50 border border-red-200">
            <p className="text-red-800 text-[13px] font-semibold">{doctorsError}</p>
            <div className="mt-2.5 flex flex-row items-center gap-3">
              <button onClick={loadDoctors} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-[13px] font-bold">Try again</button>
              <button onClick={() => setDoctorsError(null)} className="px-3.5 py-2 bg-slate-200 text-slate-600 rounded-xl text-[13px] font-bold">Dismiss</button>
            </div>
          </div>
        )}

        {/* Global SpecialtyGrid imported as DOM element */}
        <SpecialtyGrid
          selected={selectedSpecialty}
          onSelect={setSelectedSpecialty}
          nameFilter={debouncedSearch}
        />

        {loadingDoctors && (
          <div className="flex justify-center my-4">
            <Loader2 className="animate-spin text-blue-500" size={32} />
          </div>
        )}

        {!loadingDoctors && sortedDoctors.length === 0 && (
          <div className="p-12 flex flex-col items-center">
            <Stethoscope size={50} className="text-slate-300" />
            <p className="text-slate-400 text-center mt-3 text-[15px] font-medium leading-relaxed">
              {doctorsError ? 'Could not load doctors.' : 'No doctors match your search or specialty. Try another filter.'}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 mt-4">
          {sortedDoctors.map((item) => (
            <div key={item.id} className="bg-white p-5 rounded-[24px] shadow-[0px_2px_12px_rgba(0,0,0,0.04)] border border-slate-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex flex-row mb-4">
                <div className="w-[100px] h-[100px] rounded-full bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                  <User size={44} className="text-slate-300" />
                </div>
                <div className="flex-1 ml-4 pt-1">
                  <h2 className="text-[20px] font-bold text-slate-700 leading-tight">{item.full_name}</h2>
                  <p className="text-[15px] text-slate-500 mt-1 font-medium">{item.specialization}</p>
                  <p className="text-[14px] text-slate-600 mt-1 font-semibold block overflow-hidden text-ellipsis whitespace-nowrap max-w-[180px]">
                    {item.qualification || '—'}
                  </p>
                  <p className="text-[14px] text-slate-500 mt-0.5">{item.experience_years} years experience</p>
                  <div className="bg-[#102210] self-start px-2 py-0.5 rounded mt-2 inline-flex">
                    <span className="text-white text-[10px] font-bold uppercase tracking-wide">Verified on SehatNxt</span>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <p className="text-[14px] text-slate-800 font-medium">
                  {item.clinic?.name ?? 'Clinic'}
                  {item.clinic?.city ? ` · ${item.clinic.city}` : ''}
                </p>
              </div>

              <div className="flex flex-row gap-2.5">
                <button className="flex-1 h-12 rounded-xl border-[1.5px] border-blue-500 flex flex-row items-center justify-center hover:bg-blue-50 transition active:scale-95">
                  <Phone size={18} className="text-blue-500" />
                  <span className="text-blue-500 font-bold text-[15px] ml-1.5">Contact</span>
                </button>
                <button
                  onClick={() => navigate('/doctor/' + item.id, {
                    state: {
                      doctor: bookableDoctorFromBrowse(item),
                      clinic: clinicSummaryFromBrowse(item)
                    }
                  })}
                  className="flex-1 h-12 rounded-xl bg-blue-500 flex items-center justify-center hover:bg-blue-600 transition active:scale-95"
                >
                  <span className="text-white font-bold text-[15px]">Book Now</span>
                </button>
              </div>
            </div>
          ))}
        </div>

      </main>
    </div>
  );
};

export default DoctorsScreen;
