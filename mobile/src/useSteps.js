import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';
import { api, today } from './api';

// Live step count for today from the phone's motion sensor, synced to the API.
// iOS: reads today's total from CoreMotion, then adds live updates.
// Android: counts steps while the app is open (adds to the last synced total).
export function useSteps(serverSteps = 0) {
  const [steps, setSteps] = useState(serverSteps);
  const [available, setAvailable] = useState(null);
  const base = useRef(serverSteps);
  const lastSync = useRef(0);

  useEffect(() => { base.current = Math.max(base.current, serverSteps); setSteps((s) => Math.max(s, serverSteps)); }, [serverSteps]);

  useEffect(() => {
    let sub;
    let cancelled = false;
    (async () => {
      const ok = await Pedometer.isAvailableAsync().catch(() => false);
      if (cancelled) return;
      setAvailable(ok);
      if (!ok) return;
      const perm = await Pedometer.requestPermissionsAsync().catch(() => ({ granted: false }));
      if (!perm.granted || cancelled) { setAvailable(false); return; }

      if (Platform.OS === 'ios') {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const r = await Pedometer.getStepCountAsync(start, new Date()).catch(() => null);
        if (r?.steps != null) base.current = Math.max(base.current, r.steps);
        setSteps(base.current);
        const startCount = base.current;
        sub = Pedometer.watchStepCount((ev) => update(startCount + ev.steps));
      } else {
        const startCount = base.current;
        sub = Pedometer.watchStepCount((ev) => update(startCount + ev.steps));
      }
    })();

    function update(n) {
      setSteps(n);
      const now = Date.now();
      if (now - lastSync.current > 60000) { // sync at most once a minute
        lastSync.current = now;
        api('/steps', { method: 'PUT', body: { date: today(), steps: n, source: 'phone' } }).catch(() => {});
      }
    }
    return () => { cancelled = true; sub?.remove(); };
  }, []);

  return { steps, available };
}
