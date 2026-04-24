import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { bookableDoctorFromBrowse, clinicSummaryFromBrowse, fetchBrowseDoctors } from '../services/booking';
import { useAuth } from '../context/AuthContext';
import { useGlobalData } from '../context/GlobalDataContext';

function deskRole(me) {
    if (!me || typeof me !== 'object') return '';
    return String(me.user_role ?? me.role ?? me.user?.role ?? '').toLowerCase();
}

// Components
import Header from '../components/Header';
import BannerManager from '../components/BannerManager';
import SpecialtyGrid from '../components/SpecialtyGrid';
import DoctorHomeCard from '../components/DoctorHomeCard';
import ServiceCard from '../components/ServiceCard';
import Footer from '../components/Footer';
import MarketingSlider from '../components/MarketingSlider';
import LiveTrackingBar from '../components/LiveTrackingBar';

// Images (Make sure these exist in assets/public)
import medicineImg from '../assets/public/Medicine.png';
import labtestImg from '../assets/public/labtest.png';

const HomeScreen = () => {
    const navigate = useNavigate();
    const { locationQuery, userLocation } = useAuth();
    const { currentUser, loading: globalLoading } = useGlobalData();

    if (!globalLoading && deskRole(currentUser) === 'receptionist') {
        return <Navigate to="/desk" replace />;
    }

    useEffect(() => {
        if (!import.meta.env.DEV) return;
        const k = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
        console.log(
            '[Home] Google Maps: VITE_GOOGLE_MAPS_API_KEY',
            k ? `set (len ${k.length})` : 'missing — add to .env for Places (New)'
        );
    }, []);

    const [homeSpecialty, setHomeSpecialty] = useState('All');
    const [homeSearch, setHomeSearch] = useState('');
    const [doctors, setDoctors] = useState([]);
    const [doctorsLoading, setDoctorsLoading] = useState(true);
    const [doctorsError, setDoctorsError] = useState(null);
    const [visibleDoctorsCount, setVisibleDoctorsCount] = useState(3);

    const loadDoctors = useCallback(async () => {
        setDoctorsLoading(true);
        setDoctorsError(null);
        try {
            const spec = homeSpecialty === 'All' ? '' : homeSpecialty;
            const list = await fetchBrowseDoctors(homeSearch, spec, {
                location: locationQuery,
                lat: userLocation?.latitude,
                lng: userLocation?.longitude,
            });
            setDoctors(list);
        } catch {
            setDoctorsError("Unable to reach the server.");
            setDoctors([]);
        } finally {
            setDoctorsLoading(false);
        }
    }, [homeSearch, homeSpecialty, locationQuery, userLocation?.latitude, userLocation?.longitude]);

    useEffect(() => {
        const timer = setTimeout(loadDoctors, 400);
        return () => clearTimeout(timer);
    }, [homeSearch, homeSpecialty, loadDoctors]);

    useEffect(() => {
        setVisibleDoctorsCount(3);
    }, [homeSearch, homeSpecialty, doctors.length]);

    const doctorsToRender = doctors.slice(0, visibleDoctorsCount);

    return (
        <div className="min-h-screen bg-slate-50">
            <Header />

            <main className="max-w-7xl mx-auto px-4 md:px-6 py-4">

                {/* Banner Section matching Mobile View (Carousel) and Desktop (Side-by-Side) */}
                <section className="mb-10 w-full">
                    <BannerManager />
                </section>

                {/* Dashboard Grid */}
                <div className="space-y-8">
                    {/* Specialties */}
                    <SpecialtyGrid
                        selected={homeSpecialty}
                        onSelect={setHomeSpecialty}
                        nameFilter={homeSearch}
                    />

                    {/* Doctors Section */}
                    <div className="flex justify-between items-end mb-4">
                        <h2 className="text-[19px] md:text-[22px] font-extrabold text-slate-900 tracking-tight leading-none px-1 md:px-2">Find doctors</h2>
                    </div>

                    {doctorsLoading ? (
                        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-600" size={40} /></div>
                    ) : doctorsError ? (
                        <div className="bg-red-50 p-8 rounded-[32px] text-center border border-red-100">
                            <p className="text-red-600 font-bold mb-4">{doctorsError}</p>
                            <button onClick={loadDoctors} className="text-blue-600 font-bold underline">Retry</button>
                        </div>
                    ) : doctors.length === 0 ? (
                        <div className="text-center py-10 bg-white rounded-[32px] border border-slate-100">
                            <p className="text-slate-500 font-medium">No doctors found matching your search.</p>
                        </div>
                    ) : (
                        <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {doctorsToRender.map((d) => (
                                <DoctorHomeCard
                                    key={d.id}
                                    doctor={d}
                                    onPress={() =>
                                        navigate(`/doctor/${d.id}`, {
                                            state: {
                                                doctor: bookableDoctorFromBrowse(d),
                                                clinic: clinicSummaryFromBrowse(d),
                                            },
                                        })
                                    }
                                />
                            ))}
                        </div>
                    )}

                    {/* See All Button */}
                    {!doctorsLoading && doctors.length > visibleDoctorsCount && (
                        <div className="mt-8 flex justify-center">
                            <button
                                type="button"
                                onClick={() => setVisibleDoctorsCount((count) => count + 10)}
                                className="px-8 py-2.5 bg-[#EEF2FF] text-[#3B82F6] font-[800] text-[15px] rounded-2xl hover:bg-blue-100 transition shadow-sm"
                            >
                                See more
                            </button>
                        </div>
                    )}

                    {/* Quick Services Section */}
                    <div className="pt-8">
                        <div className="flex justify-between items-end mb-4">
                            <h2 className="text-[19px] md:text-[22px] font-extrabold text-slate-900 tracking-tight leading-none px-1 md:px-2">Quick Actions</h2>
                        </div>
                        <div className="grid grid-cols-2 gap-4 md:gap-6">
                            <ServiceCard title="Medicines" subtitle="Fast Delivery" image={medicineImg} onPress={() => navigate('/medicines')} />
                            <ServiceCard title="Lab Tests" subtitle="Sample Pickup" image={labtestImg} onPress={() => navigate('/lab-tests')} />
                        </div>
                    </div>

                    {/* Marketing Auto-Banner Slider */}
                    <MarketingSlider />

                    {/* Tagline */}
                    <div className="pt-12 pb-6 mt-4 flex flex-col items-start px-2 md:px-6 lg:px-12 w-full mx-auto">
                        <div className="w-full h-[1px] bg-slate-200 mb-8 md:mb-12" />
                        <h1 className="text-[46px] sm:text-[56px] md:text-[80px] lg:text-[110px] leading-[1] md:leading-[1.05] font-[900] tracking-tighter text-[#475569]">
                            <span className="text-[#3B82F6]">India's</span> <span className="text-[#10B981]">First</span><br className="md:hidden"/>
                            <span className="hidden md:inline"> </span>Live OPD<br className="md:hidden"/>
                            <span className="hidden md:inline"> </span>Tracking
                        </h1>
                        <div className="w-full h-[1px] bg-slate-200 mt-8 md:mt-12" />
                    </div>
                </div>
            </main>
            <LiveTrackingBar />
            <Footer />
        </div>
    );
};

export default HomeScreen;