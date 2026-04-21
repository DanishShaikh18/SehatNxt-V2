import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { friendlyAuthErrorMessage, isAxiosNetworkError } from '../../services/api';

interface RegisterFormData {
  email: string;
  password: string;
  confirmPassword: string;
  full_name: string;
  phone: string;
  preferred_language?: string;
}

type FormErrors = Partial<Record<keyof RegisterFormData, string>>;

const RegisterScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { register, isLoading } = useAuth();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [formData, setFormData] = useState<RegisterFormData>({
    email: '',
    password: '',
    confirmPassword: '',
    full_name: '',
    phone: '',
    preferred_language: 'en',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  const totalSteps = 2;
  const emailValid = useMemo(() => /\S+@\S+\.\S+/.test(formData.email), [formData.email]);
  const confirmMatches = useMemo(
    () => formData.confirmPassword.length === 0 || formData.confirmPassword === formData.password,
    [formData.confirmPassword, formData.password]
  );

  const setField = (field: keyof RegisterFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateStep = (step: number) => {
    const nextErrors: FormErrors = {};
    if (step === 1) {
      if (!formData.email.trim() || !emailValid) nextErrors.email = 'Enter a valid email address.';
      if (!formData.password || formData.password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
      if (!formData.confirmPassword || !confirmMatches) nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (step === 2) {
      if (!formData.full_name.trim()) nextErrors.full_name = 'Full name is required.';
      if (!formData.phone.trim()) nextErrors.phone = 'Phone number is required.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitRegister = async () => {
    try {
      await register({
        email: formData.email.trim(),
        password: formData.password,
        full_name: formData.full_name.trim(),
        phone: formData.phone.trim(),
        role: 'patient', // HARDCODED: Exclusively for the UserApp
        preferred_language: formData.preferred_language || 'en',
      });
    } catch (error: any) {
      const detail = isAxiosNetworkError(error)
        ? 'Network error. Check Wi-Fi, EXPO_PUBLIC_API_URL, and backend server.'
        : friendlyAuthErrorMessage(error);
      Alert.alert('Registration Failed', detail);
    }
  };

  const onNext = () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < totalSteps) setCurrentStep((s) => s + 1);
    else void submitRegister();
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* WHITE LOGO HEADER */}
        <View style={[styles.headerWrap, { paddingTop: insets.top + 20 }]}>
          <View style={styles.logoShell}>
            <Image 
              source={require('../../assets/public/Sehatnxtlogo.png')} 
              style={styles.logo} 
              resizeMode="contain" 
            />
          </View>
        </View>

        {/* REGISTRATION CARD */}
        <View style={styles.card}>
          {/* SLIM ELEGANT PROGRESS LINE */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(currentStep / totalSteps) * 100}%` }]} />
          </View>

          <Text style={styles.stepLabel}>Step {currentStep} of {totalSteps}</Text>
          <Text style={styles.title}>Create Your Account</Text>
          <Text style={styles.subtitle}>Let's start with your basic information</Text>

          {currentStep === 1 ? (
            <>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Email address"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={formData.email}
                  onChangeText={(v) => setField('email', v)}
                />
              </View>
              {errors.email ? <Text style={styles.error}>{errors.email}</Text> : null}

              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPassword}
                  value={formData.password}
                  onChangeText={(v) => setField('password', v)}
                />
                <TouchableOpacity onPress={() => setShowPassword((s) => !s)}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              {errors.password ? <Text style={styles.error}>{errors.password}</Text> : null}

              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showConfirmPassword}
                  value={formData.confirmPassword}
                  onChangeText={(v) => setField('confirmPassword', v)}
                />
                <TouchableOpacity onPress={() => setShowConfirmPassword((s) => !s)}>
                  <Ionicons name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              {!confirmMatches ? <Text style={styles.error}>Passwords do not match.</Text> : null}
            </>
          ) : (
            <>
              <View style={styles.inputWrap}>
                <Ionicons name="person-outline" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Full name"
                  placeholderTextColor="#94A3B8"
                  value={formData.full_name}
                  onChangeText={(v) => setField('full_name', v)}
                />
              </View>
              {errors.full_name ? <Text style={styles.error}>{errors.full_name}</Text> : null}

              <View style={styles.inputWrap}>
                <Ionicons name="call-outline" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.input}
                  placeholder="Phone number"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  value={formData.phone}
                  onChangeText={(v) => setField('phone', v)}
                />
              </View>
              {errors.phone ? <Text style={styles.error}>{errors.phone}</Text> : null}
            </>
          )}

          <View style={styles.actions}>
            {[
              currentStep > 1 ? (
                <TouchableOpacity
                  key="back"
                  style={styles.backBtn}
                  onPress={() => setCurrentStep((s) => s - 1)}
                  disabled={isLoading}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              ) : null,
              <TouchableOpacity
                key="next"
                style={[styles.nextBtn, currentStep > 1 ? { flex: 2 } : { flex: 1 }]}
                onPress={onNext}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text style={styles.nextBtnText}>
                    {currentStep === totalSteps ? 'Create Account' : 'Next Step'}
                  </Text>
                )}
              </TouchableOpacity>,
            ]}
          </View>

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

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Already have an account?{' '}
              <Text style={styles.footerLink} onPress={() => navigation.navigate('Login')}>
                Sign In
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { paddingBottom: 40 },
  
  headerWrap: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    paddingBottom: 40,
  },
  logoShell: {
    width: 120,
    height: 120,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  logo: { width: 104, height: 104 },

  card: {
    marginHorizontal: 16,
    marginTop: -10,
    backgroundColor: 'white',
    borderRadius: 48, // Premium Large Radius
    padding: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  
  progressTrack: { height: 4, backgroundColor: '#F1F5F9', borderRadius: 2, overflow: 'hidden', marginBottom: 20 },
  progressFill: { height: 4, backgroundColor: '#3B82F6' },
  
  stepLabel: { textAlign: 'center', color: '#94A3B8', fontWeight: '800', fontSize: 12, textTransform: 'uppercase', marginBottom: 8 },
  title: { textAlign: 'center', fontSize: 24, fontWeight: '900', color: '#0F172A' },
  subtitle: { textAlign: 'center', color: '#64748B', fontSize: 14, marginTop: 4, marginBottom: 24, fontWeight: '500' },
  
  inputWrap: {
    height: 58,
    borderRadius: 24, // Input specific radius
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  input: { flex: 1, marginLeft: 12, fontSize: 15, color: '#0F172A', fontWeight: '600' },
  error: { color: '#EF4444', fontSize: 12, marginTop: -8, marginBottom: 12, marginLeft: 4, fontWeight: '600' },
  
  actions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  backBtn: {
    flex: 1,
    height: 58,
    borderRadius: 48,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  backBtnText: { color: '#64748B', fontWeight: '800', fontSize: 16 },
  nextBtn: {
    height: 58,
    borderRadius: 48,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  nextBtnText: { color: 'white', fontWeight: '900', fontSize: 18 },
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
  
  footer: { marginTop: 24, flexDirection: 'row', justifyContent: 'center' },
  footerText: { color: '#64748B', fontSize: 14, fontWeight: '600' },
  footerLink: { color: '#3B82F6', fontSize: 14, fontWeight: '900' },
});

export default RegisterScreen;