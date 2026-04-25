import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveBookAppointmentDoctorId } from '../navigation/bookingParams';
import type { SlotInfo } from '../services/booking';
import { getAvailableSlots, isPatientBookableSlot } from '../services/booking';
import { getApiErrorDetail } from '../services/api';

const { width } = Dimensions.get('window');

/** Local calendar YYYY-MM-DD — do not use toISOString() (UTC) or "Today" near midnight breaks in IST. */
function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTime12(iso: string): string {
  const parts = iso.split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1] || '0', 10);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function slotBucket(iso: string): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = parseInt(iso.split(':')[0], 10);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

/** True if this calendar date + wall-clock start is already in the past (matches server booking lock). */
function isSlotStartInPast(selectedDate: string, startTime: string): boolean {
  const normalized = startTime.length <= 5 ? `${startTime}:00` : startTime;
  const slotStart = new Date(`${selectedDate}T${normalized}`);
  return Number.isNaN(slotStart.getTime()) || Date.now() >= slotStart.getTime();
}

const BookAppointmentScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const doctorId = resolveBookAppointmentDoctorId(route);
  const doctorName = route?.params?.doctorName as string | undefined;
  const specialty = route?.params?.specialty as string | undefined;

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<SlotInfo | null>(null);
  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const dates = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return Array.from({ length: 3 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return {
        id: i,
        dayName: i === 0 ? 'Today' : days[d.getDay()],
        dayNum: d.getDate().toString(),
        month: months[d.getMonth()],
        fullDate: toLocalISODate(d),
      };
    });
  }, []);

  useEffect(() => {
    if (!doctorId || !selectedDate) {
      setSlots([]);
      setSelectedSlot(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingSlots(true);
      try {
        const list = await getAvailableSlots(doctorId, selectedDate);
        const open = list.filter((s) => isPatientBookableSlot(s));
        if (!cancelled) {
          setSlots(open);
          setSelectedSlot(null);
        }
      } catch (e) {
        if (!cancelled) {
          setSlots([]);
          Alert.alert('Slots unavailable', getApiErrorDetail(e));
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doctorId, selectedDate]);

  const grouped = useMemo(() => {
    const g = { morning: [] as SlotInfo[], afternoon: [] as SlotInfo[], evening: [] as SlotInfo[], night: [] as SlotInfo[] };
    slots.forEach((s) => {
      g[slotBucket(s.start_time)].push(s);
    });
    return g;
  }, [slots]);

  const TimeSection = ({ title, icon, list, color }: any) => {
    if (list.length === 0) return null;
    return (
      <View style={styles.sessionBox}>
        <View style={styles.sessionHeader}>
          <Ionicons name={icon} size={18} color={color} />
          <Text style={styles.sessionTitle}>{title}</Text>
        </View>
        <View style={styles.slotGrid}>
          {list.map((slot: SlotInfo) => {
            const label = formatTime12(slot.start_time);
            const active = selectedSlot?.id === slot.id;
            const past = selectedDate ? isSlotStartInPast(selectedDate, slot.start_time) : false;
            return (
              <TouchableOpacity
                key={slot.id}
                disabled={past}
                onPress={() => {
                  if (!past) setSelectedSlot(slot);
                }}
                style={[
                  styles.slot,
                  active && styles.slotActive,
                  past && styles.slotPast,
                ]}
              >
                <Text
                  style={[
                    styles.slotText,
                    active && { color: 'white' },
                    past && styles.slotTextPast,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  if (!doctorId) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={26} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitleText}>Book Appointment</Text>
          <View style={{ width: 44 }} />
        </View>
        <View style={{ padding: 24 }}>
          <Text style={styles.emptyTitle}>Choose a doctor first</Text>
          <Text style={styles.emptySub}>
            Open Home or Doctors, choose a doctor, then tap Book Appointment to see live slots from the server.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitleText}>Book Appointment</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.drCard}>
          <View style={styles.avatarFallback}>
            <Ionicons name="person" size={40} color="#94A3B8" />
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={styles.drName}>{doctorName || 'Doctor'}</Text>
            <Text style={styles.drSub}>{specialty || 'Specialist'}</Text>
            <View style={styles.feeBadge}>
              <Text style={styles.feeText}>OPD queue token · pay platform fee at checkout</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Select Date</Text>
          <View style={styles.dateRow}>
            {dates.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => {
                  setSelectedDate(item.fullDate);
                  setSelectedSlot(null);
                }}
                style={[styles.dateBtn, selectedDate === item.fullDate && styles.dateBtnActive]}
              >
                <Text style={[styles.dateDay, selectedDate === item.fullDate && { color: 'white' }]}>{item.dayName}</Text>
                <Text style={[styles.dateNum, selectedDate === item.fullDate && { color: 'white' }]}>
                  {item.dayNum} {item.month}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Available slots</Text>
          {!selectedDate ? (
            <View style={styles.emptyState}>
              <Ionicons name="time-outline" size={48} color="#CBD5E1" />
              <Text style={styles.emptyStateText}>Select a date to load slots</Text>
            </View>
          ) : loadingSlots ? (
            <ActivityIndicator style={{ marginTop: 24 }} color="#4F8CFF" />
          ) : slots.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color="#CBD5E1" />
              <Text style={styles.emptyStateText}>No open slots for this day. Try another date.</Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 20 }}>
              <TimeSection title="Morning" icon="sunny" list={grouped.morning} color="#F59E0B" />
              <TimeSection title="Afternoon" icon="partly-sunny" list={grouped.afternoon} color="#3B82F6" />
              <TimeSection title="Evening" icon="moon" list={grouped.evening} color="#6366F1" />
              <TimeSection title="Night" icon="star" list={grouped.night} color="#1E293B" />
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
        <TouchableOpacity
          disabled={!selectedDate || !selectedSlot}
          style={[styles.confirmBtn, (!selectedDate || !selectedSlot) && { backgroundColor: '#CBD5E1' }]}
          onPress={() => {
            if (!selectedSlot || !selectedDate || !doctorId) return;
            if (!isPatientBookableSlot(selectedSlot)) {
              Alert.alert(
                'Not available',
                'That time is in a scheduled break or is no longer open. Pick another slot.',
              );
              return;
            }
            navigation.navigate('Payment', {
              doctorId,
              doctorName: doctorName || 'Doctor',
              doctorFee: 500,
              specialty: specialty || '',
              date: selectedDate,
              time: formatTime12(selectedSlot.start_time),
              slotId: selectedSlot.id,
              image: null,
            });
          }}
        >
          <Text style={styles.confirmBtnText}>Confirm and Pay</Text>
          <Ionicons name="arrow-forward" size={18} color="white" style={{ marginLeft: 8 }} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  emptySub: { marginTop: 10, color: '#64748B', fontSize: 14, lineHeight: 20 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#4F8CFF',
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#4F8CFF',
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  headerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitleText: { fontSize: 18, fontWeight: '800', color: 'white' },

  drCard: { flexDirection: 'row', backgroundColor: 'white', margin: 16, padding: 16, borderRadius: 24, elevation: 2, shadowOpacity: 0.05 },
  avatarFallback: {
    width: 70,
    height: 70,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drName: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  drSub: { fontSize: 14, color: '#64748B', marginTop: 2 },
  feeBadge: { backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 8 },
  feeText: { color: '#166534', fontSize: 11, fontWeight: '700' },

  section: { paddingVertical: 15 },
  label: { fontSize: 16, fontWeight: '800', marginLeft: 20, marginBottom: 15, color: '#1E293B' },

  dateRow: { flexDirection: 'row', paddingHorizontal: 20, justifyContent: 'space-between' },
  dateBtn: { width: width * 0.28, height: 80, backgroundColor: 'white', borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#F1F5F9' },
  dateBtnActive: { backgroundColor: '#4F8CFF', borderColor: '#4F8CFF' },
  dateDay: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
  dateNum: { fontSize: 15, fontWeight: '800', color: '#1E293B', marginTop: 4 },

  sessionBox: { marginBottom: 25 },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sessionTitle: { fontSize: 14, fontWeight: '800', marginLeft: 10, color: '#475569' },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  slot: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, borderWidth: 1.5, borderColor: '#F1F5F9', backgroundColor: 'white' },
  slotActive: { backgroundColor: '#4F8CFF', borderColor: '#4F8CFF' },
  slotPast: { backgroundColor: '#E2E8F0', borderColor: '#CBD5E1', opacity: 0.85 },
  slotText: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  slotTextPast: { color: '#94A3B8' },

  emptyState: { alignItems: 'center', marginTop: 30 },
  emptyStateText: { color: '#94A3B8', marginTop: 12, fontWeight: '600' },

  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'white', padding: 20, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  confirmBtn: { backgroundColor: '#4F8CFF', height: 58, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 5 },
  confirmBtnText: { color: 'white', fontWeight: '900', fontSize: 16 },
});

export default BookAppointmentScreen;
