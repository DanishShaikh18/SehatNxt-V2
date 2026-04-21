import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosInstance, AxiosResponse, isAxiosError } from 'axios';
import { Alert, Platform } from 'react-native';

const DEFAULT_API_PORT = '8000';

/** Hard fallback to production domain if env variable is missing. */
const API_ROOT =
  typeof process.env.EXPO_PUBLIC_API_URL === 'string' &&
  process.env.EXPO_PUBLIC_API_URL.trim() !== ''
    ? process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/$/, '')
    : 'https://sehat-nxt-backend-7vqsn.ondigitalocean.app';

const API_BASE_URL = `${API_ROOT}/api/v1`;

console.log('Current API URL:', API_ROOT);

/** Public clinic list — always without trailing slash (GET `/clinics/` can 405 on some stacks). */
export const CLINICS_LIST_PATH = '/clinics';

if (__DEV__) {
  console.log(
    '[SehatNxt API] EXPO_PUBLIC_API_URL →',
    API_ROOT,
    '| requests go to:',
    API_BASE_URL
  );
}

/** Same host as the API, without `/api/v1` — used for WebSocket URLs. */
export { API_ROOT };

/** `ws://` / `wss://` URL for `/ws/queue/{doctorId}/{queueDate}` (not under `/api/v1`). Appends JWT ``token`` query param. */
export async function getQueueWebSocketUrl(doctorId: string, queueDate: string): Promise<string> {
  let origin = API_ROOT;
  if (origin.startsWith('https://')) {
    origin = 'wss://' + origin.slice(8);
  } else if (origin.startsWith('http://')) {
    origin = 'ws://' + origin.slice(7);
  }
  const base = `${origin}/ws/queue/${encodeURIComponent(doctorId)}/${encodeURIComponent(queueDate)}`;
  const token = await AsyncStorage.getItem('access_token');
  if (!token) return base;
  const joiner = base.includes('?') ? '&' : '?';
  return `${base}${joiner}token=${encodeURIComponent(token)}`;
}

// Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  phone: string;
  password: string;
  full_name: string;
  role: 'patient';
  preferred_language?: string;
  specialization?: string;
  qualification?: string;
  registration_number?: string;
  experience_years?: number;
  hospital_name?: string;
  bio?: string;
  languages_spoken?: string[];
  pharmacy_name?: string;
  license_number?: string;
  address?: string;
  village?: string;
  district?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
  pharmacy_phone?: string;
}

/** Normalized shape stored in AsyncStorage after login (matches AuthContext expectations). */
export interface AuthSessionData {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user_id: string;
  role: string;
  full_name: string;
  is_approved: boolean;
  preferred_language?: string;
  email?: string;
  phone?: string;
}

export interface AuthResponse {
  success: boolean;
  data: AuthSessionData;
  message: string;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  full_name: string;
  role: string;
  is_verified: boolean;
  is_active: boolean;
  preferred_language: string;
  is_approved: boolean;
}

interface LoginPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  role: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: string;
    is_active: boolean;
  };
}

/** Stored auth blob may include `user_id` (API) or `id`, plus optional email/phone. */
function userFromStored(raw: Record<string, unknown> | null): User | null {
  if (!raw) return null;
  const id = raw.id ?? raw.user_id;
  if (id == null || String(id) === '') return null;
  return {
    id: String(id),
    email: typeof raw.email === 'string' ? raw.email : '',
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    full_name: typeof raw.full_name === 'string' ? raw.full_name : '',
    role: typeof raw.role === 'string' ? raw.role : 'patient',
    is_verified: Boolean(raw.is_verified ?? true),
    is_active: Boolean(raw.is_active ?? true),
    preferred_language: typeof raw.preferred_language === 'string' ? raw.preferred_language : 'en',
    is_approved: Boolean(raw.is_approved ?? true),
  };
}

type StoredAuthData = AuthSessionData;

