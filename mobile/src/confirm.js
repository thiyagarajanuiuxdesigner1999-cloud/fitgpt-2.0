import { Alert, Linking, Platform } from 'react-native';
import { API_URL } from './api';

// Alert.alert with buttons does nothing on react-native-web, so use the browser's dialogs there.
export function confirm(title, message, { ok = 'OK', destructive = false } = {}) {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  return new Promise((resolve) => Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: ok, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}

export function notify(title, message) {
  if (Platform.OS === 'web') { globalThis.alert?.(`${title}\n\n${message}`); return; }
  Alert.alert(title, message);
}

// Privacy Policy and Terms are public pages on the API server.
export const openLegal = (page) => Linking.openURL(`${API_URL}/${page}`);
