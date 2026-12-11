import { useCallback, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Ring, Button, IconButton, Stat, ErrorText, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const at = (h, m, dayOffset = 0) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d; };
const hm = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function Sleep() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [bed, setBed] = useState(at(23, 0, -1));
  const [wake, setWake] = useState(at(6, 30));
  const [quality, setQuality] = useState(4);
  const [picker, setPicker] = useState(null); // 'bed' | 'wake'
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/sleep', { query: { days: 7, date: today() } }).then(setD).catch((e) => setErr(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const hours = Math.round(((wake - bed) / 3600000) * 10) / 10;

  const onPick = (which) => (_e, value) => {
    if (Platform.OS === 'android') setPicker(null);
    if (!value) return;
    if (which === 'bed') {
      // Bedtimes after noon belong to the previous evening
      const t = new Date(value);
      setBed(at(t.getHours(), t.getMinutes(), t.getHours() >= 12 ? -1 : 0));
    } else { const t = new Date(value); setWake(at(t.getHours(), t.getMinutes())); }
  };

  const save = async () => {
    setErr(''); setBusy(true);
    try {
      await api('/sleep', { method: 'PUT', body: { wakeDate: today(), bedTime: bed.toISOString(), wakeTime: wake.toISOString(), quality } });
      load();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const max = 10;
  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Sleep</Text>
      </View>

      <Card style={{ backgroundColor: '#14142a', alignItems: 'center' }}>
        <Ring size={170} stroke={12} value={hours / 9} color={C.sleep}>
          <Feather name="moon" size={20} color={C.sleep} />
          <Text style={T.numL}>{hours > 0 ? `${Math.floor(hours)}h ${Math.round((hours % 1) * 60)}m` : '—'}</Text>
          <Text style={T.caption}>last night</Text>
        </Ring>
        <View style={[s.row, { alignSelf: 'stretch', gap: 10 }]}>
          {[['bed', 'Bedtime', bed], ['wake', 'Woke up', wake]].map(([k, l, v]) => (
            <Pressable key={k} onPress={() => setPicker(k)} style={[s.card, { flex: 1, padding: 12, gap: 4 }]}>
              <Text style={T.caption}>{l}</Text>
              <Text style={T.titleM}>{hm(v)}</Text>
            </Pressable>
          ))}
        </View>
        {picker && (
          <DateTimePicker value={picker === 'bed' ? bed : wake} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant="dark" onChange={onPick(picker)} />
        )}
        {picker && Platform.OS === 'ios' && <Button small kind="secondary" title="Done" onPress={() => setPicker(null)} />}
        <Text style={[T.label, { alignSelf: 'flex-start' }]}>How did you sleep?</Text>
        <View style={[s.row, { alignSelf: 'stretch', justifyContent: 'space-between' }]}>
          {[1, 2, 3, 4, 5].map((q) => (
            <Pressable key={q} onPress={() => setQuality(q)} style={{ width: 52, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: q === quality ? C.sleep : C.surface2 }}>
              <Feather name="star" size={18} color={q <= quality ? (q === quality ? C.bg : C.sleep) : C.text3} />
            </Pressable>
          ))}
        </View>
        <ErrorText>{err}</ErrorText>
        <Button style={{ alignSelf: 'stretch' }} title="Save last night" icon="check" onPress={save} loading={busy} />
      </Card>

      {d && (<>
        <Card>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={T.titleS}>This week</Text>
            <Text style={T.label}>Target {d.targetHours} h</Text>
          </View>
          <View style={[s.row, { alignItems: 'flex-end', height: 120, justifyContent: 'space-between' }]}>
            {d.days.map((x) => (
              <View key={x.date} style={{ alignItems: 'center', gap: 4 }}>
                <Text style={T.caption}>{x.hours ?? ''}</Text>
                <View style={{ width: 26, height: Math.max(4, (90 * (x.hours || 0)) / max), borderRadius: 6, backgroundColor: x.hours >= 7 ? C.sleep : x.hours ? C.warning : C.surface3 }} />
                <Text style={T.caption}>{'SMTWTFS'[new Date(x.date + 'T12:00:00').getDay()]}</Text>
              </View>
            ))}
          </View>
        </Card>
        <View style={[s.row, { gap: 12 }]}>
          <Stat icon="moon" color={C.sleep} label="Average" value={d.averageHours ?? '—'} unit="h" />
          <Stat icon="check-circle" color={C.success} label="7h+ nights" value={d.nightsOver7} unit="/ 7" />
          <Stat icon="clock" color={C.info} label="Bedtime spread" value={d.bedtimeSpreadMin != null ? Math.round(d.bedtimeSpreadMin) : '—'} unit="min" />
        </View>
        <Card accent style={[s.row, { alignItems: 'flex-start' }]}>
          <Feather name="zap" size={18} color={C.accent} />
          <Text style={[T.bodyS, { flex: 1, color: C.text }]}>
            {d.averageHours != null && d.averageHours < 7
              ? 'You are averaging under 7 hours. Muscle repair and appetite control both suffer. Try moving bedtime 20 minutes earlier this week.'
              : 'Consistent bedtimes matter as much as total hours. Aim to keep your bedtime within a 60-minute window.'}
          </Text>
        </Card>
      </>)}
    </Screen>
  );
}
