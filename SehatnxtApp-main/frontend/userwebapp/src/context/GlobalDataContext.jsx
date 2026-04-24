import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import apiService from '@/services/api';
import { clearAllCache, getCache, setCache } from '@/utils/cache';

const TTL_MS = 300_000;
const CACHE_ME = 'global:user:me';
const membersKey = (cid) => `global:user:members:${cid}`;
const clinicKey = (cid) => `global:user:clinic:${cid}`;

/** @type {Promise<any> | null} */
let meInflight = null;

const GlobalDataContext = createContext({
  currentUser: null,
  members: null,
  clinic: null,
  clinicId: null,
  loading: false,
  refreshProfile: async () => {},
});

function getAccessToken() {
  return typeof localStorage !== 'undefined' ? localStorage.getItem('access_token') : null;
}

function clinicIdFromMe(me) {
  if (!me || typeof me !== 'object') return null;
  const raw =
    me.clinic_id ??
    me.clinicId ??
    me.profile?.clinic_id ??
    me.user?.clinic_id ??
    me.user?.profile?.clinic_id ??
    null;
  return raw != null && String(raw) !== '' ? String(raw) : null;
}

function roleFromMe(me) {
  if (!me || typeof me !== 'object') return '';
  return String(me.user_role ?? me.role ?? me.user?.role ?? '').toLowerCase();
}

async function fetchMe() {
  const hit = getCache(CACHE_ME);
  if (hit) return hit;

  if (!meInflight) {
    meInflight = apiService
      .get('/auth/me')
      .then((data) => {
        setCache(CACHE_ME, data, TTL_MS);
        return data;
      })
      .finally(() => {
        meInflight = null;
      });
  }
  return meInflight;
}

async function fetchMembersIfNeeded(clinicId, role) {
  if (!clinicId) return null;
  if (!role || role === 'patient') return null;

  const hit = getCache(membersKey(clinicId));
  if (hit) return hit;

  try {
    const data = await apiService.get(`/clinics/${clinicId}/members`);
    setCache(membersKey(clinicId), data, TTL_MS);
    return data;
  } catch {
    return null;
  }
}

async function fetchClinicIfNeeded(clinicId) {
  if (!clinicId) return null;
  const hit = getCache(clinicKey(clinicId));
  if (hit) return hit;
  try {
    const data = await apiService.get(`/clinics/${clinicId}`);
    setCache(clinicKey(clinicId), data, TTL_MS);
    return data;
  } catch {
    return null;
  }
}

export function GlobalDataProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [members, setMembers] = useState(null);
  const [clinic, setClinic] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAccessToken()));

  const bootstrap = useCallback(async () => {
    if (!getAccessToken()) {
      clearAllCache();
      setCurrentUser(null);
      setMembers(null);
      setClinic(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const me = await fetchMe();
      setCurrentUser(me);
      const cid = clinicIdFromMe(me);
      const role = roleFromMe(me);

      const [m, c] = await Promise.all([
        fetchMembersIfNeeded(cid, role),
        fetchClinicIfNeeded(cid),
      ]);
      setMembers(m);
      setClinic(c);
    } catch {
      setCurrentUser(null);
      setMembers(null);
      setClinic(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'access_token' && !e.newValue) {
        clearAllCache();
        meInflight = null;
        setCurrentUser(null);
        setMembers(null);
        setClinic(null);
        setLoading(false);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const refreshProfile = useCallback(async () => {
    clearAllCache();
    meInflight = null;
    await bootstrap();
  }, [bootstrap]);

  const clinicId = useMemo(() => clinicIdFromMe(currentUser), [currentUser]);

  const value = useMemo(
    () => ({
      currentUser,
      members,
      clinic,
      clinicId,
      loading,
      refreshProfile,
    }),
    [currentUser, members, clinic, clinicId, loading, refreshProfile],
  );

  return <GlobalDataContext.Provider value={value}>{children}</GlobalDataContext.Provider>;
}

export function useGlobalData() {
  return useContext(GlobalDataContext);
}
