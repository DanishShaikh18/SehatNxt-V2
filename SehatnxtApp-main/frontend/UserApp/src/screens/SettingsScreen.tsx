import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import {
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    StyleSheet,
    Switch,
    Alert,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SettingsScreen = () => {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();

    // State for toggles
    const [notifications, setNotifications] = useState(true);
    const [darkMode, setDarkMode] = useState(false);

    const SettingItem = ({ icon, title, value, onPress, isLast, color = "#4F8CFF", type = "link" }: any) => (
        <TouchableOpacity
            activeOpacity={0.7}
            onPress={onPress}
            style={[styles.itemRow, isLast && { borderBottomWidth: 0 }]}
        >
            <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
                <Ionicons name={icon} size={20} color={color} />
            </View>
            <Text style={styles.itemTitle}>{title}</Text>

            {type === "link" && (
                <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            )}

            {type === "switch" && (
                <Switch
                    value={value}
                    onValueChange={onPress}
                    trackColor={{ false: "#E2E8F0", true: "#4F8CFF" }}
                    thumbColor={Platform.OS === 'ios' ? undefined : "#FFFFFF"}
                />
            )}
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            {/* 🔹 PREMIUM CENTERED BLUE HEADER */}
            <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
                <TouchableOpacity
                    style={styles.headerIcon}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="chevron-back" size={26} color="white" />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle}>Settings</Text>
                    <Text style={styles.headerSubtitle}>App preferences & help</Text>
                </View>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            >
                {/* ACCOUNT SECTION */}
                <Text style={styles.sectionLabel}>Account Settings</Text>
                <View style={styles.card}>
                    <SettingItem icon="person-outline" title="Edit Profile" onPress={() => Alert.alert('Coming Soon')} />
                    <SettingItem icon="shield-checkmark-outline" title="Security & Password" onPress={() => Alert.alert('Coming Soon')} />
                    <SettingItem
                        icon="notifications-outline"
                        title="Push Notifications"
                        type="switch"
                        value={notifications}
                        onPress={() => setNotifications(!notifications)}
                        isLast={true}
                    />
                </View>

                {/* SUPPORT SECTION */}
                <Text style={styles.sectionLabel}>Support & Info</Text>
                <View style={styles.card}>
                    <SettingItem
                        icon="help-circle-outline"
                        title="Help Center"
                        color="#16A34A"
                        onPress={() => Alert.alert('Help', 'Our support team is available 24/7.')}
                    />
                    <SettingItem
                        icon="document-text-outline"
                        title="Privacy Policy"
                        color="#64748B"
                        onPress={() => Alert.alert('Policy', 'Your data is encrypted and secure.')}
                    />
                    <SettingItem
                        icon="star-outline"
                        title="Rate the App"
                        color="#F59E0B"
                        isLast={true}
                        onPress={() => Alert.alert('Thank You', 'We appreciate your feedback!')}
                    />
                </View>

                {/* DANGER ZONE */}
                <Text style={[styles.sectionLabel, { color: '#EF4444' }]}>Danger Zone</Text>
                <View style={[styles.card, { borderColor: '#FEE2E2' }]}>
                    <SettingItem
                        icon="trash-outline"
                        title="Delete Account"
                        color="#EF4444"
                        isLast={true}
                        onPress={() => Alert.alert('Warning', 'This will permanently delete your medical history.')}
                    />
                </View>

                <Text style={styles.versionText}>Sehat Nxt v1.0.4 (Stable)</Text>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },

    // 🔹 BLUE ROUNDED HEADER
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
    headerIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center'
    },
    headerTitleContainer: { alignItems: 'center' },
    headerTitle: { fontSize: 20, fontWeight: '900', color: 'white' },
    headerSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },

    sectionLabel: {
        fontSize: 12,
        fontWeight: '800',
        color: '#94A3B8',
        marginBottom: 12,
        marginLeft: 5,
        textTransform: 'uppercase',
        letterSpacing: 1
    },

    card: {
        backgroundColor: 'white',
        borderRadius: 24,
        paddingHorizontal: 16,
        marginBottom: 25,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        elevation: 2,
        shadowOpacity: 0.03,
    },

    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#F8FAFC'
    },
    iconContainer: {
        width: 38,
        height: 38,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center'
    },
    itemTitle: {
        flex: 1,
        marginLeft: 15,
        fontSize: 15,
        fontWeight: '700',
        color: '#1E293B'
    },

    versionText: {
        textAlign: 'center',
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '600',
        marginTop: 10
    }
});

export default SettingsScreen;