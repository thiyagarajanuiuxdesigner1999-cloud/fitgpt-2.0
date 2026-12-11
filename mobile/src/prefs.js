import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Small on-device settings (music app, reminder times). Not synced to the server.
const mem = {};
export async function getPref(key, fallback) {
  try {
    const v = Platform.OS === 'web' ? mem[key] : await SecureStore.getItemAsync(`pref_${key}`);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
export async function setPref(key, value) {
  const v = JSON.stringify(value);
  if (Platform.OS === 'web') { mem[key] = v; return; }
  await SecureStore.setItemAsync(`pref_${key}`, v);
}
