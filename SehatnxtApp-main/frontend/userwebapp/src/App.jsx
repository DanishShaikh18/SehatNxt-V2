import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

// Stub imports for all screens based on native app
import HomeScreen from './pages/HomeScreen';
import DoctorsScreen from './pages/DoctorsScreen';
import DoctorDetails from './pages/DoctorDetails';
import AppointmentsScreen from './pages/AppointmentsScreen';
import BookAppointment from './pages/BookAppointment';
import BookingSuccessScreen from './pages/BookingSuccessScreen';
import LiveTrackingScreen from './pages/LiveTrackingScreen';
import PaymentScreen from './pages/PaymentScreen';
import ProfileScreen from './pages/ProfileScreen';
import SettingsScreen from './pages/SettingsScreen';
import ComingSoonScreen from './pages/ComingSoonScreen';
import LabTestScreen from './pages/LabTestScreen';
import MedicineScreen from './pages/MedicineScreen';
import TermsScreen from './pages/TermsScreen';
import PrivacyScreen from './pages/PrivacyScreen';
import HelpandSupport from './pages/HelpandSupport';

import DeskLayout from './pages/dashboard/DeskLayout';
import ReceptionistDashboard from './pages/dashboard/ReceptionistDashboard';
import LiveQueueView from './pages/dashboard/LiveQueueView';
import AssignPatientView from './pages/dashboard/AssignPatientView';
import PatientSearchView from './pages/dashboard/PatientSearchView';
import BreakManagementView from './pages/dashboard/BreakManagementView';
import StaffDeskGate from './components/StaffDeskGate';

import LoginScreen from './pages/auth/LoginScreen';
import RegisterScreen from './pages/auth/RegisterScreen';
import CompleteProfileScreen from './pages/auth/CompleteProfileScreen';

import ProtectedRoute from './components/ProtectedRoute';
import AppInstallBanner from './components/AppInstallBanner';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50 flex flex-col font-sans antialiased">
          <AppInstallBanner />
          <main className="flex-1 w-full bg-white overflow-y-auto">
            <Routes>
              {/* Auth Routes */}
              <Route path="/login" element={<LoginScreen />} />
              <Route path="/register" element={<RegisterScreen />} />
              <Route path="/complete-profile" element={<CompleteProfileScreen />} />

              {/* Public legal (linked from auth screens) */}
              <Route path="/terms" element={<TermsScreen />} />
              <Route path="/privacy" element={<PrivacyScreen />} />

              {/* Protected Main Routes */}
              <Route path="/" element={<ProtectedRoute><HomeScreen /></ProtectedRoute>} />
              <Route path="/doctors" element={<ProtectedRoute><DoctorsScreen /></ProtectedRoute>} />
              <Route path="/doctor/:id" element={<ProtectedRoute><DoctorDetails /></ProtectedRoute>} />
              <Route path="/book/:id" element={<ProtectedRoute><BookAppointment /></ProtectedRoute>} />
              <Route path="/payment" element={<ProtectedRoute><PaymentScreen /></ProtectedRoute>} />
              <Route path="/success" element={<ProtectedRoute><BookingSuccessScreen /></ProtectedRoute>} />
              <Route path="/booking-success" element={<ProtectedRoute><BookingSuccessScreen /></ProtectedRoute>} />
              <Route path="/appointments" element={<ProtectedRoute><AppointmentsScreen /></ProtectedRoute>} />
              <Route path="/lab-tests" element={<ProtectedRoute><LabTestScreen /></ProtectedRoute>} />
              <Route path="/medicines" element={<ProtectedRoute><MedicineScreen /></ProtectedRoute>} />
              <Route path="/tracking" element={<ProtectedRoute><LiveTrackingScreen /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfileScreen /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><SettingsScreen /></ProtectedRoute>} />
              <Route path="/coming-soon" element={<ProtectedRoute><ComingSoonScreen /></ProtectedRoute>} />
              <Route path="/help" element={<ProtectedRoute><HelpandSupport /></ProtectedRoute>} />

              <Route
                path="/desk"
                element={
                  <ProtectedRoute>
                    <StaffDeskGate>
                      <DeskLayout />
                    </StaffDeskGate>
                  </ProtectedRoute>
                }
              >
                <Route index element={<ReceptionistDashboard />} />
                <Route path="queue" element={<LiveQueueView />} />
                <Route path="assign" element={<AssignPatientView />} />
                <Route path="patients" element={<PatientSearchView />} />
                <Route path="breaks" element={<BreakManagementView />} />
              </Route>
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
