import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { API_URL, getToken } from './api';

// Sends crashes to the FitGPT server (/errors) so they show up in the owner dashboard.
// Never throws, and drops repeats of the same error within a minute.
const recent = new Map();
let currentScreen = '';
export const setErrorScreen = (path) => { currentScreen = String(path || ''); };

export async function reportError(error, extra = {}) {
  try {
    const message = String(error?.message || error || 'Unknown error').slice(0, 500);
    const key = message + currentScreen;
    if (recent.has(key) && Date.now() - recent.get(key) < 60000) return;
    recent.set(key, Date.now());
    const token = await getToken().catch(() => null);
    await fetch(`${API_URL}/errors`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({
        message,
        stack: String(error?.stack || '').slice(0, 4000),
        screen: (extra.screen || currentScreen).slice(0, 120),
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version || '',
      }),
    });
  } catch { /* reporting must never crash the app */ }
}

let installed = false;
export function installErrorHandlers() {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (e) => reportError(e.error || e.message));
    window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
    return;
  }
  const g = globalThis.ErrorUtils;
  if (g?.getGlobalHandler) {
    const prev = g.getGlobalHandler();
    g.setGlobalHandler((err, isFatal) => { reportError(err, { screen: `${currentScreen}${isFatal ? ' (fatal)' : ''}` }); prev?.(err, isFatal); });
  }
}
