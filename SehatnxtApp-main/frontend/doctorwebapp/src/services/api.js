import axios from 'axios';
import { toast } from 'sonner';
import { clearAllCache } from '@/utils/cache';

/** 
 * ──────────────────────────────────────────────────────────────────────────────
 * SEHATNXT API CONFIGURATION (FINAL CUSTOM DOMAIN VERSION)
 * ──────────────────────────────────────────────────────────────────────────────
 */

const ACCESS = 'sehatnxt_access_token';
const REFRESH = 'sehatnxt_refresh_token';
export const API_TIMEOUT_MS = 8000;

// Helpers for Token Management
export function getAccessToken() {
  return localStorage.getItem(ACCESS);
}

export function setTokens(access, refresh) {
  if (access) localStorage.setItem(ACCESS, access);
  if (refresh) localStorage.setItem(REFRESH, refresh);
}

export function clearTokens() {
  clearAllCache();
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}

/**
 * HARDCODED CUSTOM DOMAIN URL
 * Railway subdomain ISPs block kar dete hain, isliye Cloudflare domain use kar rahe hain.
 */
const baseURL = 'https://sehat-nxt-backend-7vqsn.ondigitalocean.app';

/** Same origin as axios; used by EventSource (queue SSE) which cannot use interceptors. */
export const API_BASE_URL = baseURL;

console.log('[Sehatnxt] API Forced to:', baseURL);

// Axios Instance Create
export const api = axios.create({
  baseURL,
  headers: { 
    'Content-Type': 'application/json'
  },
  timeout: API_TIMEOUT_MS,
});

// Request Interceptor: Har request ke saath token bhejna
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor: Handling Success & Errors
api.interceptors.response.use(
  (response) => {
    const body = response.data;
    // FastAPI standard envelope handle karna { success, message, data }
    if (body && typeof body === 'object' && 'success' in body) {
      if (!body.success) {
        const err = body.error || { code: 'API_ERROR', detail: body.message };
        return Promise.reject(err);
      }
      return { ...response, data: body.data };
    }
    return response;
  },
  (err) => {
    const status = err.response?.status;
    const data = err.response?.data;
    const reqUrl = err.config?.url || '';
    const isTimeout = err?.code === 'ECONNABORTED' || String(err?.message || '').toLowerCase().includes('timeout');

    // 401 Handling: Session expire hone par login pe bhejna
    if (status === 401) {
      const isCredentialCall = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/refresh');
      
      if (!isCredentialCall) {
        clearTokens();
        localStorage.clear(); // Clear all for safety
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
          window.location.assign('/login');
        }
        return Promise.reject({
          detail: 'Session expired. Please sign in again.',
          code: 'AUTH_REQUIRED',
        });
      }
    }

    // Custom Error formatting
    if (data && typeof data === 'object' && data.success === false && data.error) {
      return Promise.reject({
        code: data.error.code,
        detail: data.error.detail,
        message: data.message,
      });
    }

    // Detailed error logging for debugging
    console.error('[Sehatnxt API Error]:', {
      url: reqUrl,
      status: status,
      message: err.message
    });

    if (isTimeout) {
      return Promise.reject({
        code: 'REQUEST_TIMEOUT',
        detail: 'Server timeout. Please try again.',
      });
    }

    return Promise.reject(err.response?.data?.error || err.response?.data || err);
  }
);

export default api;
