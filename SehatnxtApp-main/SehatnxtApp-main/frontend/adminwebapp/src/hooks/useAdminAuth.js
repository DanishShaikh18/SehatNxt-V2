import { useCallback, useSyncExternalStore } from 'react';
import { adminLogout, isAdminSession } from '@/services/authService';

function subscribe(callback) {
  const h = () => callback();
  window.addEventListener('storage', h);
  window.addEventListener('sehatnxt-admin-auth', h);
  return () => {
    window.removeEventListener('storage', h);
    window.removeEventListener('sehatnxt-admin-auth', h);
  };
}

function getSnapshot() {
  return isAdminSession();
}

function getServerSnapshot() {
  return false;
}

export function useAdminAuth() {
  const authed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const logout = useCallback(() => {
    adminLogout();
    window.dispatchEvent(new Event('storage'));
  }, []);

  return { authed, logout, isAuthed: authed };
}
