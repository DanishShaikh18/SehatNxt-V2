import React, { Suspense, useSyncExternalStore } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LS } from '@/lib/approvalPipeline';
import { Toaster } from 'sonner';

const Splash = React.lazy(() => import('./pages/auth/Splash'));
const DashboardLayout = React.lazy(() => import('./components/layout/DashboardLayout'));
const Login = React.lazy(() => import('./pages/auth/Login'));
const Register = React.lazy(() => import('./pages/auth/Register'));
const DashboardRoleOutlet = React.lazy(() => import('./pages/dashboard/DashboardRoleOutlet'));
const Patients = React.lazy(() => import('./components/patients/Patients'));
const Profile = React.lazy(() => import('./pages/Profile/Profile'));
const Settings = React.lazy(() => import('./pages/Settings/Settings'));
const ApprovalPending = React.lazy(() => import('./pages/auth/ApprovalPending'));
const QueueManagement = React.lazy(() => import('./pages/queue/QueueManagement'));
const AssignPatient = React.lazy(() => import('./pages/queue/AssignPatient'));
const WalkInAddRoute = React.lazy(() => import('./pages/patients/WalkInAddRoute'));
const CreateBreak = React.lazy(() => import('./pages/clinic/CreateBreak'));
const ClinicPage = React.lazy(() => import('./pages/clinic/ClinicPage'));
const CreateClinic = React.lazy(() => import('./pages/clinic/CreateClinic'));
const JoinClinic = React.lazy(() => import('./pages/clinic/JoinClinic'));
const PathSelector = React.lazy(() => import('./pages/clinic/PathSelector'));
const StaffPendingApproval = React.lazy(() => import('./pages/auth/StaffPendingApproval'));
const PlatformAdminLogin = React.lazy(() => import('./pages/admin/PlatformAdminLogin'));
const VerificationQueue = React.lazy(() => import('./pages/admin/VerificationQueue'));
const AuthGate = React.lazy(() => import('@/components/auth/RouteGuards').then((m) => ({ default: m.AuthGate })));
const GuestOnly = React.lazy(() => import('@/components/auth/RouteGuards').then((m) => ({ default: m.GuestOnly })));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
    </div>
  );
}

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
        <Suspense fallback={<RouteLoadingFallback />}>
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
        </Suspense>
        <Toaster richColors position="top-center" />
      </div>
    </Router>
  );
}

export default App;
