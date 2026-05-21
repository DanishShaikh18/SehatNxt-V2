import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import { LS } from '@/lib/approvalPipeline';
import { Toaster } from 'sonner';
import Splash from './pages/auth/Splash';
import DashboardLayout from './components/layout/DashboardLayout';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import DashboardRoleOutlet from './pages/dashboard/DashboardRoleOutlet';
import Patients from './components/patients/Patients';
import Profile from './pages/Profile/Profile';
import Settings from './pages/Settings/Settings';
import ApprovalPending from './pages/auth/ApprovalPending';
import QueueManagement from './pages/queue/QueueManagement';
import AssignPatient from './pages/queue/AssignPatient';
import WalkInAddRoute from './pages/patients/WalkInAddRoute';
import CreateBreak from './pages/clinic/CreateBreak';
import ClinicPage from './pages/clinic/ClinicPage';
import CreateClinic from './pages/clinic/CreateClinic';
import JoinClinic from './pages/clinic/JoinClinic';
import PathSelector from './pages/clinic/PathSelector';
import StaffPendingApproval from './pages/auth/StaffPendingApproval';
import PlatformAdminLogin from './pages/admin/PlatformAdminLogin';
import VerificationQueue from './pages/admin/VerificationQueue';
import { AuthGate, GuestOnly } from '@/components/auth/RouteGuards';
import DoctorOnlineConsultations from './pages/appointments/DoctorOnlineConsultations';

function SettingsOrRedirect() {
  return <Settings />;
}

function routeSubscribe(cb) {
  const h = () => cb();
  window.addEventListener('storage', h);
  window.addEventListener('sehatnxt-session', h);
  return () => {
    window.removeEventListener('storage', h);
    window.removeEventListener('sehatnxt-session', h);
  };
}

function readRouteRole() {
  return localStorage.getItem(LS.user_role);
}

function readRouteClinicOwner() {
  return localStorage.getItem(LS.is_owner) === 'true';
}

function QueueStaffRoute({ children }) {
  const role = useSyncExternalStore(routeSubscribe, readRouteRole, () => null);
  const isClinicOwner = useSyncExternalStore(routeSubscribe, readRouteClinicOwner, () => false);
  if (role === 'doctor' && !isClinicOwner) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50 font-jakarta text-slate-950 antialiased">
        <Routes>
          <Route path="/" element={<Navigate to="/splash" replace />} />
          <Route path="/splash" element={<Splash />} />
          <Route
            path="/login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnly>
                <Register />
              </GuestOnly>
            }
          />

          <Route element={<AuthGate />}>
            <Route path="/approval-pending" element={<ApprovalPending />} />
            <Route path="/staff-pending" element={<StaffPendingApproval />} />
            <Route path="/onboarding" element={<PathSelector />} />
            <Route path="/onboarding/path-selector" element={<Navigate to="/onboarding" replace />} />
            <Route path="/onboarding/create-clinic" element={<CreateClinic />} />
            <Route path="/onboarding/join-clinic" element={<JoinClinic />} />
            <Route path="/onboarding/find-clinic" element={<JoinClinic />} />
            <Route path="/onboarding/enter-code" element={<Navigate to="/onboarding/find-clinic" replace />} />
            <Route path="/onboarding/enter-clinic-code" element={<Navigate to="/onboarding/find-clinic" replace />} />
            <Route path="/hospital-path" element={<Navigate to="/onboarding" replace />} />
            <Route path="/choose-path" element={<Navigate to="/onboarding" replace />} />
            <Route path="/join-clinic" element={<Navigate to="/onboarding/join-clinic" replace />} />
            <Route path="/setup-clinic" element={<Navigate to="/onboarding/create-clinic" replace />} />
            <Route path="/clinic-onboarding" element={<Navigate to="/onboarding" replace />} />

            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardRoleOutlet />} />
              <Route
                path="queue"
                element={
                  <QueueStaffRoute>
                    <QueueManagement />
                  </QueueStaffRoute>
                }
              />
              <Route
                path="queue/assign"
                element={
                  <QueueStaffRoute>
                    <AssignPatient />
                  </QueueStaffRoute>
                }
              />
              <Route path="patients" element={<Patients />} />
              <Route path="patients/add" element={<WalkInAddRoute />} />
              <Route path="breaks" element={<CreateBreak />} />
              <Route path="clinic" element={<ClinicPage />} />
              <Route path="add-patient" element={<Navigate to="/dashboard/patients/add" replace />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<SettingsOrRedirect />} />
            </Route>
            <Route path="/doctor" element={<DashboardLayout />}>
              <Route path="online-consultations" element={<DoctorOnlineConsultations />} />
            </Route>
          </Route>

          {/* Legacy / removed nav targets → dashboard */}
          <Route path="/dashboard/staff" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/appointments" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/prescriptions" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/earnings" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/reviews" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/export" element={<Navigate to="/dashboard" replace />} />
          <Route path="/queue-control" element={<Navigate to="/dashboard" replace />} />
          <Route path="/patients/add" element={<Navigate to="/dashboard/patients/add" replace />} />

          <Route path="/platform-admin" element={<PlatformAdminLogin />} />
          <Route path="/platform-admin/verify-queue" element={<VerificationQueue />} />

          <Route path="*" element={<Navigate to="/splash" replace />} />
        </Routes>
        <Toaster richColors position="top-center" />
      </div>
    </Router>
  );
}

export default App;
