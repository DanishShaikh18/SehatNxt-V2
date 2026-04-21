import { isAxiosError } from 'axios';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getApiErrorDetail, isAxiosNetworkError } from '../services/api';

// Components
import BannerCard from '../components/BannerCard';
import DoctorHomeCard from '../components/DoctorHomeCard';
import Footer from '../components/Footer';
import Header from '../components/Header';
import ServiceCard from '../components/ServiceCard';
import SpecialtyGrid from '../components/SpecialtyGrid';
import MarketingSlider from '../components/marketing';
import LiveTrackingBar from '../components/LiveTrackingBar';
import { APP_ASSETS } from '../constants/assets';
import {
    bookableDoctorFromBrowse,
    clinicSummaryFromBrowse,
    fetchBrowseDoctors,
    type BrowseDoctorWithClinic,
} from '../services/booking';
import patientService from '../services/patient';
import { resolveBrowseParams } from '../constants/searchIntents';

function istTodayYmd(): string {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function tokenDateYmd(dateRaw: string): string {
    const d = dateRaw;
    if (d.includes('T')) return d.split('T')[0];
    return d.slice(0, 10);
}

const ACTIVE_VISIT_STATUSES = new Set(['waiting', 'arrived', 'in_consultation']);
const INITIAL_VISIBLE_DOCTORS = 3;
const NEXT_BATCH_SIZE = 10;

function apiNetworkHint(): string {
  const u = (process.env.EXPO_PUBLIC_API_URL ?? '').toLowerCase();
  if (u.includes('127.0.0.1') || u.includes('localhost')) {
    return ' USB: adb reverse tcp:8000 tcp:8000; API: uvicorn --host 0.0.0.0 --port 8000.';
  }
  if (u.includes('192.168.') || u.includes('10.0.2.2')) {
    return ' Same Wi‑Fi as phone; set EXPO_PUBLIC_API_URL to this PC IPv4 (ipconfig).';
  }
  return '';
}

const HomeScreen = () => {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { syncUserLocationFromDevice, isAuthenticated, user } = useAuth();
    const [liveDoctorIdsToday, setLiveDoctorIdsToday] = useState<Set<string>>(new Set());
    const [homeSpecialty, setHomeSpecialty] = useState('All');
    const [doctors, setDoctors] = useState<BrowseDoctorWithClinic[]>([]);
    const [doctorsLoading, setDoctorsLoading] = useState(true);
    const [doctorsError, setDoctorsError] = useState<string | null>(null);
    const [showLoadSpinner, setShowLoadSpinner] = useState(false);
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_DOCTORS);

    const loadDoctors = useCallback(async () => {
        setDoctorsLoading(true);
        setDoctorsError(null);
        try {
            const { specialty } = resolveBrowseParams('', homeSpecialty);
            const list = await fetchBrowseDoctors('', specialty);
            setDoctors(list);
            setVisibleCount(INITIAL_VISIBLE_DOCTORS);
        } catch (e) {
            setDoctors([]);
            let detail = isAxiosNetworkError(e)
                ? `Cannot reach the API. ${apiNetworkHint()}`
                : getApiErrorDetail(e) || 'Could not load doctors.';
            if (!isAxiosNetworkError(e) && isAxiosError(e) && (e.response?.status === 404 || e.response?.status === 405)) {
                detail =
                    'Doctor list unavailable (404/405). Check EXPO_PUBLIC_API_URL and GET /api/v1/doctor/.';
            }
            setDoctorsError(detail);
        } finally {
            setDoctorsLoading(false);
        }
    }, [homeSpecialty]);

    useEffect(() => {
        void syncUserLocationFromDevice();
    }, [syncUserLocationFromDevice]);

    useEffect(() => {
        void loadDoctors();
    }, [loadDoctors]);

    useFocusEffect(
        useCallback(() => {
            let cancelled = false;
            if (!isAuthenticated || user?.role !== 'patient') {
                setLiveDoctorIdsToday(new Set());
                return () => {
                    cancelled = true;
                };
            }
            (async () => {
                try {
                    const raw = await patientService.getAppointments();
                    const rows = Array.isArray(raw) ? raw : [];
                    const today = istTodayYmd();
                    const ids = new Set<string>();
                    for (const r of rows as { doctor_id: string; date: string; status: string }[]) {
                        if (!ACTIVE_VISIT_STATUSES.has(r.status)) continue;
                        if (tokenDateYmd(r.date) !== today) continue;
                        ids.add(String(r.doctor_id));
                    }
                    if (!cancelled) setLiveDoctorIdsToday(ids);
                } catch {
                    if (!cancelled) setLiveDoctorIdsToday(new Set());
                }
            })();
            return () => {
                cancelled = true;
            };
        }, [isAuthenticated, user?.role, user?.id])
    );

    /** Avoid spinner flash on fast responses */
    useEffect(() => {
        if (!doctorsLoading) {
            setShowLoadSpinner(false);
            return;
        }
        const t = setTimeout(() => setShowLoadSpinner(true), 320);
        return () => clearTimeout(t);
    }, [doctorsLoading]);
    const visibleDoctors = useMemo(() => doctors.slice(0, visibleCount), [doctors, visibleCount]);
    const remainingDoctors = Math.max(doctors.length - visibleCount, 0);

    // 1. Create a persistent Animated Value (No re-renders!)
    const scrollY = useRef(new Animated.Value(0)).current;

    // Fixed height for the content padding
    const HEADER_EXPANDED_HEIGHT = insets.top + 130;

    return (
        <View className="flex-1 bg-white pt-4">
            {/* 2. Pass the RAW Animated Value to the Header */}
            <Header scrollY={scrollY} navigation={navigation} />

            <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                // 3. Map scroll position directly to scrollY
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                    { useNativeDriver: false } // false because we animate height
                )}
                scrollEventThrottle={16} // High frequency for 60fps smoothness
                contentContainerStyle={{
                    paddingTop: HEADER_EXPANDED_HEIGHT,
                    paddingBottom: 120
                }}
            >
                {/* APPOINTMENT BANNER */}
                <View className="px-2">
                    <BannerCard showLiveTrackingBadge={liveDoctorIdsToday.size > 0} />
                </View>

                {/* SPECIALTY GRID — filters doctor list via API */}
                <SpecialtyGrid
                    selected={homeSpecialty}
                    onSelect={(val) => {
                        setHomeSpecialty(val);
                    }}
                />

                {/* DOCTOR-FIRST: browse doctors (public API) */}
                <View className="px-4 mt-4">
                    <Text className="text-lg font-extrabold text-slate-900 mb-2">Find doctors</Text>
                    {doctorsError ? (
                        <View className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-3 py-3">
                            <Text className="text-xs font-semibold text-red-900">{doctorsError}</Text>
                            <TouchableOpacity
                                className="mt-2 self-start rounded-xl bg-blue-600 px-4 py-2"
                                onPress={() => void loadDoctors()}
                            >
                                <Text className="text-xs font-extrabold text-white">Retry</Text>
                            </TouchableOpacity>
                        </View>
                    ) : null}
                    {Boolean(doctorsLoading && showLoadSpinner) ? (
                        <ActivityIndicator style={{ marginVertical: 16 }} color="#2563EB" />
                    ) : null}
                    {!doctorsLoading && doctors.length === 0 && !doctorsError ? (
                        <Text className="text-sm text-slate-500 mb-2">
                            No doctors found for this specialty right now.
                        </Text>
                    ) : null}
                    {!doctorsLoading && doctors.length > 0 ? (
                        visibleDoctors.map((d) => (
                            <DoctorHomeCard
                                key={d.id}
                                doctor={d}
                                showLiveQueueHint={liveDoctorIdsToday.has(String(d.id))}
                                onPress={() =>
                                    navigation.navigate('DoctorProfile', {
                                        doctor: bookableDoctorFromBrowse(d),
                                        clinic: clinicSummaryFromBrowse(d),
                                    })
                                }
                            />
                        ))
                    ) : null}
                    {!doctorsLoading && remainingDoctors > 0 ? (
                        <TouchableOpacity
                            className="mt-2 self-center rounded-xl bg-slate-200 px-4 py-2"
                            onPress={() =>
                                setVisibleCount((prev) => Math.min(prev + NEXT_BATCH_SIZE, doctors.length))
                            }
                        >
                            <Text className="text-sm font-extrabold text-blue-800">
                                {visibleCount === INITIAL_VISIBLE_DOCTORS ? 'See all' : 'See more'}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                {/* MAIN SERVICES GRID */}
                <View className="flex-row px-6 mt-3 gap-3">
                    <ServiceCard
                        title="Medicines"
                        subtitle="Fast Delivery"
                        image={APP_ASSETS.medicine}
                        onPress={() => navigation.navigate('Medicine')}
                    />
                    <ServiceCard
                        title="Lab Tests"
                        subtitle="Sample Pickup"
                        image={APP_ASSETS.labtest}
                        onPress={() => navigation.navigate('LabTest')}
                    />
                </View>

                {/* MARKETING SLIDER */}
                <MarketingSlider />

                {/* BRANDED FOOTER */}
                <Footer />
            </Animated.ScrollView>

            {/* LIVE TRACKING BAR (BLINKIT STYLE) */}
            <LiveTrackingBar />
        </View>
    );
};

export default HomeScreen;
