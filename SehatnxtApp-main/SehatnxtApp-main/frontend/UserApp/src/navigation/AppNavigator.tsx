import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import type { MainTabParamList } from './MainTabNavigator';
import type { ClinicSummary } from '../services/booking';
import MainTabNavigator from './MainTabNavigator';

// Screen Imports
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import CompleteProfileScreen from '../screens/auth/CompleteProfileScreen';
import BookAppointment from '../screens/BookAppointment';
import BookingSuccessScreen from '../screens/BookingSuccessScreen';
import DoctorDetails from '../screens/DoctorDetails';
import SettingsScreen from '../screens/SettingsScreen';
import InsightsScreen from '../screens/InsightsScreen';
import MedicineScreen from '../screens/MedicineScreen';
import LabTestScreen from '../screens/LabTestScreen';
import PaymentScreen from '../screens/PaymentScreen';
import LiveTrackingScreen from '../screens/LiveTrackingScreen';
import TermsScreen from '../screens/TermsScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import HelpSupportScreen from '../screens/HelpandSupport';

// 🔹 1. CORRECTED TYPE DEFINITION
export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  CompleteProfile: undefined;
  MainTabs: undefined | { screen?: keyof MainTabParamList; params?: any };
  Onboarding: undefined;
  LiveTracking: {
    doctorId?: string;
    queueDate?: string;
    doctorName?: string;
    clinicName?: string;
    myTokenNumber?: number;
  };
  DoctorProfile: {
    doctor: import('../services/booking').BookableDoctor;
    clinic?: ClinicSummary | null;
  };
  BookAppointment: { doctorId?: string; doctorName?: string; specialty?: string };
  Payment: {
    doctorId: string;
    doctorName: string;
    doctorFee: number;
    specialty: string;
    date: string;
    time: string;
    slotId: string;
    image: any;
  };
  BookingSuccess: {
    appointmentId: string;
    tokenNumber?: string;
    doctorName: string;
    specialty?: string;
    date: string;
    time: string;
    image: any;
    doctorId?: string;
    queueDate?: string;
  };
  Subscription: undefined;
  Settings: undefined;
  Insights: undefined;
  Medicine: undefined;
  LabTest: undefined;
  Terms: undefined;
  PrivacyPolicy: undefined;
  HelpSupport: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { isAuthenticated, isLoading, isOAuthHandshakePending, needsProfileCompletion } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  if (!splashDone) {
    return <SplashScreen onAnimationFinished={() => setSplashDone(true)} />;
  }

  if (isLoading || isOAuthHandshakePending) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#4F8CFF" />
      </View>
    );
  }

  const navKey = !isAuthenticated ? 'guest' : needsProfileCompletion ? 'complete-profile' : 'authed';
  const initialRoute = !isAuthenticated
    ? 'Login'
    : needsProfileCompletion
      ? 'CompleteProfile'
      : 'MainTabs';

  return (
    <NavigationContainer>
      <Stack.Navigator
        key={navKey}
        screenOptions={{ headerShown: false }}
        initialRouteName={initialRoute}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen
          name="CompleteProfile"
          component={CompleteProfileScreen}
          options={{ gestureEnabled: false, headerBackVisible: false }}
        />
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />
        <Stack.Screen name="DoctorProfile" component={DoctorDetails} />
        <Stack.Screen name="BookAppointment" component={BookAppointment} />
        <Stack.Screen name="Payment" component={PaymentScreen} />
        <Stack.Screen name="BookingSuccess" component={BookingSuccessScreen} />
        <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Insights" component={InsightsScreen} />
        <Stack.Screen name="Medicine" component={MedicineScreen} />
        <Stack.Screen name="LabTest" component={LabTestScreen} />
        <Stack.Screen name="Terms" component={TermsScreen} />
        <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
        <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}