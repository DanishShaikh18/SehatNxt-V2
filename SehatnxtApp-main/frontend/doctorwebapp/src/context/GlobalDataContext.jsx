import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getAccessToken } from '@/services/api';
import { fetchProfileAndResolveClinic, resolveClinicId } from '@/services/userProfile';
import { fetchClinicMembers, fetchClinicById } from '@/services/clinicApi';
import { applyProfileToSession } from '@/lib/approvalPipeline';
import { useUserRole } from '@/context/UserRoleContext';
import { getCache, setCache, clearCache, clearAllCache } from '@/utils/cache';

const TTL_MS = 300_000;
const CACHE_ME = 'global:staff:me';
const membersKey = (cid) => `global:staff:members:${cid}`;
const clinicKey = (cid) => `global:staff:clinic:${cid}`;

/** @type {Promise<{ profile: any; clinicId: string | null }> | null} */
let meInflight = null;

const GlobalDataContext = createContext({
  currentUser: null,
  members: null,
  clinic: null,
  loading: false,
  clinicId: null,
  membersLoading: false,
  refreshProfile: async () => {},
  refreshMembers: async () => null,
});

async function loadMeResolved() {
  const hit = getCache(CACHE_ME);
  if (hit) return hit;

  if (!meInflight) {
    meInflight = fetchProfileAndResolveClinic()
      .then((res) => {
        setCache(CACHE_ME, res, TTL_MS);
        return res;
      })
      .finally(() => {
        meInflight = null;
      });
  }
  return meInflight;
}

/** @type {Map<string, Promise<any>>} */
const membersInflight = new Map();

async function fetchMembersNetwork(clinicId) {
  const data = await fetchClinicMembers(clinicId);
  setCache(membersKey(clinicId), data, TTL_MS);
  return data;
}

function loadMembersDeduped(clinicId) {
  const hit = getCache(membersKey(clinicId));
  if (hit) return Promise.resolve(hit);

  const existing = membersInflight.get(clinicId);
  if (existing) return existing;

  const p = fetchMembersNetwork(clinicId).finally(() => {
    membersInflight.delete(clinicId);
  });
  membersInflight.set(clinicId, p);
  return p;
}

/** @type {Map<string, Promise<any>>} */
const clinicInflight = new Map();

async function fetchClinicNetwork(clinicId) {
  const data = await fetchClinicById(clinicId);
  setCache(clinicKey(clinicId), data, TTL_MS);
  return data;
}

function loadClinicDeduped(clinicId) {
  const hit = getCache(clinicKey(clinicId));
  if (hit) return Promise.resolve(hit);

  const existing = clinicInflight.get(clinicId);
  if (existing) return existing;

  const p = fetchClinicNetwork(clinicId).finally(() => {
    clinicInflight.delete(clinicId);
  });
  clinicInflight.set(clinicId, p);
  return p;
}

export function GlobalDataProvider({ children }) {
  const { isOwner, isReceptionist } = useUserRole();
  const canFetchMembers = isOwner || isReceptionist;

  const [currentUser, setCurrentUser] = useState(null);
  const [clinicId, setClinicId] = useState(null);
  const [members, setMembers] = useState(null);
  const [clinic, setClinic] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAccessToken()));
  const [membersLoading, setMembersLoading] = useState(false);

  const hydrateMembers = useCallback(
    async (cid, { force = false } = {}) => {
      if (!cid || !canFetchMembers) {
        setMembers(null);
        return null;
      }
      if (force) {
        clearCache(membersKey(cid));
        membersInflight.delete(cid);
      } else {
        const cached = getCache(membersKey(cid));
        if (cached) {
          setMembers(cached);
          return cached;
        }
      }

      setMembersLoading(true);
      try {
        const data = await loadMembersDeduped(cid);
        setMembers(data);
        return data;
      } catch {
        setMembers(null);
        return null;
      } finally {
        setMembersLoading(false);
      }
    },
    [canFetchMembers],
  );

  const hydrateClinic = useCallback(async (cid, { force = false } = {}) => {
    if (!cid) {
      setClinic(null);
      return null;
    }
    if (force) {
      clearCache(clinicKey(cid));
      clinicInflight.delete(cid);
    } else {
      const cached = getCache(clinicKey(cid));
      if (cached) {
        setClinic(cached);
        return cached;
      }
    }
    try {
      const data = await loadClinicDeduped(cid);
      setClinic(data);
      return data;
    } catch {
      setClinic(null);
      return null;
    }
  }, []);

  const bootstrap = useCallback(async () => {
    if (!getAccessToken()) {
      clearAllCache();
      setCurrentUser(null);
      setClinicId(null);
      setMembers(null);
      setClinic(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { profile, clinicId: cidRaw } = await loadMeResolved();
      applyProfileToSession(profile);
      setCurrentUser(profile);
      const cid = cidRaw != null ? String(cidRaw) : resolveClinicId(profile);
      const cidStr = cid != null && cid !== '' ? String(cid) : null;
      setClinicId(cidStr);

      if (cidStr) {
        await hydrateClinic(cidStr, { force: false });
      } else {
        setClinic(null);
      }

      if (cidStr && canFetchMembers) {
        await hydrateMembers(cidStr, { force: false });
      } else {
        setMembers(null);
      }
    } catch {
      setCurrentUser(null);
      setClinicId(null);
      setMembers(null);
      setClinic(null);
    } finally {
      setLoading(false);
    }
  }, [canFetchMembers, hydrateMembers, hydrateClinic]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onSession = () => {
      clearAllCache();
      meInflight = null;
      membersInflight.clear();
      clinicInflight.clear();
      setCurrentUser(null);
      setClinicId(null);
      setMembers(null);
      setClinic(null);
      if (getAccessToken()) void bootstrap();
      else setLoading(false);
    };
    window.addEventListener('sehatnxt-session', onSession);
    return () => window.removeEventListener('sehatnxt-session', onSession);
  }, [bootstrap]);

  const refreshProfile = useCallback(async () => {
    clearCache(CACHE_ME);
    meInflight = null;
    if (clinicId) {
      clearCache(membersKey(clinicId));
      clearCache(clinicKey(clinicId));
    }
    await bootstrap();
  }, [bootstrap, clinicId]);

  const refreshMembers = useCallback(
    async (force = false) => {
      if (!clinicId || !canFetchMembers) return null;
      return hydrateMembers(clinicId, { force });
    },
    [clinicId, canFetchMembers, hydrateMembers],
  );

  const value = useMemo(
    () => ({
      currentUser,
      members,
      clinic,
      loading,
      clinicId,
      membersLoading,
      refreshProfile,
      refreshMembers,
    }),
    [currentUser, members, clinic, loading, clinicId, membersLoading, refreshProfile, refreshMembers],
  );

  return <GlobalDataContext.Provider value={value}>{children}</GlobalDataContext.Provider>;
}

export function useGlobalData() {
  return useContext(GlobalDataContext);
}

/** @deprecated Prefer useGlobalData — alias for existing hospital screens. */
export function useClinicData() {
  const ctx = useContext(GlobalDataContext);
  return useMemo(
    () => ({
      ...ctx,
      profileLoading: ctx.loading,
    }),
    [ctx],
  );
}
