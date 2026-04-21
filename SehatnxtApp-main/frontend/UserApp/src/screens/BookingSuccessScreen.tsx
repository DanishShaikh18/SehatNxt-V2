import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useRef } from 'react';
import { saveQueueTrackingSession } from '../services/queueTrackingStorage';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Animated,
  ScrollView,
  Platform,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/AppNavigator';

const { width } = Dimensions.get('window');
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const BookingSuccessScreen = ({ route }: { route: any }) => {
  const navigation = useNavigation<NavProp>();
  const insets = useSafeAreaInsets();

  // Extracting data with fallback defaults
  const {
    tokenNumber = '7',
    doctorName = 'Dr. Sarah Johnson',
    date = 'Sun, 5 Apr',
    time = '08:00 AM',
    doctorId,
    queueDate,
  } = route.params || {};

  // Animation values for the Success Tick
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const tn = tokenNumber != null ? Number(tokenNumber) : NaN;
    if (doctorId && queueDate && Number.isFinite(tn)) {
      saveQueueTrackingSession({
        doctorId,
        queueDate,
        doctorName,
        myTokenNumber: tn,
      });
    }
  }, [doctorId, queueDate, doctorName, tokenNumber]);

  useEffect(() => {
    // 🔹 SUCCESS TICK ANIMATION (Spring & Fade)
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 40,
        friction: 5,
        useNativeDriver: true
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true
      }),
    ]).start();
  }, []);

  const navigateToTab = (screenName: string) => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: screenName } }],
    });
  };

  return (
    <View style={styles.container}>
      {/* 🔹 BLUE ROUNDED HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigateToTab('Home')}>
          <Ionicons name="home" size={22} color="white" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Confirmation</Text>
          <Text style={styles.headerSubtitle}>Booking Successful</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* 🔹 ANIMATED SUCCESS TICK SECTION */}
        <View style={styles.successWrapper}>
          <Animated.View style={[styles.successCircle, { transform: [{ scale: scaleAnim }], opacity: fadeAnim }]}>
            <Ionicons name="checkmark-sharp" size={64} color="white" />
          </Animated.View>
          <Text style={styles.statusTitle}>Appointment Confirmed!</Text>
          <Text style={styles.statusSubtitle}>
            Your visit with <Text style={styles.boldText}>{doctorName}</Text> is all set.
          </Text>
        </View>

        {/* 🔹 TOKEN RECEIPT CARD */}
        <View style={styles.receiptCard}>
          <View style={styles.tokenSection}>
            <Text style={styles.tokenLabel}>YOUR TOKEN NUMBER</Text>
            {/* 🔹 LARGE TOKEN DISPLAY  */}
            <Text style={styles.tokenValue}>#{tokenNumber}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={styles.iconContainer}><Ionicons name="calendar" size={20} color="#4F8CFF" /></View>
            <View>
              <Text style={styles.infoLabel}>Appointment Date</Text>
              <Text style={styles.infoValue}>{date}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.iconContainer}><Ionicons name="time" size={20} color="#4F8CFF" /></View>
            <View>
              <Text style={styles.infoLabel}>Time Slot</Text>
              <Text style={styles.infoValue}>{time}</Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            {[
              <View key="leftCutout" style={styles.leftCutout} />,
              <View key="rightCutout" style={styles.rightCutout} />,
              <Text key="footerNote" style={styles.footerNote}>
                Token generated successfully{' '}
              </Text>,
            ]}
          </View>
        </View>

        {/* 🔹 TRACK YOUR TURN (PRD REDIRECT)  */}
        <TouchableOpacity
          style={styles.trackBtn}
          onPress={() =>
            navigation.navigate('LiveTracking' as any, {
              doctorId,
              queueDate,
              doctorName,
              myTokenNumber: Number(tokenNumber),
            })
          }
          activeOpacity={0.8}
        >
          <Ionicons name="location" size={20} color="white" />
          <Text style={styles.trackBtnText}>Track Your Turn</Text>
          <Ionicons name="chevron-forward" size={18} color="white" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>

      </ScrollView>

      {/* 🔹 FLOATING TAB BAR */}
      <View style={[styles.tabBar, { bottom: Platform.OS === 'ios' ? 30 : 20 }]}>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigateToTab('Home')}>
          <Ionicons name="home-outline" size={24} color="#94A3B8" />
          <Text style={styles.tabText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigateToTab('Doctors')}>
          <Ionicons name="medkit-outline" size={24} color="#94A3B8" />
          <Text style={styles.tabText}>Doctors</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigateToTab('Appointments')}>
          <Ionicons name="calendar" size={24} color="#4F8CFF" />
          <Text style={[styles.tabText, { color: '#4F8CFF' }]}>Bookings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => navigateToTab('Profile')}>
          <Ionicons name="person-outline" size={24} color="#94A3B8" />
          <Text style={styles.tabText}>Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  // 🔹 HEADER
  header: {
    backgroundColor: '#4F8CFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
  },
  headerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { fontSize: 19, fontWeight: '800', color: 'white' },
  headerSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },

  scrollContent: { paddingHorizontal: 20, paddingTop: 30, paddingBottom: 150 },

  // 🔹 SUCCESS ANIMATION
  successWrapper: { alignItems: 'center', marginBottom: 30 },
  successCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#22C55E', alignItems: 'center', justifyContent: 'center', elevation: 10, shadowColor: '#22C55E', shadowOpacity: 0.3 },
  statusTitle: { fontSize: 22, fontWeight: '900', color: '#1E293B', marginTop: 20 },
  statusSubtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 8, paddingHorizontal: 30 },
  boldText: { fontWeight: '800', color: '#1E293B' },

  // 🔹 RECEIPT
  receiptCard: { backgroundColor: 'white', borderRadius: 32, padding: 24, elevation: 3, borderWidth: 1, borderColor: '#F1F5F9' },
  tokenSection: { alignItems: 'center' },
  tokenLabel: { fontSize: 11, fontWeight: '800', color: '#94A3B8', letterSpacing: 1 },
  tokenValue: { fontSize: 48, fontWeight: '900', color: '#1E293B', marginTop: 5 },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 20, borderStyle: 'dashed', borderWidth: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  iconContainer: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  infoLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '700' },
  infoValue: { fontSize: 15, color: '#1E293B', fontWeight: '800', marginTop: 2 },
  cardFooter: { marginTop: 10, paddingTop: 15, borderTopWidth: 2, borderTopColor: '#F8FAFC', borderStyle: 'dashed', alignItems: 'center' },
  leftCutout: { position: 'absolute', left: -35, top: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#F8FAFC' },
  rightCutout: { position: 'absolute', right: -35, top: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#F8FAFC' },
  footerNote: { fontSize: 10, color: '#CBD5E1', fontWeight: '700', textTransform: 'uppercase' },

  // 🔹 BUTTON
  trackBtn: { backgroundColor: '#0d9c0dff', flexDirection: 'row', alignItems: 'center', paddingVertical: 18, paddingHorizontal: 20, borderRadius: 22, marginTop: 25, elevation: 5 },
  trackBtnText: { color: 'white', fontSize: 17, fontWeight: '900', marginLeft: 12 },

  // 🔹 TAB BAR
  tabBar: { position: 'absolute', left: 16, right: 16, backgroundColor: 'white', flexDirection: 'row', height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'space-around', elevation: 10, shadowOpacity: 0.1, shadowRadius: 10 },
  tabItem: { alignItems: 'center', flex: 1 },
  tabText: { fontSize: 10, fontWeight: '700', marginTop: 4, color: '#94A3B8' },
});

export default BookingSuccessScreen;