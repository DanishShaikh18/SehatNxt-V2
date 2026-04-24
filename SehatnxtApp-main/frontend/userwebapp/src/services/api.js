import axios from 'axios';
import { toast } from 'sonner';
import { clearAllCache } from '@/utils/cache';

const DEFAULT_API_PORT = '8000';

function resolveDefaultApiBaseUrl() {
  return `http://127.0.0.1:${DEFAULT_API_PORT}`;
}

const API_ROOT =
  import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim() !== ''
    ? import.meta.env.VITE_API_URL.trim().replace(/\/$/, '')
    : resolveDefaultApiBaseUrl();

const API_BASE_URL = `${API_ROOT}/api/v1`;

/** Base URL for paths passed to apiService (includes `/api/v1`). Also used for SSE EventSource URLs. */
export const API_V1_BASE = API_BASE_URL;

export function getAccessToken() {
  return typeof localStorage !== 'undefined' ? localStorage.getItem('access_token') : null;
}

export const CLINICS_LIST_PATH = '/clinics';

if (import.meta.env.DEV) {
  console.log(
    '[SehatNxt API] VITE_API_URL →',
    API_ROOT,
    '| requests go to:',
    API_BASE_URL
  );
}

export { API_ROOT };

export async function getQueueWebSocketUrl(doctorId, queueDate) {
  let origin = API_ROOT;
  if (origin.startsWith('https://')) {
    origin = 'wss://' + origin.slice(8);
  } else if (origin.startsWith('http://')) {
    origin = 'ws://' + origin.slice(7);
  }
  const base = `${origin}/ws/queue/${encodeURIComponent(doctorId)}/${encodeURIComponent(queueDate)}`;
  const token = localStorage.getItem('access_token');
  if (!token) return base;
  const joiner = base.includes('?') ? '&' : '?';
  return `${base}${joiner}token=${encodeURIComponent(token)}`;
}

