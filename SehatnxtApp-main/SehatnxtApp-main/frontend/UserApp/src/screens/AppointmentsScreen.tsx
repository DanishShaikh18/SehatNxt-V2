import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import apiService from '../services/api';

type AppointmentRow = {
  id: string;
  doctor_id?: string;
  clinic_name?: string;
  token_number: number;
  doctor_name?: string;
  date: string;
  status: string;
  slot_start_time?: string | null;
  slot_end_time?: string | null;
  booking_type?: string;
};

function queueDateOnly(raw: string): string {
  if (!raw) return '';
  return raw.includes('T') ? raw.split('T')[0] : raw.slice(0, 10);
}

const AppointmentsScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AppointmentRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const hasApiToken = useCallback(async () => {
    const t = await AsyncStorage.getItem('access_token');
    return !!(t && t.length > 0);
  }, []);

  const fetchAppointments = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      setLoadError(null);
      return;
    }
    const tokenOk = await hasApiToken();
    if (!tokenOk) {
      setItems([]);
      setLoadError('auth');
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiService.get<AppointmentRow[]>('/appointments/me');
      setItems(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      const ax = e as { response?: { status?: number } };
      const st = ax.response?.status;
      if (st === 401 || st === 403) {
        setLoadError('auth');
        setItems([]);
      } else {
        setLoadError('other');
        setItems([]);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, hasApiToken]);

  useFocusEffect(
    useCallback(() => {
      void fetchAppointments();
    }, [fetchAppointments])
  );

  const showLoginGate = !isAuthenticated || loadError === 'auth';
  const hasAppointments = items.length > 0;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Text style={styles.headerTitle}>Appointments</Text>
        <Text style={styles.headerSubtitle}>Manage your health visits</Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {authLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#4F8CFF" />
          </View>
        ) : showLoginGate ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="log-in-outline" size={50} color="#4F8CFF" />
            </View>
            <Text style={styles.emptyTitle}>Please sign in</Text>
            <Text style={styles.emptyDesc}>
              Sign in so we can load your upcoming visits with your account.
            </Text>
            <TouchableOpacity
              style={styles.bookBtn}
              onPress={() => {
                const parent = navigation.getParent();
                if (parent) {
                  parent.navigate('Login' as never);
                } else {
                  navigation.navigate('Login' as never);
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.bookBtnText}>Go to sign in</Text>
              <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#4F8CFF" />
            <Text style={styles.loadingText}>Loading appointments…</Text>
          </View>
        ) : loadError === 'other' ? (
          <View style={styles.emptyStateContainer}>
            <Text style={styles.emptyTitle}>Could not load appointments</Text>
            <Text style={styles.emptyDesc}>Check your connection and try opening this tab again.</Text>
            <TouchableOpacity style={styles.bookBtn} onPress={() => void fetchAppointments()}>
              <Text style={styles.bookBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !hasAppointments ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="calendar-clear" size={50} color="#4F8CFF" />
            </View>
            <Text style={styles.emptyTitle}>No upcoming visits</Text>
            <Text style={styles.emptyDesc}>
              You do not have any upcoming appointments. Find doctors near you and book a slot.
            </Text>
            <TouchableOpacity
              style={styles.bookBtn}
              onPress={() => navigation.navigate('Doctors')}
              activeOpacity={0.8}
            >
              <Text style={styles.bookBtnText}>Find a Doctor</Text>
              <Ionicons name="search" size={18} color="white" style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {items.map((row) => (
              <TouchableOpacity
                key={row.id}
                style={styles.card}
                activeOpacity={0.86}
                onPress={() => {
                  if (!row.doctor_id) return;
                  navigation.navigate('LiveTracking', {
                    doctorId: row.doctor_id,
                    queueDate: queueDateOnly(row.date),
                    doctorName: row.doctor_name ?? 'Doctor',
                    clinicName: row.clinic_name ?? '',
                    myTokenNumber: row.token_number,
                  });
                }}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{row.doctor_name ?? 'Doctor'}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>#{row.token_number}</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta}>
                  {formatApptDate(row.date)}
                  {row.slot_start_time ? ` · ${row.slot_start_time}` : ''}
                </Text>
                <Text style={styles.cardStatus}>{formatStatus(row.status)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

function formatApptDate(iso: string): string {
  try {
    const d = new Date(iso + (iso.includes('T') ? '' : 'T00:00:00'));
    return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function formatStatus(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  centerBox: { paddingVertical: 40, alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#64748B', fontSize: 14 },
  listWrap: { marginTop: 8, gap: 12 },
  card: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 12,
    elevation: 2,
    shadowOpacity: 0.05,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', flex: 1, marginRight: 8 },
  cardMeta: { fontSize: 14, color: '#64748B', marginTop: 8 },
  cardStatus: { fontSize: 13, color: '#3B82F6', fontWeight: '700', marginTop: 6 },
  badge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: { fontSize: 13, fontWeight: '800', color: '#2563EB' },

  header: {
    backgroundColor: '#4F8CFF',
    alignItems: 'center',
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#4F8CFF',
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: 'white',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
    fontWeight: '600',
  },

  emptyStateContainer: {
    backgroundColor: 'white',
    borderRadius: 32,
    padding: 30,
    marginTop: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    elevation: 2,
    shadowOpacity: 0.05,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E293B',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  bookBtn: {
    marginTop: 30,
    backgroundColor: '#4F8CFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 20,
    shadowColor: '#4F8CFF',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  bookBtnText: {
    color: 'white',
    fontWeight: '900',
    fontSize: 16,
  },
});

export default AppointmentsScreen;
