import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// On the web build, the API is served from the same origin as the app, so no URL is needed.
const sameOrigin = Platform.OS === 'web' && typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
  ? window.location.origin : null;
// Phone builds (APK) talk to the live server unless EXPO_PUBLIC_API_URL says otherwise; local web dev uses localhost.
const LIVE_API = 'https://fitgpt-2.onrender.com';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || sameOrigin || (Platform.OS === 'web' ? 'http://localhost:4000' : LIVE_API)).replace(/\/$/, '');
const KEY = 'fitgpt_token';

// SecureStore isn't available on web; use localStorage there so a refresh keeps you signed in.
const webStore = {
  get: (k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set: (k, v) => { try { if (v == null) globalThis.localStorage?.removeItem(k); else globalThis.localStorage?.setItem(k, v); } catch {} },
};
export async function getToken() {
  if (Platform.OS === 'web') return webStore.get(KEY);
  return SecureStore.getItemAsync(KEY);
}
export async function setToken(t) {
  if (Platform.OS === 'web') { webStore.set(KEY, t || null); return; }
  if (t) await SecureStore.setItemAsync(KEY, t);
  else await SecureStore.deleteItemAsync(KEY);
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export async function api(path, { method = 'GET', body, query } = {}) {
  const token = await getToken();
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null)).toString() : '';
  let res;
  try {
    res = await fetch(API_URL + path + qs, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach FitGPT. Check your internet connection.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onUnauthorized();
  if (!res.ok) {
    const first = data.details && Object.values(data.details).flat()[0];
    throw new ApiError(res.status, first || data.error || 'Something went wrong', data.details);
  }
  return data;
}

// Local calendar date (YYYY-MM-DD) so "today" follows the phone's timezone.
export const today = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
