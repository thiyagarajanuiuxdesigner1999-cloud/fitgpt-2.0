import { useEffect, useState } from 'react';
import { Platform, Pressable, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Card, ErrorText, s } from './ui';
import { C, T } from './theme';
import { loadReminders, applyReminders, ensurePermission } from './reminders';

const ROWS = [
  ['workout', 'Workout', 'On your training days', true],
  ['water', 'Water', 'Every 2 hours, 9 AM – 9 PM', false],
  ['bedtime', 'Bedtime', '30 minutes before bed', true],
  ['weighIn', 'Weigh-in', 'Mondays, 7:30 AM', false],
];
const hm = (h, m) => new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function RemindersCard({ trainingDays }) {
  const [r, setR] = useState(null);
  const [picker, setPicker] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { loadReminders().then(setR); }, []);
  if (!r || Platform.OS === 'web') return null;

  const save = async (next) => {
    setR(next); setErr('');
    try {
      if (Object.values(next).some((x) => x.on) && !(await ensurePermission())) {
        setErr('Notifications are off for FitGPT. Turn them on in your phone Settings.');
      }
      await applyReminders(next, { trainingDays });
    } catch (e) { setErr(e.message); }
  };

  return (
    <Card>
      <Text style={T.titleS}>Reminders</Text>
      {ROWS.map(([k, label, sub, hasTime]) => (
        <View key={k} style={[s.row, { paddingVertical: 4 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[T.body, { color: C.text }]}>{label}</Text>
            <Text style={T.caption}>{sub}</Text>
          </View>
          {hasTime && r[k].on && (
            <Pressable onPress={() => setPicker(k)} style={[s.chip, { paddingVertical: 6 }]}>
              <Text style={T.label}>{hm(r[k].hour, r[k].minute)}</Text>
            </Pressable>
          )}
          <Switch value={r[k].on} onValueChange={(on) => save({ ...r, [k]: { ...r[k], on } })} trackColor={{ true: C.accent, false: C.surface3 }} thumbColor="#fff" />
        </View>
      ))}
      {picker && (
        <DateTimePicker mode="time" themeVariant="dark" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          value={new Date(2000, 0, 1, r[picker].hour, r[picker].minute)}
          onChange={(_e, v) => {
            const k = picker;
            if (Platform.OS === 'android') setPicker(null);
            if (v) save({ ...r, [k]: { ...r[k], hour: v.getHours(), minute: v.getMinutes() } });
          }} />
      )}
      {picker && Platform.OS === 'ios' && <Pressable onPress={() => setPicker(null)}><Text style={[T.label, { color: C.accent, textAlign: 'right' }]}>Done</Text></Pressable>}
      <ErrorText>{err}</ErrorText>
    </Card>
  );
}
