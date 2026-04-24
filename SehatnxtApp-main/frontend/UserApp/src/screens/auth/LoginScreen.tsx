import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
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
import { googleSignInClientConfig } from '../../config/googleSignIn';
import { friendlyAuthErrorMessage, isAxiosNetworkError, LoginRequest } from '../../services/api';

const LoginScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { login, signInWithGoogle, isLoading } = useAuth();

  const [formData, setFormData] = useState<LoginRequest>({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);

  const emailValid = useMemo(
    () => formData.email.trim().length > 0 && /\S+@\S+\.\S+/.test(formData.email),
    [formData.email]
  );

  const handleLogin = async () => {
    if (!emailValid || !formData.password) {
      Alert.alert('Validation', 'Please enter a valid email and password.');
      return;
    }
    try {
      // Logic ensures we are logging in as a patient/user context
      await login(formData);
    } catch (error: any) {
      const detail = isAxiosNetworkError(error)
        ? 'Network error. Check Wi-Fi, EXPO_PUBLIC_API_URL, and backend server.'
        : friendlyAuthErrorMessage(error);
      Alert.alert('Login Failed', detail);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      if (__DEV__) {
        console.log('[Login] Google client env present:', {
          androidClientId: Boolean(googleSignInClientConfig.androidClientId),
          webClientId: Boolean(googleSignInClientConfig.webClientId),
          iosClientId: Boolean(googleSignInClientConfig.iosClientId),
        });
      }
      console.log('Google Button Clicked');
      await signInWithGoogle();
    } catch (error: any) {
      console.warn('Google button handler failed:', error);
      const detail = friendlyAuthErrorMessage(error);
      Alert.alert('Google Sign In', detail);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* WHITE HEADER SECTION */}
        <View style={[styles.headerWrap, { paddingTop: insets.top + 40 }]}>
          <View style={styles.logoShell}>
            <Image 
              source={require('../../assets/public/Sehatnxtlogo.png')} 
              style={styles.logo} 
              resizeMode="contain" 
            />
          </View>
        </View>

        {/* LOGIN CARD */}
        <View style={styles.card}>
          <Text style={styles.formTitle}>Sign In</Text>

          <Text style={styles.fieldLabel}>Email Address</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="mail-outline" size={20} color="#94A3B8" />
            <TextInput
              style={styles.input}
              placeholder="e.g., user@example.com"
              placeholderTextColor="#A0AEC0"
              value={formData.email}
              onChangeText={(v) => setFormData((p) => ({ ...p, email: v }))}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
          {formData.email.length > 0 && !emailValid && (
            <Text style={styles.errorText}>Enter a valid email.</Text>
          )}

          <Text style={[styles.fieldLabel, { marginTop: 20 }]}>Password</Text>
          <View style={styles.inputWrap}>
            <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" />
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor="#A0AEC0"
              value={formData.password}
              onChangeText={(v) => setFormData((p) => ({ ...p, password: v }))}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword((s) => !s)}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={isLoading}>
            <Text style={styles.primaryBtnText}>{isLoading ? 'Signing In...' : 'Sign In'}</Text>
          </TouchableOpacity>

          <Text style={styles.legalNotice}>
            By continuing, you agree to our{' '}
            <Text style={styles.legalLink} onPress={() => navigation.navigate('Terms')}>
              Terms & Conditions
            </Text>{' '}
            and{' '}
            <Text style={styles.legalLink} onPress={() => navigation.navigate('PrivacyPolicy')}>
              Privacy Policy
            </Text>
            .
          </Text>

          <View style={styles.bottomRow}>
            <Text style={styles.bottomText}>
              Don&apos;t have an account?{' '}
              <Text style={styles.bottomLink} onPress={() => navigation.navigate('Register')}>
                Join Sehat Nxt
              </Text>
            </Text>
          </View>
        </View>

        {/* QUICK CONNECT */}
        <View style={styles.quickConnectWrap}>
          <View style={styles.divider} />
          <Text style={styles.quickText}>Quick Connect</Text>
          <View style={styles.divider} />
        </View>

        <View style={styles.socialRow}>
          <TouchableOpacity style={styles.socialBtnWide} onPress={handleGoogleLogin} disabled={isLoading}>
            <View style={styles.socialBtnInner}>
              <Ionicons name="logo-google" size={22} color="#EA4335" />
              <Text style={styles.socialBtnText}>Continue with Google</Text>
            </View>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' }, // Main background white
  scrollContent: { paddingBottom: 40 },
  headerWrap: {
    backgroundColor: '#FFFFFF', // Logo area is now white
    alignItems: 'center',
    paddingBottom: 60,
  },
  logoShell: {
    width: 124,
    height: 124,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  logo: { width: 112, height: 112 },
  
  card: {
    marginHorizontal: 24,
    marginTop: -30,
    backgroundColor: 'white',
    borderRadius: 48, // Premium Large Radius
    padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 8,
  },
  formTitle: { fontSize: 24, color: '#0F172A', fontWeight: '900', marginBottom: 24 },
  fieldLabel: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, color: '#94A3B8', fontWeight: '800', marginBottom: 8 },
  inputWrap: {
    height: 60,
    borderRadius: 24, // Input specific radius
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: { flex: 1, marginLeft: 12, fontSize: 16, color: '#0F172A', fontWeight: '600' },
  errorText: { color: '#EF4444', marginTop: 6, fontSize: 12, fontWeight: '600' },
  
  primaryBtn: {
    marginTop: 32,
    height: 60,
    borderRadius: 48, // Button matches card radius
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: { color: 'white', fontWeight: '900', fontSize: 18 },
  legalNotice: {
    marginTop: 14,
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '500',
  },
  legalLink: {
    color: '#3B82F6',
    fontWeight: '800',
  },
  
  bottomRow: { marginTop: 24, flexDirection: 'row', justifyContent: 'center' },
  bottomText: { color: '#64748B', fontSize: 14, fontWeight: '600' },
  bottomLink: { color: '#3B82F6', fontSize: 14, fontWeight: '900' },
  
  quickConnectWrap: { marginTop: 40, marginHorizontal: 40, flexDirection: 'row', alignItems: 'center' },
  divider: { flex: 1, height: 1, backgroundColor: '#F1F5F9' },
  quickText: { marginHorizontal: 16, color: '#CBD5E1', fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  
  socialRow: { marginTop: 24, paddingHorizontal: 24 },
  socialBtnWide: {
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  socialBtnText: {
    color: '#334155',
    fontSize: 16,
    fontWeight: '800',
  },
});

export default LoginScreen;