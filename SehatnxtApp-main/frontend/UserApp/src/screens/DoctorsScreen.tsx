import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Header from '../components/Header';
import SpecialtyGrid from '../components/SpecialtyGrid';
import type { MainTabParamList } from '../navigation/MainTabNavigator';
import {
  bookableDoctorFromBrowse,
  clinicSummaryFromBrowse,
  fetchBrowseDoctors,
  getClinicById,
  type BrowseDoctorWithClinic,
} from '../services/booking';
import { getApiErrorDetail, isAxiosNetworkError } from '../services/api';

function apiNetworkHint(): string {
  const u = (process.env.EXPO_PUBLIC_API_URL ?? '').toLowerCase();
  if (u.includes('127.0.0.1') || u.includes('localhost')) {
    return ' USB: plug phone in, then run adb reverse tcp:8000 tcp:8000 and tcp:8081 tcp:8081. Start API with: uvicorn --host 0.0.0.0 --port 8000. Restart Expo after changing .env.';
  }
  if (u.includes('192.168.') || u.includes('10.0.2.2')) {
    return ' Wi‑Fi: phone + PC same network; Windows Firewall must allow Python/port 8000; API must listen on 0.0.0.0:8000. Or switch .env to 127.0.0.1:8000 + USB adb reverse.';
  }
  return '';
}

type DoctorsRouteProp = RouteProp<MainTabParamList, 'Doctors'>;

const DoctorsScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<DoctorsRouteProp>();
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;

  const [doctors, setDoctors] = useState<BrowseDoctorWithClinic[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [clinicPhoneCache, setClinicPhoneCache] = useState<Record<string, string>>({});

  const loadDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    setDoctorsError(null);
    try {
      const spec = selectedSpecialty === 'All' ? '' : selectedSpecialty;
      const list = await fetchBrowseDoctors('', spec);
      setDoctors(list.filter((d) => d.is_verified !== false));
    } catch (e) {
      setDoctors([]);
      let detail = isAxiosNetworkError(e)
        ? `Cannot reach the API (no connection). ${apiNetworkHint()}`
        : getApiErrorDetail(e) || 'Could not load doctors.';
      if (!isAxiosNetworkError(e) && isAxiosError(e) && (e.response?.status === 404 || e.response?.status === 405)) {
        detail =
          'Doctor list failed (404/405). Check backend is running on EXPO_PUBLIC_API_URL and GET /api/v1/doctor/ exists.';
      }
      setDoctorsError(detail);
      if (__DEV__) console.warn(e);
    } finally {
      setLoadingDoctors(false);
    }
  }, [selectedSpecialty]);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  useEffect(() => {
    const s = route.params?.initialSpecialty;
    if (s != null && s !== '') {
      setSelectedSpecialty(s);
    }
  }, [route.params?.initialSpecialty]);

  const sortedDoctors = useMemo(() => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    return [...doctors].sort((a, b) => {
      const wa = Array.isArray(a.working_days)
        ? (a.working_days as string[]).map((d) => d.toLowerCase())
        : [];
      const wb = Array.isArray(b.working_days)
        ? (b.working_days as string[]).map((d) => d.toLowerCase())
        : [];
      const aToday = wa.some((day) => day.startsWith(today.slice(0, 3)));
      const bToday = wb.some((day) => day.startsWith(today.slice(0, 3)));
      return Number(bToday) - Number(aToday);
    });
  }, [doctors]);

  useEffect(() => {
    const clinicIds = Array.from(new Set(sortedDoctors.map((d) => String(d.clinic?.id ?? '')).filter(Boolean)));
    if (clinicIds.length === 0) return;
    void (async () => {
      for (const clinicId of clinicIds) {
        if (clinicPhoneCache[clinicId]) continue;
        try {
          const clinic = await getClinicById(clinicId);
          const normalizedPhone = (clinic.phone ?? '').trim().replace(/[^\d+]/g, '');
          if (!normalizedPhone) continue;
          setClinicPhoneCache((prev) => (prev[clinicId] ? prev : { ...prev, [clinicId]: normalizedPhone }));
        } catch {
          /* keep silent: contact tap still does on-demand fetch */
        }
      }
    })();
  }, [sortedDoctors, clinicPhoneCache]);

  const handleContactClinic = useCallback(async (item: BrowseDoctorWithClinic) => {
    try {
      // Always use clinic contact, never doctor's personal number.
      const clinicId = String(item.clinic.id);
      let normalizedPhone = clinicPhoneCache[clinicId] ?? '';
      if (!normalizedPhone) {
        const clinic = await getClinicById(clinicId);
        const rawPhone = (clinic.phone ?? '').trim();
        normalizedPhone = rawPhone.replace(/[^\d+]/g, '');
        if (normalizedPhone) {
          setClinicPhoneCache((prev) => ({ ...prev, [clinicId]: normalizedPhone }));
        }
      }
      if (!normalizedPhone) {
        Alert.alert('Contact unavailable', 'Clinic contact number is not available yet.');
        return;
      }
      const dialUrl = `tel:${normalizedPhone}`;
      await Linking.openURL(dialUrl);
    } catch (e) {
      const message = isAxiosNetworkError(e)
        ? 'Could not fetch clinic contact. Please check your internet and try again.'
        : 'Unable to open dialer right now.';
      Alert.alert('Contact failed', message);
      if (__DEV__) console.warn('Clinic contact open failed:', e);
    }
  }, [clinicPhoneCache]);

  const renderDoctorItem = ({ item }: { item: BrowseDoctorWithClinic }) => {
    const clinicName = item.clinic?.name ?? 'Clinic';
    return (
      <View style={styles.practoCard}>
        <View style={styles.topSection}>
          <View style={styles.avatarPlaceholder}>
            <Ionicons name="person" size={44} color="#94A3B8" />
          </View>
          <View style={styles.mainInfo}>
            <Text style={styles.practoDocName}>{item.full_name}</Text>
            <Text style={styles.practoSpecialty}>{item.specialization}</Text>
            <Text style={styles.practoDegree} numberOfLines={2}>
              {item.qualification || '—'}
            </Text>
            <Text style={styles.practoExperience}>{item.experience_years} years experience</Text>
            <View style={styles.assuredTag}>
              <Text style={styles.assuredText}>Verified on SehatNxt</Text>
            </View>
          </View>
        </View>

        <View style={styles.locationFeeRow}>
          <Text style={styles.locationDetails} numberOfLines={2}>
            {clinicName}
            {item.clinic?.city ? ` · ${item.clinic.city}` : ''}
          </Text>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={styles.contactBtn}
            activeOpacity={0.8}
            onPress={() => void handleContactClinic(item)}
          >
            <Ionicons name="call-outline" size={18} color="#4F8CFF" />
            <Text style={styles.contactBtnText}>Contact</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bookVisitBtn}
            onPress={() =>
              navigation.navigate('DoctorProfile', {
                doctor: bookableDoctorFromBrowse(item),
                clinic: clinicSummaryFromBrowse(item),
              })
            }
          >
            <Text style={styles.bookVisitText}>Book Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Header scrollY={scrollY} navigation={navigation} />

      <Animated.FlatList
        data={sortedDoctors}
        keyExtractor={(item) => item.id}
        renderItem={renderDoctorItem}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        contentContainerStyle={{ paddingTop: insets.top + 140, paddingBottom: 120 }}
        ListHeaderComponent={
          <View>
            {!!doctorsError && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{doctorsError}</Text>
                <View style={styles.errorBannerActions}>
                  <TouchableOpacity style={styles.retryBtn} onPress={() => void loadDoctors()}>
                    <Text style={styles.retryBtnText}>Try again</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.dismissBtn}
                    onPress={() => setDoctorsError(null)}
                  >
                    <Text style={styles.dismissBtnText}>Dismiss</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <SpecialtyGrid
              selected={selectedSpecialty}
              onSelect={(val: string) => {
                setSelectedSpecialty(val);
              }}
            />

            {loadingDoctors === true && (
              <ActivityIndicator style={{ marginVertical: 16 }} color="#4F8CFF" />
            )}
          </View>
        }
        ListEmptyComponent={
          !loadingDoctors ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="medkit-outline" size={50} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {doctorsError
                  ? 'Could not load doctors.'
                  : 'No doctors match your search or specialty. Try another filter.'}
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F2F5' },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { color: '#991B1B', fontSize: 13, fontWeight: '600' },
  errorBannerActions: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#2563EB',
  },
  retryBtnText: { color: 'white', fontWeight: '800', fontSize: 13 },
  dismissBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  dismissBtnText: { color: '#475569', fontWeight: '700', fontSize: 13 },
  practoCard: { backgroundColor: 'white', marginBottom: 8, padding: 16 },
  topSection: { flexDirection: 'row', marginBottom: 15 },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainInfo: { flex: 1, marginLeft: 16 },
  practoDocName: { fontSize: 20, fontWeight: '700', color: '#334155' },
  practoSpecialty: { fontSize: 15, color: '#64748B', marginTop: 2 },
  practoDegree: { fontSize: 14, color: '#475569', marginTop: 4, fontWeight: '600' },
  practoExperience: { fontSize: 14, color: '#64748B', marginTop: 2 },
  assuredTag: {
    backgroundColor: '#102210ff',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 8,
    borderRadius: 4,
  },
  assuredText: { color: 'white', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' },
  locationFeeRow: { marginBottom: 15 },
  locationDetails: { fontSize: 14, color: '#1E293B', fontWeight: '500' },
  buttonRow: { flexDirection: 'row', marginTop: 15, gap: 10 },
  contactBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#4F8CFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  contactBtnText: { color: '#4F8CFF', fontWeight: 'bold' },
  bookVisitBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#4F8CFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookVisitText: { color: 'white', fontWeight: 'bold' },
  emptyContainer: { padding: 50, alignItems: 'center' },
  emptyText: { color: '#94A3B8', textAlign: 'center', marginTop: 10, fontSize: 15 },
});

export default DoctorsScreen;
