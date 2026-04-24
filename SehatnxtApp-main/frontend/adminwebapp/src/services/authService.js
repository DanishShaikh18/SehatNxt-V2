/**
 * Platform admin auth — real JWT from POST /api/v1/auth/login (seed: scripts/seed_admin.py).
 */

import api from './api';
import { clearPendingRegistryCache } from '@/lib/adminRegistryCache';
import { clearAllCache } from '@/utils/cache';

export const PLATFORM_ADMIN = {
  email: 'admin@sehatnxt.com',
  password: 'admin123',
};

const ADMIN_SESSION = 'admin_session';
const ADMIN_TOKEN = 'admin_token';

export async function adminLogin(email, password) {
  try {
    const { data } = await api.post('/api/v1/auth/login', {
      email: email.trim().toLowerCase(),
      password,
    });
    const access = data.access_token;
    const refresh = data.refresh_token;
    if (!access) {
      return { ok: false, error: 'No access token from server.' };
    }
    localStorage.setItem(ADMIN_TOKEN, access);
    if (refresh) {
      localStorage.setItem('admin_refresh_token', refresh);
    }
    localStorage.setItem(ADMIN_SESSION, 'true');
    localStorage.setItem(
      'admin_user',
      JSON.stringify({
        email: email.trim(),
        role: data.role || 'platform_admin',
      })
    );
    window.dispatchEvent(new Event('sehatnxt-admin-auth'));
    return { ok: true };
  } catch (err) {
    const msg =
      typeof err?.message === 'string' && err.message.trim() !== ''
        ? err.message
        : typeof err?.detail === 'string'
          ? err.detail
          : Array.isArray(err?.detail) && err.detail[0]?.msg
            ? err.detail[0].msg
            : 'Invalid credentials.';
    return { ok: false, error: msg };
  }
}

export function adminLogout() {
  clearAllCache();
  localStorage.removeItem(ADMIN_SESSION);
  localStorage.removeItem(ADMIN_TOKEN);
  localStorage.removeItem('admin_refresh_token');
  localStorage.removeItem('admin_user');
  clearPendingRegistryCache();
  window.dispatchEvent(new Event('sehatnxt-admin-auth'));
}

/**
 * Must have both the session flag and a stored access token.
 * Without a token, admin API calls return 401 even though the UI looked "logged in".
 */
export function isAdminSession() {
  return (
    localStorage.getItem(ADMIN_SESSION) === 'true' &&
    !!localStorage.getItem(ADMIN_TOKEN)?.trim()
  );
}