export function getApiErrorDetail(error: unknown): string {
  if (isAxiosError(error)) {
    const st = error.response?.status;
    const data = error.response?.data;
    if (typeof data === 'string' && data.trim()) return data.trim().slice(0, 500);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const o = data as Record<string, unknown>;
      const errObj = o.error as { code?: string; detail?: string; message?: string } | undefined;
      const errCode = typeof errObj?.code === 'string' ? errObj.code : null;
      if (errCode === 'SLOT_BLOCKED_BY_BREAK') {
        return (
          (typeof errObj?.detail === 'string' && errObj.detail.trim() && errObj.detail) ||
          'This time is in a scheduled break. Go back and pick another slot.'
        );
      }
      const nestedDetail =
        errObj?.detail != null && String(errObj.detail).trim() ? String(errObj.detail).trim() : null;
      const detailStr =
        typeof o.detail === 'string' && o.detail.trim() ? o.detail.trim() : null;
      // Prefer server `error.detail` (e.g. asyncpg text) over generic `message` for 503 DB errors.
      const msg =
        detailStr ||
        nestedDetail ||
        (typeof o.message === 'string' && o.message.trim() ? o.message : null) ||
        (errObj?.message ? String(errObj.message) : null);
      if (msg) return msg.slice(0, 800);
    }
    if (st) return `Request failed (HTTP ${st})`;
    if (error.message) return error.message;
    return 'Request failed';
  }
  const e = error as { message?: string; response?: { status?: number; data?: unknown } };
  if (e?.response?.status && !e.message) return `Request failed (HTTP ${e.response.status})`;
  if (e?.message) return e.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong';
}

/** Maps Supabase/Auth raw messages to actionable copy (triggers, pending profile, etc.). */
export function friendlyAuthErrorMessage(error: unknown): string {
  const raw = getApiErrorDetail(error);
  const lower = raw.toLowerCase();
  if (
    lower.includes('database error saving new user') ||
    lower.includes('error saving new user')
  ) {
    return (
      'Your account is still being set up in the database. Wait a few seconds and try signing in. ' +
      'If this continues, ask your admin to check the Supabase trigger for public.users / public.profiles (required columns and constraints).'
    );
  }
  if (lower.includes('already registered') || lower.includes('user already')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password.';
  }
  return raw;
}

