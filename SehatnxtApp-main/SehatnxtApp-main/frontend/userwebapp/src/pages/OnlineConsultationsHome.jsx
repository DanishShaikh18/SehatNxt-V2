import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import DoctorHomeCard from '../components/DoctorHomeCard';
import { fetchBrowseDoctors } from '../services/booking';
import apiService, { getApiErrorDetail } from '../services/api';
import { Loader2, Search, Video, Calendar, ArrowRight, Stethoscope } from 'lucide-react';

export default function OnlineConsultationsHome() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Load doctors and filter those who have active unbooked slots
  const loadDoctorsAndSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch all browsable verified doctors
      const allDoctors = await fetchBrowseDoctors();
      const verifiedDoctors = allDoctors.filter(d => d.is_verified !== false);

      // 2. Fetch slots for each doctor and filter
      const doctorsWithAvailableSlots = [];
      
      await Promise.all(
        verifiedDoctors.map(async (doc) => {
          try {
            const res = await apiService.get(`/online-slots/${doc.id}`);
            const slots = Array.isArray(res) ? res : res.data || [];
            
            // Check if there is at least one active slot that is not booked
            const hasAvailable = slots.some(slot => slot.is_active !== false && !slot.is_booked);
            if (hasAvailable) {
              doctorsWithAvailableSlots.push(doc);
            }
          } catch (slotErr) {
            console.error(`Failed to fetch slots for doctor ${doc.id}:`, slotErr);
          }
        })
      );

      setDoctors(doctorsWithAvailableSlots);
    } catch (err) {
      console.error('Error fetching online consultation doctors:', err);
      setError(getApiErrorDetail(err) || 'Could not load doctors with online consultations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctorsAndSlots();
  }, [loadDoctorsAndSlots]);

  // Filter list by search query (name or specialization)
  const filteredDoctors = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return doctors;
    return doctors.filter(
      (doc) =>
        doc.full_name?.toLowerCase().includes(q) ||
        doc.specialization?.toLowerCase().includes(q)
    );
  }, [doctors, searchQuery]);

  return (
    <div className="flex flex-col bg-[#F8FAFC] min-h-screen pb-24 font-sans">
      <Header />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 w-full">
        
        {/* virtual care banner / hero */}
        <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 rounded-[32px] p-6 md:p-8 text-white shadow-xl mb-8">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 bottom-0 w-48 h-48 bg-blue-400/20 rounded-full blur-2xl pointer-events-none" />
          
          <div className="relative max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-[11px] font-bold tracking-widest uppercase">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Virtual Care Available
            </div>
            
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              Online Video Consultations
            </h1>
            
            <p className="text-sm md:text-base text-blue-100 font-medium max-w-xl leading-relaxed">
              Book instant virtual slots and connect face-to-face with verified specialists from the comfort of your home. Powered by secure HD video streaming.
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/my-online-appointments')}
                className="px-5 py-3 rounded-2xl bg-white text-blue-700 hover:bg-slate-50 transition active:scale-[0.98] font-bold text-sm shadow-md flex items-center gap-2"
              >
                <Video size={16} />
                My Virtual Bookings
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Search and stats bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Available Online Doctors</h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              {filteredDoctors.length} doctors currently have open video consultation slots
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or specialty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-sm font-semibold text-slate-700 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition"
            />
          </div>
        </div>

        {/* Error handling */}
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-red-800">Unable to load active consultations</h4>
              <p className="text-xs text-red-600 font-medium mt-0.5">{error}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={loadDoctorsAndSlots}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[13px] font-bold transition shadow-sm"
              >
                Retry
              </button>
              <button
                onClick={() => setError(null)}
                className="px-3.5 py-2 bg-slate-200 text-slate-600 rounded-xl text-[13px] font-bold hover:bg-slate-350 transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Main Loading state */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center">
            <Loader2 className="h-10 w-10 text-blue-600 animate-spin mb-4" />
            <p className="text-sm font-bold text-slate-500">Checking doctor availabilities...</p>
          </div>
        ) : filteredDoctors.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-center bg-white border border-slate-100 rounded-[32px] p-8 shadow-sm">
            <div className="p-4 rounded-full bg-slate-50 text-slate-400 mb-4">
              <Stethoscope size={40} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-bold text-slate-800">No Online Slots Available</h3>
            <p className="text-sm text-slate-500 max-w-sm mt-1 leading-relaxed">
              {searchQuery
                ? 'No online doctors matched your search parameters. Try adjusting your query.'
                : 'There are currently no active virtual consultation slots scheduled by our doctors. Please check back later!'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-4 px-4 py-2 bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold text-xs rounded-xl transition"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          /* Doctors Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDoctors.map((doctor) => (
              <DoctorHomeCard
                key={doctor.id}
                doctor={doctor}
                onPress={() => navigate(`/online-consultations/${doctor.id}`, { state: { doctor } })}
              />
            ))}
          </div>
        )}

      </main>
    </div>
  );
}
