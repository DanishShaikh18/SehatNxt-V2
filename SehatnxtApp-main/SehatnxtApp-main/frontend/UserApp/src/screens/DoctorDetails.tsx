import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View, StyleSheet, Alert, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import * as ExpoLinking from 'expo-linking';
import MapViewDirections from 'react-native-maps-directions';
import { getClinicById, type BookableDoctor, type ClinicSummary, type ClinicDetails } from '../services/booking';

function toRadians(v: number): number {
  return (v * Math.PI) / 180;
}

type DaySlotRow = { day?: string; start_time?: string; end_time?: string };

/** Turn API daily_schedule (array or JSON string) into readable lines for <Text>. */
function formatDailySchedule(raw: unknown): string {
  if (raw == null) return 'See clinic for hours';
  let value: unknown = raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return 'See clinic for hours';
    try {
      value = JSON.parse(t) as unknown;
    } catch {
      return t;
    }
  }
  if (!Array.isArray(value) || value.length === 0) return 'See clinic for hours';
  const lines: string[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const r = row as DaySlotRow;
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

function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const la1 = toRadians(a.latitude);
  const la2 = toRadians(b.latitude);
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const y = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return earthRadiusKm * y;
}

const DoctorDetailsScreen = ({ route, navigation }: any) => {
  const insets = useSafeAreaInsets();
  const doctor = route.params?.doctor as BookableDoctor | undefined;
  const clinic = (route.params?.clinic as ClinicSummary | null | undefined) ?? null;
  const [clinicDetails, setClinicDetails] = React.useState<ClinicDetails | null>(null);
  const [loadingClinic, setLoadingClinic] = React.useState(false);
  const [permissionDenied, setPermissionDenied] = React.useState(false);
  const [userCoord, setUserCoord] = React.useState<{ latitude: number; longitude: number } | null>(null);
  const [clinicCoord, setClinicCoord] = React.useState<{ latitude: number; longitude: number } | null>(null);
  const [distanceKm, setDistanceKm] = React.useState<number | null>(null);
  const mapRef = React.useRef<InstanceType<typeof MapView> | null>(null);

  if (!doctor) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 24, paddingHorizontal: 20 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backFallback}>
          <Ionicons name="arrow-back" size={22} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.fallbackTitle}>Doctor not found</Text>
        <Text style={styles.fallbackSub}>Go back to Home or Doctors and pick a doctor.</Text>
      </View>
    );
  }

  const workingDays =
    Array.isArray(doctor.working_days) && doctor.working_days.length > 0
      ? (doctor.working_days as string[]).join(', ')
      : '—';

  const scheduleHint = formatDailySchedule(doctor.daily_schedule);

  const about = `${doctor.full_name} is a ${doctor.specialization} with ${doctor.qualification}. ${doctor.experience_years}+ years experience in patient care.`;
  const mapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';
  const clinicLabel = clinicDetails?.name || clinic?.name || 'Clinic';
  const streetFromApi = (clinicDetails?.address ?? clinic?.address ?? '').trim();
  const cityStatePin = [clinicDetails?.city ?? clinic?.city, clinicDetails?.state ?? clinic?.state, clinicDetails?.pincode ?? clinic?.pincode]
    .filter(Boolean)
    .join(', ');
  const clinicAddressDisplay =
    streetFromApi && cityStatePin
      ? `${streetFromApi}\n${cityStatePin}`
      : streetFromApi || cityStatePin || 'Address unavailable';

  React.useEffect(() => {
    if (clinic?.latitude != null && clinic?.longitude != null) {
      setClinicCoord({ latitude: clinic.latitude, longitude: clinic.longitude });
    }
  }, [clinic?.latitude, clinic?.longitude]);

  React.useEffect(() => {
    if (!doctor.clinic_id) return;
    let active = true;
    (async () => {
      setLoadingClinic(true);
      try {
        const liveClinic = await getClinicById(doctor.clinic_id);
        if (!active) return;
        setClinicDetails(liveClinic);
        if (liveClinic.latitude != null && liveClinic.longitude != null) {
          setClinicCoord({ latitude: liveClinic.latitude, longitude: liveClinic.longitude });
        }
      } catch (e) {
        if (__DEV__) console.warn('getClinicById failed (screen still uses doctor + route clinic):', e);
      } finally {
        if (active) setLoadingClinic(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [doctor.clinic_id]);

  React.useEffect(() => {
    let active = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (active) setPermissionDenied(true);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({});
      if (active) {
        setPermissionDenied(false);
        setUserCoord({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      }
    })().catch((e) => {
      if (__DEV__) console.warn(e);
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!userCoord || !clinicCoord) {
      setDistanceKm(null);
      return;
    }
    setDistanceKm(haversineKm(userCoord, clinicCoord));
  }, [userCoord, clinicCoord]);

  React.useEffect(() => {
    if (!clinicCoord || !mapRef.current) return;
    mapRef.current.animateToRegion(
      {
        latitude: clinicCoord.latitude,
        longitude: clinicCoord.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      350
    );
  }, [clinicCoord?.latitude, clinicCoord?.longitude]);

  const openExternalMaps = React.useCallback(async () => {
    if (!clinicCoord) {
      Alert.alert('Location unavailable', 'Clinic coordinates are not available yet.');
      return;
    }
    const { latitude, longitude } = clinicCoord;
    const targetUrl =
      Platform.OS === 'android'
        ? `google.navigation:q=${latitude},${longitude}`
        : `maps://?daddr=${latitude},${longitude}`;
    const fallbackUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
    const supported = await ExpoLinking.canOpenURL(targetUrl);
    if (!supported) {
      await ExpoLinking.openURL(fallbackUrl);
      return;
    }
    await ExpoLinking.openURL(targetUrl);
  }, [clinicCoord]);

  return (
    <View style={styles.container}>
      <View style={[styles.navBar, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.iconCircle} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Doctor profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.heroSection}>
          <View style={styles.imageContainer}>
            <View style={styles.bigAvatarFallback}>
              <Ionicons name="person" size={56} color="#94A3B8" />
            </View>
            <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={14} color="white" />
            </View>
          </View>

          <Text style={styles.heroName}>{doctor.full_name}</Text>
          <Text style={styles.heroSpecialty}>{doctor.specialization}</Text>
          <View style={styles.eduBadge}>
            <Text style={styles.eduText}>{doctor.qualification}</Text>
          </View>

          <View style={styles.practoAssured}>
            <Ionicons name="checkmark-circle" size={14} color="#16A34A" />
            <Text style={styles.assuredText}>Verified Doctor</Text>
          </View>
        </View>

        <View style={styles.cleanStatsContainer}>
          <View style={styles.cleanStatItem}>
            <Text style={styles.cleanStatValue}>{doctor.experience_years} Yrs</Text>
            <Text style={styles.cleanStatLabel}>Exp.</Text>
          </View>
          <View style={styles.verticalDivider} />
          <View style={styles.cleanStatItem}>
            <Text style={styles.cleanStatValue}>{doctor.avg_consultation_time} min</Text>
            <Text style={styles.cleanStatLabel}>Avg. time</Text>
          </View>
          <View style={styles.verticalDivider} />
          <View style={styles.cleanStatItem}>
            <Text style={styles.cleanStatValue}>—</Text>
            <Text style={styles.cleanStatLabel}>Rating</Text>
          </View>
        </View>

        <View style={styles.contentCard}>
          <Text style={styles.sectionTitle}>Working Schedule</Text>
          <View style={styles.scheduleBox}>
            <View style={styles.scheduleRow}>
              <Ionicons name="calendar-outline" size={18} color="#64748B" />
              <Text style={styles.scheduleText}>{workingDays}</Text>
            </View>
            <View style={styles.scheduleRow}>
              <Ionicons name="time-outline" size={18} color="#64748B" />
              <Text style={styles.scheduleText}>{scheduleHint}</Text>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 25 }]}>About Doctor</Text>
          <Text style={styles.aboutText}>{about}</Text>
        </View>

        <View style={styles.mapCard}>
          <Text style={styles.sectionTitle}>Consulting At</Text>
          <Text style={styles.sectionHint}>Clinic information</Text>
          <View style={styles.addressCard}>
            <Text style={styles.practicingLabel}>Consulting at</Text>
            <Text style={styles.addressTitle}>{clinicLabel}</Text>
            <Text style={styles.addressText}>{clinicAddressDisplay}</Text>
            {distanceKm != null ? (
              <Text style={styles.distanceText}>{distanceKm.toFixed(1)} km away</Text>
            ) : null}
          </View>

          {loadingClinic ? (
            <View style={styles.mapFallback}>
              <Text style={styles.mapFallbackText}>Loading clinic location...</Text>
            </View>
          ) : clinicCoord ? (
            <View style={styles.mapRoundedWrap}>
            <MapView
              ref={mapRef}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              style={styles.map}
              initialRegion={{
                latitude: clinicCoord.latitude,
                longitude: clinicCoord.longitude,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
              }}
            >
              <Marker
                coordinate={clinicCoord}
                title={clinicLabel}
                description={clinicAddressDisplay.replace(/\n/g, ', ')}
              />
              {!!userCoord && (
                <>
                  <Marker coordinate={userCoord} title="Your location" pinColor="#16A34A" />
                  {mapsApiKey ? (
                    <MapViewDirections
                      origin={userCoord}
                      destination={clinicCoord}
                      apikey={mapsApiKey}
                      strokeWidth={4}
                      strokeColor="#2563EB"
                    />
                  ) : (
                    <Polyline
                      coordinates={[userCoord, clinicCoord]}
                      strokeColor="#2563EB"
                      strokeWidth={4}
                    />
                  )}
                </>
              )}
            </MapView>
            </View>
          ) : (
            <View style={styles.mapFallback}>
              <Text style={styles.mapFallbackText}>Map is loading clinic coordinates...</Text>
            </View>
          )}

          {permissionDenied === true && (
            <Text style={styles.permissionText}>
              Location permission denied. Turn it on to see your route to the clinic.
            </Text>
          )}
          {!mapsApiKey ? (
            <Text style={styles.permissionText}>
              Add `EXPO_PUBLIC_GOOGLE_MAPS_KEY` in `.env` for full route-enabled map experience.
            </Text>
          ) : null}

          <TouchableOpacity style={styles.mapsButton} onPress={openExternalMaps}>
            <Ionicons name="navigate" size={18} color="white" />
            <Text style={styles.mapsButtonText}>Open in Maps</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
        <View>
          <Text style={styles.priceLabel}>Consultation</Text>
          <Text style={styles.priceValue}>As per clinic</Text>
        </View>
        <TouchableOpacity
          style={styles.bookBtn}
          onPress={() =>
            navigation.navigate('BookAppointment', {
              doctorId: doctor.id,
              doctorName: doctor.full_name,
              specialty: doctor.specialization,
            })
          }
        >
          <Text style={styles.bookBtnText}>Book Appointment</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  backFallback: { marginBottom: 16 },
  fallbackTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  fallbackSub: { marginTop: 8, color: '#64748B', fontSize: 15 },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#4F8CFF',
    paddingBottom: 25,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  navTitle: { fontSize: 17, fontWeight: '700', color: '#1E293B' },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },

  heroSection: { backgroundColor: 'white', alignItems: 'center', paddingVertical: 30, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, elevation: 2 },
  imageContainer: { position: 'relative' },
  bigAvatarFallback: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadge: { position: 'absolute', bottom: 2, right: 2, backgroundColor: '#3B82F6', width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: 'white', alignItems: 'center', justifyContent: 'center' },

  heroName: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginTop: 15 },
  heroSpecialty: { fontSize: 15, color: '#3B82F6', fontWeight: '600', marginTop: 4 },
  eduBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, marginTop: 8 },
  eduText: { fontSize: 12, color: '#64748B', fontWeight: '600' },

  practoAssured: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 15 },
  assuredText: { fontSize: 11, fontWeight: '700', color: '#166534', marginLeft: 6 },

  cleanStatsContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', marginHorizontal: 20, marginTop: -25, paddingVertical: 18, borderRadius: 20, elevation: 4, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10 },
  cleanStatItem: { flex: 1, alignItems: 'center' },
  cleanStatValue: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  cleanStatLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600', marginTop: 2 },
  verticalDivider: { width: 1, height: '40%', backgroundColor: '#E2E8F0' },

  contentCard: { paddingHorizontal: 20, marginTop: 30 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B', marginBottom: 12 },

  scheduleBox: { backgroundColor: 'white', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#F1F5F9' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  scheduleText: { fontSize: 14, color: '#475569', marginLeft: 10, fontWeight: '500', flex: 1 },

  aboutText: { fontSize: 14, color: '#64748B', lineHeight: 22 },
  mapCard: { marginTop: 16, paddingHorizontal: 20, paddingBottom: 24 },
  sectionHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 10,
    marginTop: -6,
  },
  addressCard: {
    backgroundColor: 'white',
    borderRadius: 48,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 12,
  },
  practicingLabel: { fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.6 },
  addressTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  addressText: { marginTop: 4, color: '#475569', fontSize: 13 },
  distanceText: { marginTop: 6, color: '#1D4ED8', fontSize: 13, fontWeight: '700' },
  mapRoundedWrap: {
    width: '100%',
    height: 220,
    borderRadius: 48,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  map: { width: '100%', height: '100%' },
  mapFallback: {
    width: '100%',
    height: 140,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  mapFallbackText: { color: '#64748B', fontSize: 13, fontWeight: '600' },
  permissionText: { color: '#64748B', fontSize: 12, marginTop: 10 },
  mapsButton: {
    marginTop: 12,
    backgroundColor: '#2563EB',
    borderRadius: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  mapsButtonText: { color: 'white', fontWeight: '800' },

  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'white', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 15, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  priceLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '700' },
  priceValue: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  bookBtn: { backgroundColor: '#3B82F6', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 },
  bookBtnText: { color: 'white', fontWeight: '800', fontSize: 15 },
});

export default DoctorDetailsScreen;
