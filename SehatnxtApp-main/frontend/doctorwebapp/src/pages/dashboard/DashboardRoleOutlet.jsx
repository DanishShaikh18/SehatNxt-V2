import { useSyncExternalStore } from 'react';
import { LS, readUserData } from '@/lib/approvalPipeline';
import MainDoctorDashboard from './MainDoctorDashboard';
import DoctorDashboard from './DoctorDashboard';
import ReceptionistDashboard from './ReceptionistDashboard';

function subscribe(cb) {
  const h = () => cb();
  window.addEventListener('storage', h);
  window.addEventListener('sehatnxt-session', h);
  return () => {
    window.removeEventListener('storage', h);
    window.removeEventListener('sehatnxt-session', h);
  };
}

function readRole() {
  return localStorage.getItem(LS.user_role);
}

function readIsOwner() {
  return localStorage.getItem(LS.is_owner) === 'true';
}

/**
 * Picks the overview dashboard by persisted role and remounts when role/session changes.
 * Clinic owners always get MainDoctorDashboard; sub-doctors (staff) get DoctorDashboard.
 */
export default function DashboardRoleOutlet() {
  const role = useSyncExternalStore(subscribe, readRole, readRole);
  const isOwner = useSyncExternalStore(
    subscribe,
    readIsOwner,
    readIsOwner
  );
  const userId = readUserData().id || readUserData().email || 'session';
  const mountKey = `${role || 'unknown'}-${userId}`;

  if (role === 'receptionist') {
    return <ReceptionistDashboard key={mountKey} />;
  }
  if (isOwner || role === 'owner') {
    return <MainDoctorDashboard key={mountKey} />;
  }
  if (role === 'doctor') {
    return <DoctorDashboard key={mountKey} />;
  }
  return <MainDoctorDashboard key={mountKey} />;
}
