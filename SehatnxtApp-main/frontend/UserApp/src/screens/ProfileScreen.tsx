import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  Dimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ProtectedRoute from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

interface UserProfile {
  id: string;
  email: string;
  phone: string;
  full_name: string;
  role: string;
  is_verified: boolean;
  is_approved: boolean;
}

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { user, logout, isLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      if (user) {
        setProfile({
          id: user.id,
          email: user.email,
          phone: user.phone,
          full_name: user.full_name,
          role: user.role,
          is_verified: user.is_verified,
          is_approved: user.is_approved,
        });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingCenter}>
        <ActivityIndicator size="large" color="#4F8CFF" />
        <Text style={{ marginTop: 10, color: '#64748B' }}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <ProtectedRoute>
      <View style={styles.container}>
        {/* 🔹 PREMIUM CENTERED BLUE HEADER */}
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={{ width: 44 }} />
          <Text style={styles.headerTitle}>My Profile</Text>
          <TouchableOpacity onPress={() => Alert.alert('Coming Soon', 'Edit feature is under development.')}>
            <Ionicons name="create-outline" size={24} color="white" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

          {/* 🔹 PROFILE CARD */}
          <View style={styles.profileCard}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={50} color="#4F8CFF" />
            </View>
            <Text style={styles.userName}>{profile?.full_name || '—'}</Text>
            <Text style={styles.userEmail}>{profile?.email || '—'}</Text>

            <View style={styles.badgeRow}>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{profile?.role || 'Patient'}</Text>
              </View>
              {!!profile?.is_verified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#16A34A" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              )}
            </View>
          </View>

          {/* 🔹 ACTIONS SECTION */}
          <View style={styles.actionContainer}>
            <Text style={styles.sectionLabel}>Quick Actions</Text>

            {/* NAVIGATION TO DOCTOR SCREEN */}
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => navigation.navigate('Doctors')} // 🔹 CORRECT DIRECTORY
            >
              <View style={[styles.iconBg, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="medical" size={20} color="#4F8CFF" />
              </View>
              <Text style={styles.actionText}>Find & Book Doctor</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={() => navigation.navigate('Appointments')}>
              <View style={[styles.iconBg, { backgroundColor: '#F0FDF4' }]}>
                <Ionicons name="calendar" size={20} color="#16A34A" />
              </View>
              <Text style={styles.actionText}>My Appointments</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={() => navigation.navigate('HelpSupport')}>
              <View style={[styles.iconBg, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="help-circle-outline" size={20} color="#D97706" />
              </View>
              <Text style={styles.actionText}>Help Center</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={() => navigation.navigate('Settings')}>
              <View style={[styles.iconBg, { backgroundColor: '#F8FAFC' }]}>
                <Ionicons name="settings-outline" size={20} color="#64748B" />
              </View>
              <Text style={styles.actionText}>Settings</Text>
              <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          </View>

          {/* 🔹 LOGOUT */}
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={handleLogout}
            disabled={isLoading}
          >
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.logoutText}>Logout from Account</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </ProtectedRoute>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  loadingCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'white' },

  // 🔹 CENTERED BLUE HEADER
  header: {
    backgroundColor: '#4F8CFF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 40, // Deeper padding for the card overlap
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: 'white' },

  // 🔹 PROFILE CARD
  profileCard: {
    backgroundColor: 'white',
    marginHorizontal: 20,
    marginTop: 10, // Overlaps the blue header
    borderRadius: 24,
    padding: 25,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  avatarCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  userName: { fontSize: 22, fontWeight: '900', color: '#1E293B' },
  userEmail: { fontSize: 14, color: '#64748B', marginTop: 4 },
  badgeRow: { flexDirection: 'row', gap: 10, marginTop: 15 },
  roleBadge: { backgroundColor: '#4F8CFF', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  roleText: { color: 'white', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1, borderColor: '#DCFCE7' },
  verifiedText: { color: '#166534', fontSize: 11, fontWeight: '700', marginLeft: 4 },

  // 🔹 ACTIONS
  actionContainer: { paddingHorizontal: 20, marginTop: 25 },
  sectionLabel: { fontSize: 14, fontWeight: '800', color: '#94A3B8', marginBottom: 15, textTransform: 'uppercase', letterSpacing: 1 },
  actionItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 15, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: '#F1F5F9' },
  iconBg: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  actionText: { flex: 1, marginLeft: 15, fontSize: 15, fontWeight: '700', color: '#1E293B' },

  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingVertical: 20 },
  logoutText: { color: '#EF4444', fontSize: 15, fontWeight: '800', marginLeft: 10 },
});

export default ProfileScreen;