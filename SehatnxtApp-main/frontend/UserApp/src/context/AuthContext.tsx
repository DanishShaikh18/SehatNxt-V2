import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Linking from 'expo-linking';
import { useLinkingURL, useURL } from 'expo-linking';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import type { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LoginRequest, RegisterRequest, User } from '../services/api';
import apiService from '../services/api';
import { supabase } from '../services/supabase';

WebBrowser.maybeCompleteAuthSession();

/**
 * Standalone / preview APK: `sehatnxt://google-auth` (must be allowlisted in Supabase → Auth → Redirect URLs).
 * Expo Go dev: `Linking.createURL('auth/callback')` so Metro host (exp://…) still matches Supabase during dev.
 * Override: EXPO_PUBLIC_AUTH_REDIRECT_USE_ENV=true + EXPO_PUBLIC_AUTH_REDIRECT_URL=…
 */
function resolveOAuthRedirectUrl(): string {
  const expoGoMetro = Linking.createURL('auth/callback').replace(/\/$/, '');
  const fromEnv =
    typeof process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL === 'string'
      ? process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL.trim().replace(/\/$/, '')
      : '';
  const useEnv =
    process.env.EXPO_PUBLIC_AUTH_REDIRECT_USE_ENV === '1' ||
    process.env.EXPO_PUBLIC_AUTH_REDIRECT_USE_ENV === 'true';

  if (useEnv && fromEnv) {
    if (__DEV__ && fromEnv !== expoGoMetro) {
      console.warn(
        '[Auth] OAuth redirect from env (may differ from Metro):',
        fromEnv,
        '| Metro URL:',
        expoGoMetro
      );
    }
    return fromEnv;
  }

  if (__DEV__ && fromEnv && fromEnv !== expoGoMetro) {
    console.warn(
      '[Auth] Ignoring EXPO_PUBLIC_AUTH_REDIRECT_URL for OAuth; use the Metro URL below in Supabase, or set EXPO_PUBLIC_AUTH_REDIRECT_USE_ENV=true to force env.'
    );
  }

  // `native` is required for standalone: without it, `makeRedirectUri` calls
  // `Linking.createURL`, which throws if `Constants.expoConfig.scheme` is missing
  // at runtime in some EAS builds ("no custom scheme defined").
  const standaloneRedirect = AuthSession.makeRedirectUri({
    native: 'sehatnxt://google-auth',
    scheme: 'sehatnxt',
    path: 'google-auth',
  }).replace(/\/$/, '');

  const isExpoGo = Constants.appOwnership === 'expo';
  if (isExpoGo) {
    if (__DEV__) {
      console.log('[Auth] Expo Go OAuth redirect (add to Supabase):', expoGoMetro);
      console.log('[Auth] Standalone / APK OAuth redirect (add to Supabase):', standaloneRedirect);
    }
    return expoGoMetro;
  }

  if (__DEV__) {
    console.log('[Auth] Redirect URI being used:', standaloneRedirect);
  }
  return standaloneRedirect;
}

async function waitForSupabaseSession(maxMs: number): Promise<Session | null> {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data.session) return data.session;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

/** True if this URL can carry Supabase OAuth tokens or PKCE code (path may vary). */
function isOAuthRedirectUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.includes('#access_token') || lower.includes('access_token=')) return true;
  if (lower.includes('refresh_token=')) return true;
  if (lower.includes('auth/callback')) return true;
  if (lower.includes('google-auth')) return true;
  try {
    const parsed = Linking.parse(url);
    const code = parsed.queryParams?.code;
    if (typeof code === 'string' && code.length > 0) return true;
  } catch {
    /* noop */
  }
  return false;
}

function isSupabaseNetworkError(error: unknown): boolean {
  const msg =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('authretryablefetcherror')
  );
}

/** Merge query string + hash fragment into one map (Supabase implicit grant uses `#access_token=…`). */
function extractAllOAuthParams(url: string): Record<string, string> {
  const merged: Record<string, string> = {};
  const put = (params: URLSearchParams) => {
    params.forEach((v, k) => {
      if (v && k) merged[k] = v;
    });
  };
  try {
    const hashIdx = url.indexOf('#');
    const qIdx = url.indexOf('?');
    if (qIdx >= 0) {
      const end = hashIdx >= 0 ? hashIdx : url.length;
      const qs = url.slice(qIdx + 1, end);
      put(new URLSearchParams(qs));
    }
    if (hashIdx >= 0) {
      let frag = url.slice(hashIdx + 1);
      try {
        frag = decodeURIComponent(frag);
      } catch {
        /* keep */
      }
      if (frag.includes('=')) {
        put(new URLSearchParams(frag.startsWith('?') ? frag.slice(1) : frag));
      }
    }
  } catch (e) {
    if (__DEV__) console.warn('extractAllOAuthParams:', e);
  }
  return merged;
}

