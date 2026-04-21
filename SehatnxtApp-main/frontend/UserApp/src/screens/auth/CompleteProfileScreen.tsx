import { Ionicons } from '@expo/vector-icons';
import { CommonActions, useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';

const CompleteProfileScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user, completeProfile, isLoading } = useAuth();

  const [fullName, setFullName] = useState(() => {
    const n = String(user?.full_name || '').trim();
    if (!n || /^new patient$/i.test(n) || n.toLowerCase() === 'patient') return '';
    return n;
  });
  const [phone, setPhone] = useState(() => String(user?.phone || '').trim());

  const canSave = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    return fullName.trim().length >= 2 && digits.length >= 10;
  }, [fullName, phone]);

  const onSave = async () => {
    if (!canSave) {
      Alert.alert('Validation', 'Enter your full name and a valid phone number.');
      return;
    }
    try {
      await completeProfile(fullName.trim(), phone.trim());
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'MainTabs' }],
        })
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not save profile.';
      Alert.alert('Profile', msg);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.headerWrap, { paddingTop: insets.top + 32 }]}>
          <View style={styles.logoShell}>
            <Image
              source={require('../../assets/public/Sehatnxtlogo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.formTitle}>Complete your profile</Text>
          <Text style={styles.sub}>
            We need your name and phone so clinics can reach you about your visit.
          </Text>

          <Text style={styles.fieldLabel}>Full name</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />
          </View>

          <Text style={styles.fieldLabel}>Phone</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              placeholder="10-digit mobile number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, !canSave && styles.primaryBtnDisabled]}
            onPress={() => void onSave()}
            disabled={!canSave || isLoading}
          >
            <Text style={styles.primaryBtnText}>{isLoading ? 'Saving…' : 'Continue'}</Text>
            <Ionicons name="arrow-forward" size={20} color="white" style={{ marginLeft: 8 }} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { paddingBottom: 40 },
  headerWrap: { alignItems: 'center' },
  logoShell: { marginBottom: 8 },
  logo: { width: 160, height: 56 },
  card: {
    marginHorizontal: 20,
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  formTitle: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginBottom: 8 },
  sub: { fontSize: 14, color: '#64748B', marginBottom: 20, lineHeight: 20 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 6 },
  inputWrap: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    marginBottom: 16,
  },
  input: { paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#0F172A' },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: '#4F8CFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: 'white', fontWeight: '800', fontSize: 16 },
});

export default CompleteProfileScreen;