function userFromStored(raw) {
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

export function getApiErrorDetail(error) {
  if (axios.isAxiosError(error)) {
    const st = error.response?.status;
    const data = error.response?.data;
    if (typeof data === 'string' && data.trim()) return data.trim().slice(0, 500);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const o = data;
      const errObj = o.error;
      const nestedDetail =
        errObj?.detail != null && String(errObj.detail).trim() ? String(errObj.detail).trim() : null;
      const detailStr =
        typeof o.detail === 'string' && o.detail.trim() ? o.detail.trim() : null;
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
  const e = error;
  if (e?.response?.status && !e.message) return `Request failed (HTTP ${e.response.status})`;
  if (e?.message) return e.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong';
}

export function friendlyAuthErrorMessage(error) {
  const raw = getApiErrorDetail(error);
  const lower = raw.toLowerCase();
  if (
    lower.includes('database error saving new user') ||
    lower.includes('error saving new user')
  ) {
    return (
      'Your account is still being set up in the database. Wait a few seconds and try signing in. ' +
      'If this continues, ask your admin to check the Supabase trigger for public.users / public.profiles.'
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

function axiosRequestPath(config) {
  const raw = (config.url || '').split('?')[0];
  if (!raw) return '';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

function shouldSendAuthBearer(config) {
  const m = (config.method || 'get').toLowerCase();
  const p = axiosRequestPath(config);
  if (m !== 'get') {
    if (p === '/auth/login' || p === '/auth/exchange-supabase' || p === '/auth/refresh') return false;
    if (p.startsWith('/auth/register')) return false;
    return true;
  }
  if (p === '/clinics' || p === '/clinics/') return false;
  if (p === '/clinics/search' || p.endsWith('/clinics/search')) return false;
  if (p === '/browse/clinics' || p.endsWith('/browse/clinics')) return false;
  if (p === '/doctors' || p === '/browse/doctors') return false;
  if (p === '/doctors/' || p === '/browse/doctors/') return false;
  // Legacy singular paths (backend serves same handlers — no auth on GET)
  if (p === '/doctor' || p === '/doctor/') return false;
  // Public doctor profile: /doctors/{id} or /doctor/{id}
  if (
    /^\/doctors\/[^/]+$/i.test(p) ||
    /^\/browse\/doctors\/[^/]+$/i.test(p) ||
    /^\/doctor\/[^/]+$/i.test(p)
  )
    return false;
  if (p.includes('/bookable-doctors')) return false;
  if (/^\/slots\/[^/]+\/[^/]+$/.test(p)) return false;
  return true;
}

export function isAxiosNetworkError(error) {
  const e = error;
  return (
    e?.message === 'Network Error' ||
    e?.code === 'ERR_NETWORK' ||
    e?.code === 'ECONNABORTED' ||
    e?.code === 'ETIMEDOUT'
  );
}

class ApiService {
  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 15000,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.isRefreshing = false;
    this.refreshSubscribers = [];
    this.setupInterceptors();
  }

  async persistAuthSession(data) {
    localStorage.setItem('access_token', data.access_token);
    localStorage.setItem('refresh_token', data.refresh_token);
    localStorage.setItem('user_data', JSON.stringify(data));
  }

  setupInterceptors() {
    this.api.interceptors.request.use(
      async (config) => {
        const method = (config.method || 'get').toLowerCase();
        if (method === 'get' && typeof config.url === 'string') {
          const [path, ...q] = config.url.split('?');
          if (path === '/clinics/') {
            config.url = `${CLINICS_LIST_PATH}${q.length ? `?${q.join('?')}` : ''}`;
          }
        }
        const token = localStorage.getItem('access_token');
        if (token && shouldSendAuthBearer(config)) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        if (import.meta.env.DEV) {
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
          body.success === false
        ) {
          const b = body;
          const technical =
            typeof b.error?.detail === 'string' && b.error.detail.trim() ? b.error.detail.trim() : '';
          const msg = technical || b.message || 'Request failed';
          const err = new Error(msg);
          err.isAxiosError = true;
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
          body.success === true &&
          'data' in body
        ) {
          return { ...response, data: body.data };
        }
        return response;
      },
      async (error) => {
        if (import.meta.env.DEV) {
          const cfg = error.config;
          const url = cfg ? `${cfg.baseURL ?? ''}${cfg.url ?? ''}` : '(unknown)';
          const status = error.response?.status;
          const data = error.response?.data;
          console.warn('[API Error]', url, error.message, error.code, status, data);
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
              this.refreshSubscribers.push((token) => {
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

  async persistFromLoginPayload(inner) {
    const merged = {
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

  async exchangeSupabaseSession(supabaseAccessToken) {
    const response = await this.api.post('/auth/exchange-supabase', {
      access_token: supabaseAccessToken,
    });
    return this.persistFromLoginPayload(response.data);
  }

  async login(credentials) {
    try {
      const response = await this.api.post('/auth/login', credentials);
      const merged = await this.persistFromLoginPayload(response.data);
      return { success: true, data: merged, message: 'Login successful.' };
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async register(userData) {
    if (userData.role !== 'patient') {
      toast.error('Not available', { description: 'This app currently registers patients only. Please choose Patient.' });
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
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async refreshToken() {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await this.api.post(
      '/auth/refresh',
      { refresh_token: refreshToken }
    );

    const newAccessToken = response.data.access_token;
    localStorage.setItem('access_token', newAccessToken);
    return newAccessToken;
  }

  async logout() {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        await this.api.post('/auth/logout', { refresh_token: refreshToken });
      }
    } catch {
      /* still clear local session */
    }
    clearAllCache();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user_data');
  }

  async getCurrentUser() {
    try {
      const userData = localStorage.getItem('user_data');
      if (!userData) return null;
      const raw = JSON.parse(userData);
      return userFromStored(raw);
    } catch {
      return null;
    }
  }

  async isAuthenticated() {
    try {
      const token = localStorage.getItem('access_token');
      const user = await this.getCurrentUser();
      return !!(token && user);
    } catch {
      return false;
    }
  }

  async get(url, params) {
    const response = await this.api.get(url, { params });
    return response.data;
  }

  /** GET with full axios config (params, signal, etc.). Returns unwrapped `data` from API envelope. */
  async getWithConfig(url, axiosConfig = {}) {
    const response = await this.api.get(url, axiosConfig);
    return response.data;
  }

  async post(url, data) {
    const response = await this.api.post(url, data);
    return response.data;
  }

  async put(url, data) {
    const response = await this.api.put(url, data);
    return response.data;
  }

  async patch(url, data, config) {
    const response = await this.api.patch(url, data, config);
    return response.data;
  }

  async delete(url, config) {
    const response = await this.api.delete(url, config);
    return response.data;
  }

  handleError(error) {
    const err = error;
    if (err.response) {
      const { status, data } = err.response;
      const msg = data?.error?.detail || data?.message || 'Request failed';

      switch (status) {
        case 400:
          toast.error('Bad Request', { description: msg });
          break;
        case 401:
          toast.error('Unauthorized', { description: msg });
          break;
        case 403:
          toast.error('Forbidden', { description: msg });
          break;
        case 404:
          toast.error('Not Found', { description: msg });
          break;
        case 409:
          toast.error('Conflict', { description: msg });
          break;
        case 500:
          toast.error('Server Error', { description: 'Internal server error. Please try again.' });
          break;
        default:
          toast.error('Error', { description: msg });
      }
    } else if (error.request) {
      toast.error(
        'Network Error',
        { description: `Could not reach the API at ${API_ROOT}. Is the backend running?` }
      );
    } else {
      toast.error('Error', { description: 'An unexpected error occurred' });
    }
  }
}

export const apiService = new ApiService();
export default apiService;
