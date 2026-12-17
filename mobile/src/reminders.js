import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { getPref, setPref } from './prefs';

// Local, on-device reminders. Nothing is sent to a server.
export const DEFAULT_REMINDERS = {
  workout: { on: true, hour: 18, minute: 0 },
  water: { on: true },             // every 2 hours, 9 AM to 9 PM
  bedtime: { on: false, hour: 22, minute: 30 },
  weighIn: { on: false },          // Monday 7:30 AM
};

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const loadReminders = () => getPref('reminders', DEFAULT_REMINDERS);

export async function ensurePermission() {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const T = Notifications.SchedulableTriggerInputTypes;

// Replace every scheduled reminder with the current settings.
export async function applyReminders(settings, { trainingDays = [1, 2, 4, 5] } = {}) {
  await setPref('reminders', settings);
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const anyOn = Object.values(settings).some((x) => x.on);
  if (!anyOn || !(await ensurePermission())) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const at = (trigger) => (Platform.OS === 'android' ? { ...trigger, channelId: 'reminders' } : trigger);
  const jobs = [];

  if (settings.workout.on) {
    for (const d of trainingDays) {
      // expo weekday: 1 = Sunday … 7 = Saturday; our days: 0 = Sunday … 6 = Saturday
      jobs.push({ content: { title: 'Workout time 💪', body: "Today's session is ready. Tap to start." , data: { url: '/(tabs)/train' } },
        trigger: at({ type: T.WEEKLY, weekday: d + 1, hour: settings.workout.hour, minute: settings.workout.minute }) });
    }
  }
  if (settings.water.on) {
    for (const hour of [9, 11, 13, 15, 17, 19, 21]) {
      jobs.push({ content: { title: 'Water break 💧', body: 'Have a glass of water and log it.', data: { url: '/(tabs)/nutrition' } },
        trigger: at({ type: T.DAILY, hour, minute: 0 }) });
    }
  }
  if (settings.bedtime.on) {
    jobs.push({ content: { title: 'Wind down 🌙', body: 'Bedtime in 30 minutes. Screens off soon for better recovery.', data: { url: '/sleep' } },
      trigger: at({ type: T.DAILY, hour: settings.bedtime.hour, minute: settings.bedtime.minute }) });
  }
  if (settings.weighIn.on) {
    jobs.push({ content: { title: 'Weekly weigh-in ⚖️', body: 'Weigh yourself before breakfast and log it.', data: { url: '/(tabs)/progress' } },
      trigger: at({ type: T.WEEKLY, weekday: 2, hour: 7, minute: 30 }) });
  }
  for (const j of jobs) await Notifications.scheduleNotificationAsync(j);
}

// Called on log out / account delete so the next user doesn't get these.
export async function clearReminders() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}
