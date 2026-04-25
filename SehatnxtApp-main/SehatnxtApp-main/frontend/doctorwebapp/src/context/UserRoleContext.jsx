import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { LS } from '@/lib/approvalPipeline';

const UserRoleContext = createContext({
  role: null,
  isOwner: false,
  isClinicOwner: false,
  isDoctor: false,
  isReceptionist: false,
});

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

function readIsClinicOwner() {
  return localStorage.getItem(LS.is_owner) === 'true';
}

export function UserRoleProvider({ children }) {
  const role = useSyncExternalStore(subscribe, readRole, () => null);
  const isClinicOwner = useSyncExternalStore(subscribe, readIsClinicOwner, () => false);

  const value = useMemo(() => {
    const isOwner = role === 'owner';
    const isDoctor = role === 'doctor' || isOwner;
    const isReceptionist = role === 'receptionist';
    return { role, isOwner, isClinicOwner, isDoctor, isReceptionist };
  }, [role, isClinicOwner]);

  return <UserRoleContext.Provider value={value}>{children}</UserRoleContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUserRole() {
  return useContext(UserRoleContext);
}
