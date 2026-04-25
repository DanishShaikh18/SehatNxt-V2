import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ScrollView, Image, Dimensions, ActivityIndicator, Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { bookQueueSlot, PatientSlotNotBookableError } from '../services/booking';
import apiService, { getApiErrorDetail } from '../services/api';
import { supabase } from '../services/supabase';

const { width } = Dimensions.get('window');

const PaymentScreen = ({ route, navigation }: any) => {
    const insets = useSafeAreaInsets();
    const [isProcessing, setIsProcessing] = useState(false);

    const {
        doctorName = 'Doctor',
        doctorFee = 500,
        specialty = '',
        date = '',
        time = '',
        slotId = '',
        doctorId = '',
        image = null,
    } = route.params || {};

    /** Online prepayment disabled — free checkout; hospital collects consultation fee. */
    const platformFee = 0;
    const handlingCharge = 0;
    const totalToPay = 0;

    const formattedDate = (() => {
        if (!date) return '—';
        const d = new Date(date + 'T00:00');
        return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    })();

    /** FastAPI expects Bearer in AsyncStorage; Supabase-only sessions must exchange first. */
    const ensureFastApiJwt = async (): Promise<boolean> => {
        const existing = await AsyncStorage.getItem('access_token');
        if (existing) return true;
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return false;
        try {
            await apiService.exchangeSupabaseSession(session.access_token);
            return true;
        } catch {
            return false;
        }
    };

    const handleFinalPayment = async () => {
        if (!slotId) {
            Alert.alert('Missing slot', 'No slot was selected. Go back and pick a time.');
            return;
        }
        if (!doctorId || !date) {
            Alert.alert('Missing details', 'Go back, select the date again, then choose a time slot.');
            return;
        }
        setIsProcessing(true);
        try {
            const ok = await ensureFastApiJwt();
            if (!ok) {
                Alert.alert(
                    'Sign in required',
                    'Could not link your session to the booking server. Check backend SUPABASE_URL / SUPABASE_ANON_KEY, ensure your email exists in the app database, then sign in again.'
                );
                return;
            }
            const token = await bookQueueSlot(slotId, { doctorId, queueDate: date });
            navigation.replace('BookingSuccess', {
                appointmentId: String(token.id),
                tokenNumber: String(token.token_number),
                doctorName,
                specialty,
                date: formattedDate,
                time,
                image,
                doctorId,
                queueDate: date,
            });
        } catch (e: unknown) {
            if (
                e instanceof PatientSlotNotBookableError ||
                (e instanceof Error && e.name === 'PatientSlotNotBookableError')
            ) {
                Alert.alert('Time not available', e.message);
                return;
            }
            const ax = e as {
                response?: {
                    status?: number;
                    data?: { error?: { code?: string }; message?: string };
                };
            };
            const code = ax.response?.data?.error?.code;
            const status = ax.response?.status;
            if (status === 409 && (code === 'SLOT_FULL' || code === 'DB_INTEGRITY_ERROR')) {
                Alert.alert(
                    'Slot unavailable',
                    'Oops! This slot was just taken. Please pick another one.'
                );
            } else if (status === 400 && code === 'SLOT_BLOCKED_BY_BREAK') {
                Alert.alert(
                    'Break time',
                    'That slot is in the doctor’s scheduled break. Go back and choose another time.'
                );
            } else {
                Alert.alert('Booking failed', getApiErrorDetail(e));
            }
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <View style={styles.container}>
            {/* 🔹 PREMIUM CENTERED BLUE HEADER */}
            <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
                <TouchableOpacity
                    style={styles.backButtonCircle}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="chevron-back" size={24} color="white" />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle}>Checkout</Text>
                    <Text style={styles.headerSubtitle}>Complete your booking</Text>
                </View>
                <View style={{ width: 44 }} /> {/* Empty view to balance centering */}
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 150, paddingTop: 20 }}
            >
                {/* 1. DOCTOR INFO CARD */}
                <View style={styles.card}>
                    <View style={styles.drRow}>
                        {image ? (
                          <Image source={image} style={styles.drImage} />
                        ) : (
                          <View style={[styles.drImage, styles.drImagePlaceholder]}>
                            <Ionicons name="person" size={36} color="#94A3B8" />
                          </View>
                        )}
                        <View style={styles.drTextContent}>
                            <Text style={styles.drName}>{doctorName}</Text>
                            <Text style={styles.slotText}>{formattedDate} • {time}</Text>
                            <View style={styles.badge}>
                                <Ionicons name="checkmark-circle" size={12} color="#166534" />
                                <Text style={styles.badgeText}>Confirmed Booking</Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* 2. BILL DETAILS SECTION */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Bill Details</Text>

                    <View style={styles.billRow}>
                        <View style={styles.labelGroup}>
                            <Ionicons name="medical-outline" size={20} color="#94A3B8" />
                            <Text style={styles.billLabel}>Consultation Fee</Text>
                        </View>
                        <Text style={styles.billValue}>₹{doctorFee}</Text>
                    </View>

                    <View style={styles.billRow}>
                        <View style={styles.labelGroup}>
                            <Ionicons name="card-outline" size={20} color="#3B82F6" />
                            <Text style={[styles.billLabel, { color: '#3B82F6', fontWeight: '700' }]}>
                                Platform Booking Fee (10%)
                            </Text>
                        </View>
                        <Text style={[styles.billValue, { color: '#3B82F6' }]}>₹{platformFee}</Text>
                    </View>

                    <View style={styles.billRow}>
                        <View style={styles.labelGroup}>
                            <Ionicons name="receipt-outline" size={20} color="#94A3B8" />
                            <Text style={styles.billLabel}>Handling Charges</Text>
                        </View>
                        <Text style={styles.billValue}>₹{handlingCharge}</Text>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.totalRow}>
                        <Text style={styles.amountPayNowLabel}>Amount to Pay Now</Text>
                        <Text style={styles.totalAmount}>₹{totalToPay}</Text>
                    </View>

                    <View style={styles.greenNote}>
                        <Ionicons name="information-circle" size={18} color="#16A34A" />
                        <Text style={styles.noteText}>
                            No online payment — consultation fee <Text style={{ fontWeight: 'bold' }}>₹{doctorFee}</Text> payable at the hospital.
                        </Text>
                    </View>
                </View>

                {/* 3. PAYMENT METHOD SECTION */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Payment Method</Text>
                    <View style={styles.upiBox}>
                        <View style={styles.upiMethodRow}>
                            <Ionicons name="checkmark-done-circle" size={28} color="#22C55E" />
                            <View style={styles.upiTextWrap}>
                                <Text style={styles.upiText} numberOfLines={2}>
                                    No payment needed — confirm to book
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="checkmark-circle" size={24} color="#22C55E" style={styles.upiTrailingIcon} />
                    </View>
                </View>
            </ScrollView>

            {/* 4. BLINKIT STYLE STICKY FOOTER */}
            <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
                <View>
                    <Text style={styles.footerPrice}>₹{totalToPay}</Text>
                    <TouchableOpacity>
                        <Text style={styles.detailedBillLink}>VIEW DETAILED BILL</Text>
                    </TouchableOpacity>
                </View>
                <TouchableOpacity
                    style={styles.payButton}
                    onPress={handleFinalPayment}
                    disabled={isProcessing}
                >
                    {isProcessing ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <View style={styles.payBtnContent}>
                            <Text style={styles.payBtnText}>Confirm booking</Text>
                            <Ionicons name="chevron-forward" size={20} color="white" />
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },

    // 🔹 CENTERED BLUE HEADER WITH ROUNDED BOTTOM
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
        shadowColor: '#4F8CFF',
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    backButtonCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleContainer: {
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: 'white',
        letterSpacing: 0.5,
    },
    headerSubtitle: {
        fontSize: 12,
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '600',
    },

    // 🔹 CARD LAYOUTS
    card: {
        backgroundColor: 'white',
        marginHorizontal: 16,
        marginBottom: 16,
        padding: 20,
        borderRadius: 28,
        elevation: 3,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 10,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    drRow: { flexDirection: 'row', alignItems: 'center' },
    drImage: { width: 75, height: 75, borderRadius: 20, backgroundColor: '#F8FAFC' },
    drImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
    drTextContent: { marginLeft: 16, flex: 1 },
    drName: { fontSize: 19, fontWeight: '800', color: '#1E293B' },
    slotText: { fontSize: 13, color: '#64748B', marginTop: 4, fontWeight: '500' },
    badge: {
        backgroundColor: '#DCFCE7',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        alignSelf: 'flex-start',
        marginTop: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5
    },
    badgeText: { color: '#166534', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

    sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 20 },
    billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    labelGroup: { flexDirection: 'row', alignItems: 'center' },
    billLabel: { fontSize: 14, color: '#475569', marginLeft: 12, fontWeight: '600' },
    billValue: { fontSize: 15, fontWeight: '800', color: '#0F172A' },

    divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 10, borderStyle: 'dashed', borderWidth: 1 },

    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
    amountPayNowLabel: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
    totalAmount: { fontSize: 26, fontWeight: '900', color: '#0F172A' },

    greenNote: {
        flexDirection: 'row', backgroundColor: '#F0FDF4',
        padding: 14, borderRadius: 16, marginTop: 20, alignItems: 'center'
    },
    noteText: { flex: 1, marginLeft: 10, fontSize: 12, color: '#166534', fontWeight: '500' },

    upiBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
    },
    upiMethodRow: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 0,
        marginRight: 8,
    },
    upiTextWrap: {
        flex: 1,
        marginLeft: 12,
        minWidth: 0,
    },
    upiText: {
        fontSize: 14,
        fontWeight: '800',
        color: '#475569',
    },
    upiTrailingIcon: { flexShrink: 0 },
    visaIcon: { width: 32, height: 20, resizeMode: 'contain' },

    // 🔹 STICKY FOOTER
    footer: {
        position: 'absolute', bottom: 0, width: '100%',
        backgroundColor: 'white', padding: 20, flexDirection: 'row',
        alignItems: 'center', justifyContent: 'space-between',
        borderTopWidth: 1, borderTopColor: '#F1F5F9',
    },
    footerPrice: { fontSize: 24, fontWeight: '900', color: '#0F172A' },
    detailedBillLink: { fontSize: 11, color: '#3B82F6', fontWeight: '800', marginTop: 2 },
    payButton: {
        backgroundColor: '#00B300', // Blinkit Green
        paddingHorizontal: 20, paddingVertical: 15,
        borderRadius: 20, width: width * 0.55,
        elevation: 5,
        shadowColor: '#00B300',
        shadowOpacity: 0.2,
        shadowRadius: 10,
    },
    payBtnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    payBtnText: { color: 'white', fontSize: 17, fontWeight: '900', marginRight: 8 },
});

export default PaymentScreen;