import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import apiService from '../services/api';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOAuthHandshakePending, setIsOAuthHandshakePending] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [locationLabel, setLocationLabel] = useState('Current location');
  /** Plain text sent as `location` on GET /doctors (city / area). */
  const [locationQuery, setLocationQuery] = useState('');
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);

  // Checks initial auth status from local storage
  const checkAuthStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      const isAuth = await apiService.isAuthenticated();
      if (isAuth) {
        const currentUser = await apiService.getCurrentUser();
        setUser(currentUser);
        setSession({ access_token: localStorage.getItem('access_token') });
      } else {
        setUser(null);
        setSession(null);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();

    // Global listener for Supabase OAuth Redirect
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        try {
          setIsLoading(true);
          await apiService.exchangeSupabaseSession(session.access_token);
        } catch (error) {
          console.error("Failed to sync Google OAuth with Backend", error);
          // Fallback: If your FastAPI backend isn't running locally right now, mock the login so you can see the app!
          if (import.meta.env.DEV) {
             console.warn("MOCKING OAUTH LOGIN: Backend is offline.");
             localStorage.setItem('access_token', session.access_token);
             localStorage.setItem('user_data', JSON.stringify({
               id: session.user.id,
               email: session.user.email,
               full_name: session.user?.user_metadata?.full_name || 'Google User',
               role: 'patient',
               is_approved: true
             }));
          }
        } finally {
          await checkAuthStatus();
          setIsLoading(false);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [checkAuthStatus]);

  const syncUserLocationFromDevice = useCallback(async () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setLocationPermissionDenied(true);
        resolve({ ok: false, denied: true, hint: 'Geolocation is not supported by your browser' });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ latitude, longitude });
          setLocationPermissionDenied(false);
          setLocationLabel('Current location');
          setLocationQuery('');
          resolve({ ok: true });
        },
        (error) => {
          setLocationPermissionDenied(true);
          resolve({ ok: false, denied: true, hint: error.message });
        }
      );
    });
  }, []);

  /**
   * @param {string | { label?: string; latitude?: number; longitude?: number; locationQuery?: string }} labelOrPayload
   * @param {number} [latitude]
   * @param {number} [longitude]
   */
  const setManualLocation = useCallback((labelOrPayload, latitude, longitude) => {
    if (labelOrPayload && typeof labelOrPayload === 'object') {
      const p = labelOrPayload;
      const label = p.label != null && String(p.label).trim() ? String(p.label).trim() : 'Current location';
      setLocationLabel(label);
      const lq =
        p.locationQuery != null && String(p.locationQuery).trim()
          ? String(p.locationQuery).trim()
          : label;
      setLocationQuery(lq);
      if (p.latitude != null && p.longitude != null) {
        setUserLocation({ latitude: p.latitude, longitude: p.longitude });
      }
      return;
    }
    const label =
      labelOrPayload != null && String(labelOrPayload).trim()
        ? String(labelOrPayload).trim()
        : 'Current location';
    setLocationLabel(label);
    setLocationQuery(label);
    if (latitude != null && longitude != null) {
      setUserLocation({ latitude, longitude });
    }
  }, []);

  const clearLocationFilter = useCallback(() => {
    setLocationLabel('Current location');
    setLocationQuery('');
    setUserLocation(null);
    setLocationPermissionDenied(false);
  }, []);

  const hydrateSessionFromStorage = useCallback(async () => {
    const currentUser = await apiService.getCurrentUser();
    const token = localStorage.getItem('access_token');
    if (currentUser && token) {
      setUser(currentUser);
      setSession({ access_token: token });
      return true;
    }
    setUser(null);
    setSession(null);
    return false;
  }, []);

  const login = async (credentials) => {
    setIsLoading(true);
    try {
      const response = await apiService.login(credentials);
      if (!response || !response.success) {
        throw new Error('Login failed');
      }
      const ok = await hydrateSessionFromStorage();
      if (!ok) throw new Error('Login succeeded but session could not be restored.');
      return true;
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'http://localhost:3000/', // Hardcoded for local testing based on Supabase guide
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        console.error("Google Auth Error:", error.message);
        throw error;
      }
      return data;
    } catch (err) {
      console.error('Google Sign In failed:', err?.message || 'Unknown error');
      return null;
    }
  };

  const register = async (userData) => {
    setIsLoading(true);
    try {
      const payload = { ...userData, role: 'patient' };
      const response = await apiService.register(payload);
      if (!response.success) {
        throw new Error('Registration failed');
      }
      const ok = await hydrateSessionFromStorage();
      if (!ok) throw new Error('Registration succeeded but session could not be restored.');
      return true;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await apiService.logout();
      setUser(null);
      setSession(null);
      setUserLocation(null);
      setLocationLabel('Current location');
      setLocationQuery('');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    await checkAuthStatus();
  };

  const completeProfile = async (full_name, phone) => {
    console.log("Complete Profile", full_name, phone);
  };

  const needsProfileCompletion = false; 

  const isAuthenticated = !!session;

  const value = useMemo(
    () => ({
      user,
      session,
      isLoading,
      isOAuthHandshakePending,
      isAuthenticated,
      needsProfileCompletion,
      userLocation,
      locationLabel,
      locationQuery,
      locationPermissionDenied,
      setManualLocation,
      clearLocationFilter,
      syncUserLocationFromDevice,
      login,
      signInWithGoogle,
      register,
      logout,
      refreshUser,
      completeProfile,
    }),
    [
      user,
      session,
      isLoading,
      isOAuthHandshakePending,
      isAuthenticated,
      needsProfileCompletion,
      userLocation,
      locationLabel,
      locationQuery,
      locationPermissionDenied,
      setManualLocation,
      clearLocationFilter,
      syncUserLocationFromDevice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
