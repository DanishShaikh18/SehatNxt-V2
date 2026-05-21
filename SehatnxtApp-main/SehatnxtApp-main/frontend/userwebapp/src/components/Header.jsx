import React, { useState, useEffect } from 'react';
import { Search, ChevronDown, MapPin, X, Loader2, Menu, Home, Calendar, User, ShieldCheck, FlaskConical, Pill, ArrowLeft, LifeBuoy, Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchBrowseDoctors, bookableDoctorFromBrowse, clinicSummaryFromBrowse } from '../services/booking';
import LocationPickerModal from './LocationModal';

// Sidebar Link Component
const SidebarItem = ({ icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl hover:bg-blue-50 active:bg-blue-100 transition-colors text-left group"
  >
    <div className="text-[#4F8CFF] opacity-90 group-hover:opacity-100 transition-opacity">
      {icon}
    </div>
    <span className="text-[16px] font-bold text-slate-700 group-hover:text-[#4F8CFF]">{label}</span>
  </button>
);

const Header = ({ variant = 'home', title = '', subtitle = '', showBack = false, onBack = null }) => {
  const navigate = useNavigate();
  const {
    locationLabel,
    locationPermissionDenied,
    locationQuery,
    userLocation,
    setManualLocation,
    clearLocationFilter,
    syncUserLocationFromDevice,
  } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doctorResults, setDoctorResults] = useState([]);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  
  // Navigation Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const isHomeVariant = variant === 'home';
  
  // Home header: scroll only swaps colors — never hide the location row on scroll, so
  // header height stays fixed and scroll position cannot “bounce” (shake).
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!isHomeVariant) return;
    const ENTER = 48;
    const EXIT = 12;
    let raf = 0;
    const applyScrollState = () => {
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > EXIT : y > ENTER));
    };
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        applyScrollState();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    applyScrollState();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [isHomeVariant]);

  const locationLine = locationPermissionDenied
    ? 'HOME — Turn on location'
    : `HOME — ${locationLabel}`;

  useEffect(() => {
    if (!isHomeVariant || !isFocused || searchQuery.trim().length < 2) {
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      (async () => {
        setLoading(true);
        try {
          const list = await fetchBrowseDoctors(searchQuery, '', {
            location: locationQuery,
            lat: userLocation?.latitude,
            lng: userLocation?.longitude,
          });
          if (!cancelled) setDoctorResults(list.slice(0, 8));
        } catch {
          if (!cancelled) setDoctorResults([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [isHomeVariant, isFocused, searchQuery, locationQuery, userLocation?.latitude, userLocation?.longitude]);

  const handleSearchChange = (e) => {
    const t = e.target.value;
    setSearchQuery(t);
    if (t.trim().length < 2) {
      setDoctorResults([]);
      setLoading(false);
    }
  };

  const handleSelectDoctor = (item) => {
    setSearchQuery('');
    setIsFocused(false);
    setDoctorResults([]);
    navigate(`/doctor/${item.id}`, {
      state: {
        doctor: bookableDoctorFromBrowse(item),
        clinic: clinicSummaryFromBrowse(item),
      }
    });
  };

  return (
    <>
      {isHomeVariant ? (
        <div
          className={`sticky top-0 left-0 right-0 z-40 pt-4 px-4 pb-3 transition-[background-color,box-shadow] duration-200 ease-out ${
            scrolled || isFocused ? 'bg-white shadow-sm' : 'bg-[#4F8CFF]'
          }`}
        >
          {!isFocused && (
            <div className="flex flex-row items-center justify-between mb-3 min-h-[52px]">
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="flex-1 flex flex-col items-start bg-transparent border-none text-left cursor-pointer group shrink min-w-0"
              >
                <span
                  className={`text-[12px] font-semibold transition-colors ${
                    scrolled ? 'text-slate-500 group-hover:text-slate-700' : 'text-white/90 group-hover:text-white'
                  }`}
                >
                  SehatNxt in
                </span>
                <div className="flex flex-row items-center mt-1 w-full min-w-0">
                  <span
                    className={`text-lg font-bold mr-1 truncate min-w-0 block transition-colors ${
                      scrolled ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {locationLine}
                  </span>
                  <ChevronDown size={16} className={`shrink-0 transition-colors ${scrolled ? 'text-slate-600' : 'text-white'}`} />
                </div>
              </button>

              <button
                onClick={() => setIsSidebarOpen(true)}
                className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors shrink-0 outline-none ${
                  scrolled
                    ? 'text-slate-800 hover:bg-slate-100 active:bg-slate-200'
                    : 'text-white hover:bg-white/20 active:bg-white/30'
                }`}
                aria-label="Open menu"
              >
                <Menu size={24} strokeWidth={2.5} />
              </button>
            </div>
          )}

          <div className="relative flex flex-col w-full mx-auto">
            <div className={`flex items-center rounded-xl px-3 h-12 shadow-sm transition-shadow ${isFocused ? 'bg-white border border-[#4F8CFF]' : 'bg-white border border-transparent'}`}>
              <Search size={20} className={isFocused ? 'text-[#4F8CFF]' : 'text-slate-500'} />
              <input
                type="text"
                className="flex-1 outline-none border-none bg-transparent h-full px-3 text-[15px] text-slate-800 placeholder:text-slate-400"
                placeholder="Search Doctors, Specialties..."
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => setIsFocused(true)}
              />
              {isFocused && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setDoctorResults([]);
                    setIsFocused(false);
                  }}
                  className="text-slate-500 font-bold text-sm bg-transparent border-none hover:text-slate-800 transition"
                >
                  Cancel
                </button>
              )}
            </div>

            {isFocused && searchQuery.trim().length > 0 && (
              <div className="absolute top-[56px] left-0 right-0 bg-white rounded-xl py-2 max-h-[50vh] overflow-y-auto shadow-xl border border-slate-100 z-50">
                {searchQuery.trim().length < 2 ? (
                  <div className="p-4 text-center text-slate-400 text-sm">
                    Type at least 2 characters to search doctors.
                  </div>
                ) : loading ? (
                  <div className="flex justify-center my-4">
                    <Loader2 size={24} className="text-[#4F8CFF] animate-spin" />
                  </div>
                ) : doctorResults.length > 0 ? (
                  doctorResults.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleSelectDoctor(item)}
                      className="w-full flex items-center py-3 px-4 outline-none border-b border-slate-100 hover:bg-slate-50 active:bg-slate-100 transition text-left"
                    >
                      <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 mr-3">
                        <MapPin size={22} className="text-[#4F8CFF]" />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <h4 className="text-base font-bold text-slate-800 truncate">{item.full_name}</h4>
                        <p className="text-sm text-slate-500 mt-0.5 truncate">
                          {item.specialization} {item.clinic?.name ? `· ${item.clinic.name}` : ''}
                        </p>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="p-4 text-center text-slate-400 text-sm">
                    No doctors match. Try another keyword.
                  </div>
                )}
              </div>
            )}
          </div>

          {isFocused && (
            <div
              className="fixed inset-0 bg-slate-900/40 z-30"
              onClick={() => setIsFocused(false)}
            />
          )}
        </div>
      ) : (
        <header className="bg-[#4F8CFF] sticky top-0 z-50 shadow-lg shadow-blue-500/10">
          <div className="max-w-7xl mx-auto h-16 md:h-20 flex items-center px-4 md:px-6">
            <div className="min-w-0 flex items-center">
              {showBack && (
                <button
                  type="button"
                  onClick={onBack || (() => navigate(-1))}
                  className="p-2 rounded-xl bg-white/20 text-white hover:bg-white/30 transition active:scale-90 mr-3"
                  aria-label="Go back"
                >
                  <ArrowLeft size={22} strokeWidth={2.6} />
                </button>
              )}
              <div className="min-w-0">
                <h1 className="text-base md:text-lg font-black text-white tracking-tight truncate">
                  {title || 'SehatNxt'}
                </h1>
                <p className="text-[10px] md:text-[11px] text-white/75 font-bold uppercase tracking-widest truncate">
                  {subtitle || 'Smart OPD care'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="ml-auto w-10 h-10 flex items-center justify-center rounded-full hover:bg-white/20 active:bg-white/30 transition-colors shrink-0 outline-none"
              aria-label="Open menu"
            >
              <Menu size={24} color="white" />
            </button>
          </div>
        </header>
      )}

      {/* Sidebar Navigation Drawer */}
      <LocationPickerModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        onSelect={(payload) => setManualLocation(payload)}
        onClear={clearLocationFilter}
        onUseDevice={async () => {
          await syncUserLocationFromDevice();
        }}
      />

      {isSidebarOpen && (
        <div className="fixed inset-0 z-[100] flex">
          {/* Backdrop (closes sidebar on click) */}
          <div 
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity" 
            onClick={() => setIsSidebarOpen(false)}
          />
          
          {/* Sidebar Panel */}
          <div className="relative w-[280px] sm:w-[320px] max-w-[80vw] h-full bg-white shadow-2xl flex flex-col">
            
            {/* Header branding */}
            <div className="p-6 pb-6 border-b border-slate-100 flex justify-between items-center bg-[#4F8CFF]">
              <h2 className="text-[22px] font-[900] text-white tracking-tight">SehatNxt</h2>
              <button 
                onClick={() => setIsSidebarOpen(false)} 
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                aria-label="Close menu"
              >
                <X size={20} color="white" strokeWidth={2.5} />
              </button>
            </div>
            
            {/* Navigation Lists */}
            <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
              <SidebarItem 
                icon={<Home size={22} strokeWidth={2.5} />} 
                label="Home" 
                onClick={() => { setIsSidebarOpen(false); navigate('/'); }} 
              />
              <SidebarItem 
                icon={<Search size={22} strokeWidth={2.5} />} 
                label="Find Doctors" 
                onClick={() => { setIsSidebarOpen(false); navigate('/doctors'); }} 
              />
              <SidebarItem
                icon={<FlaskConical size={22} strokeWidth={2.5} />}
                label="Lab Tests"
                onClick={() => { setIsSidebarOpen(false); navigate('/lab-tests'); }}
              />
              <SidebarItem
                icon={<Pill size={22} strokeWidth={2.5} />}
                label="Medicines"
                onClick={() => { setIsSidebarOpen(false); navigate('/medicines'); }}
              />
              <SidebarItem 
                icon={<Calendar size={22} strokeWidth={2.5} />} 
                label="Appointments" 
                onClick={() => { setIsSidebarOpen(false); navigate('/appointments'); }} 
              />
              <SidebarItem 
                icon={<Video size={22} strokeWidth={2.5} />} 
                label="Online Consultations" 
                onClick={() => { setIsSidebarOpen(false); navigate('/online-consultations'); }} 
              />
              <div className="w-[80%] mx-auto h-[1px] bg-slate-100 my-6" />
              
              <SidebarItem 
                icon={<User size={22} strokeWidth={2.5} />} 
                label="My Profile" 
                onClick={() => { setIsSidebarOpen(false); navigate('/profile'); }} 
              />
              
              <div className="w-[80%] mx-auto h-[1px] bg-slate-100 my-6" />
              
              <p className="px-4 text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">Help &amp; legal</p>
              <SidebarItem 
                icon={<LifeBuoy size={22} strokeWidth={2.5} />} 
                label="Help & Support" 
                onClick={() => { setIsSidebarOpen(false); navigate('/help'); }} 
              />
              <SidebarItem 
                icon={<ShieldCheck size={22} strokeWidth={2.5} />} 
                label="Terms of Service" 
                onClick={() => { setIsSidebarOpen(false); navigate('/terms'); }} 
              />
              <SidebarItem 
                icon={<ShieldCheck size={22} strokeWidth={2.5} />} 
                label="Privacy Policy" 
                onClick={() => { setIsSidebarOpen(false); navigate('/privacy'); }} 
              />
            </div>
            
            {/* Sidebar Footer */}
            <div className="p-6 border-t border-slate-50 bg-slate-50/50">
              <p className="text-[11px] font-extrabold text-slate-400 text-center uppercase tracking-widest">
                Version 1.0.0
              </p>
            </div>
            
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
