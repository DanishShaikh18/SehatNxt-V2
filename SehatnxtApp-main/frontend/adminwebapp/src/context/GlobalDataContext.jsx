import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import api, { getAdminToken } from '@/services/api';
import { clearAllCache, getCache, setCache } from '@/utils/cache';

const TTL_MS = 300_000;
const CACHE_ME = 'global:admin:me';
const membersKey = (cid) => `global:admin:members:${cid}`;
const clinicKey = (cid) => `global:admin:clinic:${cid}`;

/** @type {Promise<any> | null} */
let meInflight = null;

const GlobalDataContext = createContext({
  currentUser: null,
  members: null,
  clinic: null,
  loading: false,
  refreshProfile: async () => {},
});

function clinicIdFromMe(me) {
  if (!me || typeof me !== 'object') return null;
  const raw =
    me.clinic_id ??
    me.clinicId ??
    me.profile?.clinic_id ??
    me.user?.clinic_id ??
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
    meInflight = api
      .get('/api/v1/auth/me')
      .then((res) => {
        const data = res.data;
        setCache(CACHE_ME, data, TTL_MS);
        return data;
      })
      .finally(() => {
        meInflight = null;
      });
  }
  return meInflight;
}

async function fetchMembersIfNeeded(clinicId) {
  if (!clinicId) return null;
  const hit = getCache(membersKey(clinicId));
  if (hit) return hit;
  try {
    const res = await api.get(`/api/v1/clinics/${clinicId}/members`);
    const data = res.data;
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
    const res = await api.get(`/api/v1/clinics/${clinicId}`);
    const data = res.data;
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
  const [loading, setLoading] = useState(() => Boolean(getAdminToken()));

  const bootstrap = useCallback(async () => {
    if (!getAdminToken()) {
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

      if (
        cid &&
        role &&
        role !== 'platform_admin' &&
        (role === 'doctor' || role === 'receptionist' || role === 'owner')
      ) {
        const [m, c] = await Promise.all([fetchMembersIfNeeded(cid), fetchClinicIfNeeded(cid)]);
        setMembers(m);
        setClinic(c);
      } else {
        setMembers(null);
        setClinic(cid ? await fetchClinicIfNeeded(cid) : null);
      }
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
    const onAuth = () => {
      clearAllCache();
      meInflight = null;
      setCurrentUser(null);
      setMembers(null);
      setClinic(null);
      if (getAdminToken()) void bootstrap();
      else setLoading(false);
    };
    window.addEventListener('sehatnxt-admin-auth', onAuth);
    return () => window.removeEventListener('sehatnxt-admin-auth', onAuth);
  }, [bootstrap]);

  const refreshProfile = useCallback(async () => {
    clearAllCache();
    meInflight = null;
    await bootstrap();
  }, [bootstrap]);

  const value = useMemo(
    () => ({
      currentUser,
      members,
      clinic,
      loading,
      refreshProfile,
    }),
    [currentUser, members, clinic, loading, refreshProfile],
  );

  return <GlobalDataContext.Provider value={value}>{children}</GlobalDataContext.Provider>;
}

export function useGlobalData() {
  return useContext(GlobalDataContext);
}
