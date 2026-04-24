import axios from 'axios';

import { clearPendingRegistryCache } from '@/lib/adminRegistryCache';
import { clearAllCache } from '@/utils/cache';

const ADMIN_TOKEN = 'admin_token';

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN);
}

/** Clear admin auth without importing authService (avoids circular imports). */
function clearAdminAuthStorage() {
  clearAllCache();
  localStorage.removeItem('admin_session');
  localStorage.removeItem(ADMIN_TOKEN);
  localStorage.removeItem('admin_refresh_token');
  localStorage.removeItem('admin_user');
  clearPendingRegistryCache();
  window.dispatchEvent(new Event('sehatnxt-admin-auth'));
}

/**
 * Prefer explicit URL (e.g. http://127.0.0.1:8000). If unset, use same-origin so Vite dev
 * server proxy (`/api/v1` → backend) is used — see vite.config.js.
 * Wrong port in .env (e.g. :8800) causes failed logins; dev falls back to the proxy.
 */
function resolveApiBaseURL() {
  const raw = import.meta.env.VITE_API_BASE_URL;
  if (typeof raw !== 'string' || raw.trim() === '') return '';
  let u = raw.trim().replace(/\/$/, '');
  if (/:8800\b/.test(u)) {
    u = u.replace(':8800', ':8000');
    console.warn('[Sehatnxt] VITE_API_BASE_URL had :8800; corrected to :8000. Fix frontend/adminwebapp/.env');
  }
  return u;
}

const baseURL = resolveApiBaseURL();

/**
 * Max wait for one HTTP response (not a pause between UI updates — data renders as soon as the response arrives).
 * Slow Supabase pooler / cold queries can exceed a few seconds.
 */
const API_TIMEOUT_MS = 60_000;

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: API_TIMEOUT_MS,
});

api.interceptors.request.use((config) => {
  const url = config.url || '';
  const skipBearer =
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/refresh');
  if (skipBearer) {
    delete config.headers.Authorization;
    return config;
  }
  const token = getAdminToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** Only wipe admin session on real JWT/auth failures from our API — not proxy HTML or stray 401s. */
function shouldForceAdminLogoutOn401(err) {
  const data = err.response?.data;
  if (!data || typeof data !== 'object') return false;
  if (data.success !== false || !data.error || typeof data.error !== 'object') return false;
  const code = data.error.code;
  return (
    code === 'INVALID_CREDENTIALS' ||
    code === 'TOKEN_EXPIRED' ||
    code === 'TOKEN_BLACKLISTED'
  );
}

api.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === 'object' && 'success' in body) {
      if (!body.success) {
        return Promise.reject(body.error || { detail: body.message });
      }
      return { ...response, data: body.data };
    }
    return response;
  },
  (err) => {
    const status = err.response?.status;
    const hadToken = !!getAdminToken();

    if (
      status === 401 &&
      hadToken &&
      !err.config?.url?.includes('/auth/login') &&
      shouldForceAdminLogoutOn401(err)
    ) {
      clearAdminAuthStorage();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }

    const data = err.response?.data;
    if (data && typeof data === 'object' && data.success === false && data.error) {
      return Promise.reject({
        code: data.error.code,
        detail: data.error.detail,
        message: data.message,
      });
    }
    return Promise.reject(err.response?.data?.error || err.response?.data || err);
  }
);

export default api;