const parseCallbackValue = (url: string, key: string) => {
  const all = extractAllOAuthParams(url);
  if (all[key]) return all[key];
  try {
    const parsed = Linking.parse(url);
    const queryParams = parsed.queryParams || {};
    const queryValue = typeof queryParams[key] === 'string' ? queryParams[key] : null;
    if (queryValue) {
      return queryValue;
    }
    const hashIndex = url.indexOf('#');
    let hash = hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
    try {
      hash = decodeURIComponent(hash);
    } catch {
      /* keep raw hash */
    }
    const hashParams = new URLSearchParams(hash);
    return hashParams.get(key);
  } catch (error) {
    console.warn('Failed to parse OAuth callback URL:', url, error);
    return null;
  }
};

/** Supabase trigger placeholders → treat as incomplete until user sets a real name + phone. */
const PLACEHOLDER_DISPLAY_NAMES = new Set([
  'new patient',
  'patient',
  'user',
  'name',
]);

function isPlaceholderProfileName(name: string): boolean {
  const t = name.trim().toLowerCase();
  if (t.length < 2) return true;
  return PLACEHOLDER_DISPLAY_NAMES.has(t);
}

function sessionNeedsProfileCompletion(active: Session | null): boolean {
  if (!active?.user) return false;
  const m = active.user.user_metadata || {};
  const name = String(m.full_name || '').trim();
  const phone = String(m.phone || '').trim();
  const nameBad = isPlaceholderProfileName(name);
  const phoneBad = phone.length < 10;
  return nameBad || phoneBad;
}

/**
 * signUp() can pass options.data; signInWithOAuth does not expose the same metadata hook in the JS client.
 * After Google (or any OAuth) session exists, merge the same fields we use on email/password sign-up.
 */
async function alignOAuthSessionWithSignupMetadata(current: Session): Promise<Session> {
  const meta = current.user.user_metadata || {};
  const fullName =
    String(meta.full_name || meta.name || '').trim() ||
    String(current.user.email?.split('@')[0] || '');
  const { error } = await supabase.auth.updateUser({
    data: {
      full_name: fullName,
      role: 'patient',
      phone: String(meta.phone || ''),
      preferred_language: String(meta.preferred_language || 'en'),
    },
  });
  if (error) {
    if (__DEV__) console.warn('alignOAuthSessionWithSignupMetadata:', error);
    return current;
  }
  const { data, error: getErr } = await supabase.auth.getSession();
  if (getErr || !data.session) return current;
  return data.session;
}

export type UserGeo = { latitude: number; longitude: number };

/** Result of attempting to read GPS + reverse-geocode (no mock coordinates). */
export type LocationSyncResult =
  | { ok: true }
  | { ok: false; denied: boolean; hint?: string };