/** Axios often uses `clinics/search` without a leading slash — normalize before matching. */
function axiosRequestPath(config: { url?: string }): string {
  const raw = (config.url || '').split('?')[0];
  if (!raw) return '';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

/**
 * GET routes that work without login. Do not send Bearer — stale tokens caused 401/403 + failed refresh
 * (FastAPI HTTPBearer returns 403 when a protected route gets no/invalid token).
 */
function shouldSendAuthBearer(config: { method?: string; url?: string }): boolean {
  const m = (config.method || 'get').toLowerCase();
  const p = axiosRequestPath(config);
  // Do not attach stale Bearer to auth endpoints (breaks login / token exchange).
  if (m !== 'get') {
    if (p === '/auth/login' || p === '/auth/exchange-supabase' || p === '/auth/refresh') return false;
    if (p.startsWith('/auth/register')) return false;
    return true;
  }
  // GET /api/v1/clinics — public list/search (must not send stale Bearer)
  if (p === '/clinics' || p === '/clinics/') return false;
  if (p === '/clinics/search' || p.endsWith('/clinics/search')) return false;
  if (p === '/browse/clinics' || p.endsWith('/browse/clinics')) return false;
  if (
    p === '/doctors' ||
    p === '/browse/doctors' ||
    p === '/doctors/' ||
    p === '/browse/doctors/' ||
    p === '/doctor' ||
    p === '/doctor/'
  )
    return false;
  if (p.includes('/bookable-doctors')) return false;
  if (/^\/slots\/[^/]+\/[^/]+$/.test(p)) return false;
  // GET /clinics/{id} detail requires Bearer (backend Depends(get_current_user)); send token when logged in.
  return true;
}

export function isAxiosNetworkError(error: unknown): boolean {
  const e = error as { message?: string; code?: string };
  return (
    e?.message === 'Network Error' ||
    e?.code === 'ERR_NETWORK' ||
    e?.code === 'ECONNABORTED' ||
    e?.code === 'ETIMEDOUT'
  );
}

class ApiService {
  private api: AxiosInstance;
  private isRefreshing = false;
  private refreshSubscribers: ((token: string) => void)[] = [];

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private async persistAuthSession(data: StoredAuthData): Promise<void> {
    await AsyncStorage.setItem('access_token', data.access_token);
    await AsyncStorage.setItem('refresh_token', data.refresh_token);
    await AsyncStorage.setItem('user_data', JSON.stringify(data));
  }

  private setupInterceptors() {
    this.api.interceptors.request.use(
      async (config) => {
        const method = (config.method || 'get').toLowerCase();
        if (method === 'get' && typeof config.url === 'string') {
          const [path, ...q] = config.url.split('?');
          if (path === '/clinics/') {
            config.url = `${CLINICS_LIST_PATH}${q.length ? `?${q.join('?')}` : ''}`;
          }
        }
        const token = await AsyncStorage.getItem('access_token');
        if (token && shouldSendAuthBearer(config)) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        if (__DEV__) {
          const path = config.url ?? '';
          const base = config.baseURL ?? '';
          console.log('[API]', String(config.method || 'get').toUpperCase(), `${base}${path}`);
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.api.interceptors.response.use(
      (response) => {
        const body = response.data;
        if (
          body &&
          typeof body === 'object' &&
          !Array.isArray(body) &&
          'success' in body &&
          (body as { success?: boolean }).success === false
        ) {
          const b = body as { message?: string; error?: { detail?: string } };
          const technical =
            typeof b.error?.detail === 'string' && b.error.detail.trim() ? b.error.detail.trim() : '';
          const msg = technical || b.message || 'Request failed';
          const err = new Error(msg) as import('axios').AxiosError;
          (err as { isAxiosError?: boolean }).isAxiosError = true;
          err.response = {
            status: response.status,
            statusText: response.statusText,
            data: body,
            headers: response.headers,
            config: response.config,
          };
          return Promise.reject(err);
        }
        if (
          body &&
          typeof body === 'object' &&
          (body as { success?: boolean }).success === true &&
          'data' in body
        ) {
          return { ...response, data: (body as { data: unknown }).data };
        }
        return response;
      },
      async (error) => {
        if (__DEV__) {
          const cfg = error.config as { baseURL?: string; url?: string } | undefined;
          const url = cfg ? `${cfg.baseURL ?? ''}${cfg.url ?? ''}` : '(unknown)';
          const status = error.response?.status;
          const data = error.response?.data;
          console.warn('[API Error]', url, error.message, (error as { code?: string }).code, status, data);
        }

        const originalRequest = error.config;

        if (originalRequest?.url?.includes('/auth/refresh')) {
          return Promise.reject(error);
        }

        if (
          (error.response?.status === 401 || error.response?.status === 403) &&
          originalRequest &&
          !shouldSendAuthBearer(originalRequest)
        ) {
          return Promise.reject(error);
        }

        if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
          if (this.isRefreshing) {
            return new Promise((resolve) => {
              this.refreshSubscribers.push((token: string) => {
                originalRequest.headers.Authorization = `Bearer ${token}`;
                resolve(this.api(originalRequest));
              });
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const newToken = await this.refreshToken();
            this.refreshSubscribers.forEach((callback) => callback(newToken));
            this.refreshSubscribers = [];
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.api(originalRequest);
          } catch (refreshError) {
            await this.logout();
            this.refreshSubscribers = [];
            throw refreshError;
          } finally {
            this.isRefreshing = false;
          }
        }

        return Promise.reject(error);
      }
    );
  }

  private async persistFromLoginPayload(inner: LoginPayload): Promise<StoredAuthData> {
    const merged: StoredAuthData = {
      access_token: inner.access_token,
      refresh_token: inner.refresh_token,
      token_type: inner.token_type,
      user_id: inner.user.id,
      role: inner.role,
      full_name: inner.user.name,
      is_approved: inner.user.is_active,
      preferred_language: 'en',
      email: inner.user.email,
      phone: inner.user.phone ?? '',
    };
    await this.persistAuthSession(merged);
    return merged;
  }

  /**
   * After Supabase OAuth/password session, obtain FastAPI JWTs so /queue/book sends Authorization.
   * Requires server SUPABASE_URL + SUPABASE_ANON_KEY and a ``users`` row with the same email.
   */
  async exchangeSupabaseSession(supabaseAccessToken: string): Promise<StoredAuthData> {
    const response: AxiosResponse<LoginPayload> = await this.api.post('/auth/exchange-supabase', {
      access_token: supabaseAccessToken,
    });
    return this.persistFromLoginPayload(response.data);
  }

  async login(credentials: LoginRequest): Promise<AuthResponse> {
    try {
      const response: AxiosResponse<LoginPayload> = await this.api.post('/auth/login', credentials);
      const merged = await this.persistFromLoginPayload(response.data);
      return { success: true, data: merged, message: 'Login successful.' };
    } catch (error: unknown) {
      this.handleError(error);
      throw error;
    }
  }

  async register(userData: RegisterRequest): Promise<AuthResponse> {
    if (userData.role !== 'patient') {
      Alert.alert('Not available', 'This app currently registers patients only. Please choose Patient.');
      throw new Error('Unsupported role');
    }
    try {
      await this.api.post('/auth/register/patient', {
        full_name: userData.full_name,
        email: userData.email,
        phone: userData.phone,
        password: userData.password,
      });
      return this.login({ email: userData.email, password: userData.password });
    } catch (error: unknown) {
      this.handleError(error);
      throw error;
    }
  }

  async refreshToken(): Promise<string> {
    const refreshToken = await AsyncStorage.getItem('refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await this.api.post<{ access_token: string; token_type: string }>(
      '/auth/refresh',
      { refresh_token: refreshToken }
    );

    const newAccessToken = response.data.access_token;
    await AsyncStorage.setItem('access_token', newAccessToken);
    return newAccessToken;
  }

  async logout(): Promise<void> {
    try {
      const refreshToken = await AsyncStorage.getItem('refresh_token');
      if (refreshToken) {
        await this.api.post('/auth/logout', { refresh_token: refreshToken });
      }
    } catch {
      /* still clear local session */
    }
    await AsyncStorage.removeItem('access_token');
    await AsyncStorage.removeItem('refresh_token');
    await AsyncStorage.removeItem('user_data');
  }

  async getCurrentUser(): Promise<User | null> {
    try {
      const userData = await AsyncStorage.getItem('user_data');
      if (!userData) return null;
      const raw = JSON.parse(userData) as Record<string, unknown>;
      return userFromStored(raw);
    } catch {
      return null;
    }
  }

  async isAuthenticated(): Promise<boolean> {
    try {
      const token = await AsyncStorage.getItem('access_token');
      const user = await this.getCurrentUser();
      return !!(token && user);
    } catch {
      return false;
    }
  }

  async get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    const response = await this.api.get<T>(url, { params });
    return response.data;
  }

  async post<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.api.post<T>(url, data);
    return response.data;
  }

  async put<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.api.put<T>(url, data);
    return response.data;
  }

  async delete<T>(url: string): Promise<T> {
    const response = await this.api.delete<T>(url);
    return response.data;
  }

  private handleError(error: unknown) {
    const err = error as { response?: { status?: number; data?: { message?: string; error?: { detail?: string } } } };
    if (err.response) {
      const { status, data } = err.response;
      const msg = data?.error?.detail || data?.message || 'Request failed';

      switch (status) {
        case 400:
          Alert.alert('Bad Request', msg);
          break;
        case 401:
          Alert.alert('Unauthorized', msg);
          break;
        case 403:
          Alert.alert('Forbidden', msg);
          break;
        case 404:
          Alert.alert('Not Found', msg);
          break;
        case 409:
          Alert.alert('Conflict', msg);
          break;
        case 500:
          Alert.alert('Server Error', 'Internal server error. Please try again.');
          break;
        default:
          Alert.alert('Error', msg);
      }
    } else if ((error as { request?: unknown }).request) {
      const deviceHint =
        Platform.OS === 'ios' || Platform.OS === 'android'
          ? ` On a physical phone, set EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_LAN_IP:${DEFAULT_API_PORT} and restart Expo.`
          : '';
      Alert.alert(
        'Network Error',
        `Could not reach the API at ${API_ROOT}. Is the backend running?${deviceHint}`
      );
    } else {
      Alert.alert('Error', 'An unexpected error occurred');
    }
  }
}

export const apiService = new ApiService();
export default apiService;
