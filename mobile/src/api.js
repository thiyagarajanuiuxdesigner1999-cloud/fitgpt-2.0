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

// When the server is asleep (free hosting), the first requests get a gateway error page while it starts.
// Those never reached FitGPT, so they're safe to retry. Screens can show a "waking up" note meanwhile.
const wakeListeners = new Set();
let waking = false;
const setWaking = (v) => { if (waking !== v) { waking = v; wakeListeners.forEach((fn) => fn(v)); } };
export const onWaking = (fn) => { wakeListeners.add(fn); return () => wakeListeners.delete(fn); };
const RETRY_DELAYS = [2000, 4000, 6000, 8000, 10000, 12000, 15000]; // about a minute in total
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isGatewayPage = (res) => [502, 503, 504].includes(res.status) && !(res.headers.get('content-type') || '').includes('application/json');

export async function api(path, { method = 'GET', body, query } = {}) {
  const token = await getToken();
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null)).toString() : '';
  let res;
  for (let attempt = 0; ; attempt++) {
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
      // A failed connection might have reached the server, so only reads are retried.
      if (method === 'GET' && attempt < 2) { await sleep(1500); continue; }
      setWaking(false);
      throw new ApiError(0, "Can't reach FitGPT. Check your internet connection.");
    }
    if (isGatewayPage(res) && attempt < RETRY_DELAYS.length) {
      setWaking(true);
      await sleep(RETRY_DELAYS[attempt]);
      continue;
    }
    break;
  }
  setWaking(false);
  if (isGatewayPage(res)) throw new ApiError(res.status, 'FitGPT is taking too long to start. Please try again in a minute.');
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
