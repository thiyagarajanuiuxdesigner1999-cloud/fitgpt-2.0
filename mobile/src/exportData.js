import { Platform, Share } from 'react-native';
import { api } from './api';

// Downloads everything FitGPT stores about the user as a JSON file (web) or opens the share sheet (phone).
export async function downloadMyData() {
  const data = await api('/me/export');
  const json = JSON.stringify(data, null, 2);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'fitgpt-my-data.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return;
  }
  await Share.share({ title: 'My FitGPT data', message: json });
}
