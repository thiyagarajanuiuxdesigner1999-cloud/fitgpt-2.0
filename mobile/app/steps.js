import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, Card, Ring, IconButton, Segmented, Stat, Button, Field, ErrorText, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';
import { useSteps } from '../src/useSteps';

export default function Steps() {
  const router = useRouter();
  const [range, setRange] = useState(7);
  const [d, setD] = useState(null);
  const [goal, setGoal] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => api('/steps', { query: { days: range, date: today() } }).then(setD).catch((e) => setErr(e.message)), [range]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const todayRow = d?.days.at(-1);
  const { steps, available } = useSteps(todayRow?.steps || 0);

  const saveGoal = async () => {
    const n = Number(goal);
    if (!n) return;
    try { await api('/me/step-goal', { method: 'PATCH', body: { stepGoal: n } }); setGoal(''); load(); } catch (e) { setErr(e.message); }
  };

  if (!d) return <Screen><IconButton icon="chevron-left" onPress={() => router.back()} /><ErrorText>{err}</ErrorText></Screen>;
  const max = Math.max(d.stepGoal * 1.2, ...d.days.map((x) => x.steps));

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Steps</Text>
        <Button small kind="secondary" title="Leaderboard" icon="bar-chart-2" onPress={() => router.push('/leaderboard')} />
      </View>
      <Card style={{ alignItems: 'center', backgroundColor: '#0f1a19' }}>
        <Ring size={200} stroke={14} value={steps / d.stepGoal} color={C.steps}>
          <Text style={T.numXL}>{steps.toLocaleString()}</Text>
          <Text style={T.bodyS}>of {d.stepGoal.toLocaleString()} steps</Text>
        </Ring>
        <View style={[s.row, { justifyContent: 'space-around', alignSelf: 'stretch' }]}>
          {[['Distance', `${(steps * 0.00075).toFixed(1)} km`], ['Burned', `${Math.round(steps * 0.04)} kcal`], ['To go', Math.max(0, d.stepGoal - steps).toLocaleString()]].map(([l, v]) => (
            <View key={l} style={{ alignItems: 'center' }}><Text style={T.titleM}>{v}</Text><Text style={T.caption}>{l}</Text></View>
          ))}
        </View>
        {available === false && <Text style={[T.caption, { textAlign: 'center' }]}>Step sensor not available or permission denied. Enable Motion / Physical activity for FitGPT in Settings.</Text>}
      </Card>

      <Segmented items={[{ value: 7, label: 'Week' }, { value: 30, label: 'Month' }]} value={range} onChange={setRange} />
      <Card>
        <View style={[s.row, { alignItems: 'flex-end', height: 130, justifyContent: 'space-between' }]}>
          {d.days.map((x) => (
            <View key={x.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: range === 7 ? 26 : 6, height: Math.max(3, (110 * x.steps) / max), borderRadius: 4, backgroundColor: x.steps >= d.stepGoal ? C.steps : C.surface3 }} />
              {range === 7 && <Text style={T.caption}>{'SMTWTFS'[new Date(x.date + 'T12:00:00').getDay()]}</Text>}
            </View>
          ))}
        </View>
      </Card>
      <View style={[s.row, { gap: 12 }]}>
        <Stat icon="bar-chart" color={C.steps} label="Daily avg" value={d.average.toLocaleString()} />
        <Stat icon="target" color={C.steps} label="Goal hit" value={`${d.goalDays}/${d.days.length}`} unit="days" />
        <Stat icon="zap" color={C.accent} label="Streak" value={d.streak} unit="d" />
      </View>
      <Card>
        <Text style={T.titleS}>Daily goal</Text>
        <View style={[s.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}><Field value={goal} onChangeText={setGoal} placeholder={String(d.stepGoal)} keyboardType="number-pad" /></View>
          <Button small title="Update" onPress={saveGoal} />
        </View>
        <Text style={T.caption}>8,000–12,000 steps a day suits most people.</Text>
        <ErrorText>{err}</ErrorText>
      </Card>
    </Screen>
  );
}
