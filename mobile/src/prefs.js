import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Small on-device settings (music app, reminder times). Not synced to the server.
// On web, settings live in localStorage (SecureStore is native-only).
const web = {
  get: (k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set: (k, v) => { try { globalThis.localStorage?.setItem(k, v); } catch {} },
};
export async function getPref(key, fallback) {
  try {
    const v = Platform.OS === 'web' ? web.get(`pref_${key}`) : await SecureStore.getItemAsync(`pref_${key}`);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
export async function setPref(key, value) {
  const v = JSON.stringify(value);
  if (Platform.OS === 'web') { web.set(`pref_${key}`, v); return; }
  await SecureStore.setItemAsync(`pref_${key}`, v);
}