function formatLabelFromGeocode(row: import('expo-location').LocationGeocodedAddress | undefined): string {
  if (!row) return 'Current location';
  const line1 = [row.streetNumber, row.street].filter(Boolean).join(' ').trim();
  const locality = row.district || row.subregion || row.city || row.region;
  const parts: string[] = [];
  if (line1) parts.push(line1);
  else if (row.name && row.name !== locality) parts.push(row.name);
  if (locality) parts.push(locality);
  if (row.postalCode) parts.push(row.postalCode);
  if (row.region && row.region !== locality) parts.push(row.region);
  if (row.country) parts.push(row.country);
  const deduped = parts.filter((p, i) => i === 0 || p !== parts[i - 1]);
  const label = deduped.join(', ').trim();
  return label || 'Current location';
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  /** True while processing OAuth deep link / callback so navigation does not flash to Login */
  isOAuthHandshakePending: boolean;
  isAuthenticated: boolean;
  /** Supabase session exists but name/phone metadata incomplete (show Complete Profile). */
  needsProfileCompletion: boolean;
  userLocation: UserGeo | null;
  locationLabel: string | null;
  locationPermissionDenied: boolean;
  setManualLocation: (label: string, latitude?: number, longitude?: number) => void;
  syncUserLocationFromDevice: () => Promise<LocationSyncResult>;
  login: (credentials: LoginRequest) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  completeProfile: (full_name: string, phone: string) => Promise<void>;
}

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOAuthHandshakePending, setIsOAuthHandshakePending] = useState(false);
  const oauthHandshakePendingRef = useRef(false);

  useEffect(() => {
    oauthHandshakePendingRef.current = isOAuthHandshakePending;
  }, [isOAuthHandshakePending]);
  const [userLocation, setUserLocation] = useState<UserGeo | null>(null);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);
  const hasSupabaseConfig =
    !!process.env.EXPO_PUBLIC_SUPABASE_URL &&
    !!process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY &&
    !String(process.env.EXPO_PUBLIC_SUPABASE_URL).includes('placeholder.supabase.co');
  const [supabaseReachable, setSupabaseReachable] = useState(true);
  const useSupabaseAuth = hasSupabaseConfig && supabaseReachable;

  const mapSessionToUser = useCallback((activeSession: Session | null): User | null => {
    const activeUser = activeSession?.user;
    if (!activeUser) return null;
    const metadata = activeUser.user_metadata || {};
    return {
      id: activeUser.id,
      email: activeUser.email || '',
      phone: String(metadata.phone || ''),
      full_name: String(metadata.full_name || activeUser.email || ''),
      role: 'patient',
      is_verified: true,
      is_active: true,
      preferred_language: String(metadata.preferred_language || 'en'),
      is_approved: true,
    };
  }, []);

  const handleOAuthCallbackUrl = useCallback(async (callbackUrl: string) => {
    try {
      if (!callbackUrl || typeof callbackUrl !== 'string') return;
      if (!isOAuthRedirectUrl(callbackUrl)) return;

      const params = extractAllOAuthParams(callbackUrl);
      const authCode = params.code || parseCallbackValue(callbackUrl, 'code');
      const accessToken = params.access_token || parseCallbackValue(callbackUrl, 'access_token');
      const refreshToken = params.refresh_token || parseCallbackValue(callbackUrl, 'refresh_token');

      if (accessToken && refreshToken) {
        const { error: setSessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (setSessionError) {
          console.warn('OAuth setSession failed:', setSessionError);
        }
        return;
      }

      if (authCode) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(authCode);
        if (exchangeError) {
          console.warn('OAuth code exchange failed:', exchangeError);
        }
      }
    } catch (e) {
      console.warn('Failed handling OAuth callback:', e);
    }
  }, []);

  const processedOAuthUrlsRef = useRef<Set<string>>(new Set());

  const runOAuthUrlHandshake = useCallback(
    async (url: string) => {
      oauthHandshakePendingRef.current = true;
      setIsOAuthHandshakePending(true);
      try {
        await handleOAuthCallbackUrl(url);
        const waited = await waitForSupabaseSession(15000);
        if (waited) {
          const aligned = await alignOAuthSessionWithSignupMetadata(waited);
          setSession(aligned);
          setUser(mapSessionToUser(aligned));
        }
      } finally {
        oauthHandshakePendingRef.current = false;
        setIsOAuthHandshakePending(false);
      }
    },
    [handleOAuthCallbackUrl, mapSessionToUser]
  );

  const runOAuthHandshakeRef = useRef(runOAuthUrlHandshake);
  runOAuthHandshakeRef.current = runOAuthUrlHandshake;

  /** useLinkingURL (native) + useURL (RN url event) — both can carry `#access_token` redirects. */
  const linkingUrlNative = useLinkingURL();
  const linkingUrlLegacy = useURL();

  useEffect(() => {
    if (!useSupabaseAuth) return;
    const candidates = [linkingUrlNative, linkingUrlLegacy].filter(
      (u): u is string => typeof u === 'string' && u.length > 8
    );
    for (const u of candidates) {
      if (!isOAuthRedirectUrl(u)) continue;
      if (processedOAuthUrlsRef.current.has(u)) continue;
      processedOAuthUrlsRef.current.add(u);
      if (__DEV__) {
        console.log('[Auth] OAuth URL (hooks):', u.length > 120 ? `${u.slice(0, 120)}…` : u);
      }
      void runOAuthUrlHandshake(u);
    }
  }, [useSupabaseAuth, linkingUrlNative, linkingUrlLegacy, runOAuthUrlHandshake]);

  // Fallback: some Android builds only emit the native `url` event.
  useEffect(() => {
    if (!useSupabaseAuth) return;

    const sub = Linking.addEventListener('url', ({ url }) => {
      console.log('Deep link received:', url);
      if (!isOAuthRedirectUrl(url)) return;
      if (processedOAuthUrlsRef.current.has(url)) return;
      processedOAuthUrlsRef.current.add(url);
      void runOAuthUrlHandshake(url);
    });

    return () => {
      sub.remove();
    };
  }, [useSupabaseAuth, runOAuthUrlHandshake]);

  const checkAuthStatus = useCallback(async () => {
    try {
      if (useSupabaseAuth) {
        const bootstrapUrl =
          (typeof Linking.getLinkingURL === 'function' ? Linking.getLinkingURL() : null) ??
          (await Linking.getInitialURL());

        if (bootstrapUrl && isOAuthRedirectUrl(bootstrapUrl)) {
          if (!processedOAuthUrlsRef.current.has(bootstrapUrl)) {
            processedOAuthUrlsRef.current.add(bootstrapUrl);
            await runOAuthHandshakeRef.current(bootstrapUrl);
          } else {
            await waitForSupabaseSession(5000);
          }
        }
        const { data } = await supabase.auth.getSession();
        setSession(data.session);
        setUser(mapSessionToUser(data.session));
      } else {
        const isAuth = await apiService.isAuthenticated();
        if (isAuth) {
          const currentUser = await apiService.getCurrentUser();
          setUser(currentUser);
        } else {
          setUser(null);
        }
        setSession(null);
      }
    } catch (error) {
      if (__DEV__) console.warn('Auth check failed:', error);
      if (hasSupabaseConfig && isSupabaseNetworkError(error)) {
        // Fall back to API auth mode when Supabase host is unreachable on current network.
        setSupabaseReachable(false);
        try {
          const isAuth = await apiService.isAuthenticated();
          if (isAuth) {
            const currentUser = await apiService.getCurrentUser();
            setUser(currentUser);
          } else {
            setUser(null);
          }
          setSession(null);
        } catch {
          setUser(null);
          setSession(null);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [hasSupabaseConfig, useSupabaseAuth, mapSessionToUser]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  useEffect(() => {
    if (!useSupabaseAuth) return;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, activeSession) => {
      if (!activeSession && oauthHandshakePendingRef.current) {
        return;
      }
      setSession(activeSession);
      setUser(mapSessionToUser(activeSession));
    });
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [useSupabaseAuth, mapSessionToUser]);

  /** Persist FastAPI JWTs when Supabase session exists but AsyncStorage has no API token (booking, GET /clinics/:id). */
  useEffect(() => {
    if (!useSupabaseAuth || !session?.user?.id || !session.access_token) return;
    let cancelled = false;
    void (async () => {
      try {
        const existing = await AsyncStorage.getItem('access_token');
        if (existing || cancelled) return;
        await apiService.exchangeSupabaseSession(session.access_token);
      } catch (e) {
        if (__DEV__) console.warn('[Auth] FastAPI token exchange failed:', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [useSupabaseAuth, session?.user?.id, session?.access_token]);

  const syncUserLocationFromDevice = useCallback(async (): Promise<LocationSyncResult> => {
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setLocationPermissionDenied(false);
        return {
          ok: false,
          denied: false,
          hint: 'Location services are off. Turn on GPS / location in your device settings.',
        };
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationPermissionDenied(true);
        return { ok: false, denied: true };
      }
      setLocationPermissionDenied(false);

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      setUserLocation({ latitude, longitude });

      const rows = await Location.reverseGeocodeAsync({ latitude, longitude });
      const label = formatLabelFromGeocode(rows[0]);
      setLocationLabel(label);
      return { ok: true };
    } catch (e) {
      if (__DEV__) console.warn('syncUserLocationFromDevice:', e);
      setLocationPermissionDenied(false);
      return {
        ok: false,
        denied: false,
        hint: 'Could not read your position. Check GPS signal and try again.',
      };
    }
  }, []);

  const setManualLocation = useCallback(
    (label: string, latitude?: number, longitude?: number) => {
      setLocationLabel(label);
      if (typeof latitude === 'number' && typeof longitude === 'number') {
        setUserLocation({ latitude, longitude });
      }
    },
    []
  );

  const login = async (credentials: LoginRequest) => {
    try {
      setIsLoading(true);
      if (useSupabaseAuth) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: credentials.email.trim(),
          password: credentials.password,
        });
        if (error) {
          throw new Error(error.message);
        }
        setSession(data.session);
        setUser(mapSessionToUser(data.session));
      } else {
        const response = await apiService.login(credentials);
        if (!response.success) {
          throw new Error('Login failed');
        }
        const currentUser = await apiService.getCurrentUser();
        setUser(currentUser);
        setSession(null);
      }
    } catch (error: unknown) {
      if (hasSupabaseConfig && isSupabaseNetworkError(error)) {
        setSupabaseReachable(false);
      }
      if (__DEV__) console.warn('Login failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    if (!useSupabaseAuth) {
      throw new Error('Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to enable Google login.');
    }
    console.log('Google Button Clicked');

    const redirectUrl = resolveOAuthRedirectUrl();
    if (__DEV__) {
      console.log('Google redirect URL (use this in Supabase Redirect URLs):', redirectUrl);
    }

    try {
      // Metadata (full_name, role, …) is applied after redirect via alignOAuthSessionWithSignupMetadata —
      // signInWithOAuth options in @supabase/supabase-js do not mirror signUp({ options: { data } }).
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        console.error('Google OAuth init failed:', error);
        throw new Error(error.message);
      }

      if (!data?.url) {
        console.error('Google OAuth URL missing from Supabase response:', data);
        throw new Error('Google sign-in URL not available.');
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
      if (__DEV__) console.log('Final Handshake Result:', result);

      oauthHandshakePendingRef.current = true;
      setIsOAuthHandshakePending(true);
      const finalizeFromSession = async (browserReturnUrl?: string | null) => {
        const tryEstablishSessionFromUrls = async () => {
          const deadline = Date.now() + 16000;
          while (Date.now() < deadline) {
            const candidates = [
              browserReturnUrl,
              typeof Linking.getLinkingURL === 'function' ? Linking.getLinkingURL() : null,
              await Linking.getInitialURL().catch(() => null),
            ].filter((u): u is string => typeof u === 'string' && u.length > 0);

            for (const u of candidates) {
              if (!isOAuthRedirectUrl(u)) continue;
              if (!processedOAuthUrlsRef.current.has(u)) {
                processedOAuthUrlsRef.current.add(u);
              }
              await handleOAuthCallbackUrl(u);
              const { data: d } = await supabase.auth.getSession();
              if (d.session) return d.session;
            }
            const { data: snap } = await supabase.auth.getSession();
            if (snap.session) return snap.session;
            await new Promise((r) => setTimeout(r, 350));
          }
          return (await waitForSupabaseSession(4000)) ?? null;
        };

        let active = (await supabase.auth.getSession()).data.session;
        if (!active) {
          active = await tryEstablishSessionFromUrls();
        }
        if (!active) {
          throw new Error('No session after Google sign-in. Check Supabase Redirect URLs match the URL logged above.');
        }
        const aligned = await alignOAuthSessionWithSignupMetadata(active);
        setSession(aligned);
        setUser(mapSessionToUser(aligned));
      };

      try {
      if (result.type === 'success' && result.url) {
        if (__DEV__) console.log('Google auth callback URL:', result.url);

        // If Supabase returns tokens directly, set session immediately.
        // Otherwise the deep-link listener + code exchange will handle it.
        const frag = extractAllOAuthParams(result.url);
        const accessToken = frag.access_token || parseCallbackValue(result.url, 'access_token');
        const refreshToken = frag.refresh_token || parseCallbackValue(result.url, 'refresh_token');
        if (accessToken && refreshToken) {
          try {
            const { error: setSessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (setSessionError) {
              console.warn('Google setSession failed:', setSessionError);
            }
          } catch (e) {
            console.warn('Google setSession threw:', e);
          }
        }

        // Also run the generic callback handler (supports code exchange).
        await handleOAuthCallbackUrl(result.url);

        await finalizeFromSession(result.url);
        return;
      }

      if (result.type === 'cancel') {
        throw new Error('Google sign-in was cancelled.');
      }

      // Expo Go often reports "dismiss" even after a successful redirect; keep polling linking URL + session.
      if (result.type === 'dismiss') {
        if (__DEV__) console.log('Google sign-in dismiss — polling deep link / session:', result);
        let sess = (await supabase.auth.getSession()).data.session;
        if (!sess) {
          const deadline = Date.now() + 20000;
          while (Date.now() < deadline && !sess) {
            const urls = [
              typeof Linking.getLinkingURL === 'function' ? Linking.getLinkingURL() : null,
              await Linking.getInitialURL().catch(() => null),
            ].filter((u): u is string => typeof u === 'string' && u.length > 0);
            for (const u of urls) {
              if (!isOAuthRedirectUrl(u)) continue;
              if (!processedOAuthUrlsRef.current.has(u)) {
                processedOAuthUrlsRef.current.add(u);
              }
              await handleOAuthCallbackUrl(u);
              const { data: d } = await supabase.auth.getSession();
              if (d.session) {
                sess = d.session;
                break;
              }
            }
            if (sess) break;
            const { data: d2 } = await supabase.auth.getSession();
            if (d2.session) {
              sess = d2.session;
              break;
            }
            await new Promise((r) => setTimeout(r, 400));
          }
        }
        if (sess) {
          const aligned = await alignOAuthSessionWithSignupMetadata(sess);
          setSession(aligned);
          setUser(mapSessionToUser(aligned));
          return;
        }
        throw new Error(
          'No session after Google sign-in. Add the redirect URL from the Metro log to Supabase → Authentication → Redirect URLs.'
        );
      }

      console.warn('Unexpected Google auth browser result:', result);
      throw new Error('Google sign-in did not complete successfully.');
      } finally {
        oauthHandshakePendingRef.current = false;
        setIsOAuthHandshakePending(false);
      }
    } catch (error) {
      if (hasSupabaseConfig && isSupabaseNetworkError(error)) {
        setSupabaseReachable(false);
      }
      console.warn('Google sign-in failed:', error);
      throw error;
    }
  };

  const register = async (userData: RegisterRequest) => {
    try {
      setIsLoading(true);
      if (useSupabaseAuth) {
        const { data, error } = await supabase.auth.signUp({
          email: userData.email.trim(),
          password: userData.password,
          options: {
            data: {
              full_name: userData.full_name,
              role: 'patient',
              phone: userData.phone,
              preferred_language: userData.preferred_language || 'en',
            },
          },
        });
        if (error) {
          throw new Error(error.message);
        }
        setSession(data.session);
        setUser(mapSessionToUser(data.session));
      } else {
        const payload: RegisterRequest = {
          ...userData,
          role: 'patient',
        };
        const response = await apiService.register(payload);
        if (!response.success) {
          throw new Error('Registration failed');
        }
        const currentUser = await apiService.getCurrentUser();
        setUser(currentUser);
        setSession(null);
      }
    } catch (error: unknown) {
      if (hasSupabaseConfig && isSupabaseNetworkError(error)) {
        setSupabaseReachable(false);
      }
      if (__DEV__) console.warn('Registration failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      if (useSupabaseAuth) {
        await supabase.auth.signOut();
      }
      await apiService.logout();
      setUser(null);
      setSession(null);
      setUserLocation(null);
      setLocationLabel(null);
    } catch (error: unknown) {
      if (__DEV__) console.warn('Logout failed:', error);
      setUser(null);
      setSession(null);
      setUserLocation(null);
      setLocationLabel(null);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    try {
      if (useSupabaseAuth) {
        const { data } = await supabase.auth.getSession();
        setSession(data.session);
        setUser(mapSessionToUser(data.session));
      } else {
        const currentUser = await apiService.getCurrentUser();
        setUser(currentUser);
        setSession(null);
      }
    } catch (error) {
      if (__DEV__) console.warn('Failed to refresh user:', error);
    }
  };

  const needsProfileCompletion = useMemo(
    () => !!(useSupabaseAuth && session && sessionNeedsProfileCompletion(session)),
    [useSupabaseAuth, session]
  );

  const completeProfile = useCallback(
    async (full_name: string, phone: string) => {
      if (!useSupabaseAuth) return;
      setIsLoading(true);
      try {
        const { error } = await supabase.auth.updateUser({
          data: {
            full_name,
            phone,
            role: 'patient',
            preferred_language: 'en',
          },
        });
        if (error) {
          throw new Error(error.message);
        }
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          throw new Error('Session lost after profile update.');
        }
        setSession(data.session);
        setUser(mapSessionToUser(data.session));
      } finally {
        setIsLoading(false);
      }
    },
    [useSupabaseAuth, mapSessionToUser]
  );

  const value: AuthContextType = {
    user,
    session,
    isLoading,
    isOAuthHandshakePending,
    isAuthenticated: useSupabaseAuth ? !!session?.user : !!user,
    needsProfileCompletion,
    userLocation,
    locationLabel,
    locationPermissionDenied,
    setManualLocation,
    syncUserLocationFromDevice,
    login,
    signInWithGoogle,
    register,
    logout,
    refreshUser,
    completeProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
