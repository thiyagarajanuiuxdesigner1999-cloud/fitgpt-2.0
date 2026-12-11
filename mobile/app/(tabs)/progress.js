import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { Screen, Card, Bar, Button, Field, Stat, Pill, SectionHeader, ErrorText, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api, today } from '../../src/api';

function LineChart({ points, width = 310, height = 110, color = C.accent }) {
  if (points.length < 2) return <Text style={T.caption}>Log your weight a few times to see the trend.</Text>;
  const min = Math.min(...points), max = Math.max(...points);
  const xs = points.map((_, i) => (i * width) / (points.length - 1));
  const ys = points.map((p) => height - 8 - ((p - min) / (max - min || 1)) * (height - 24));
  const d = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={`${d} L${width} ${height} L0 ${height} Z`} fill={color} fillOpacity={0.15} />
      <Path d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={xs.at(-1)} cy={ys.at(-1)} r={5} fill={color} stroke={C.bg} strokeWidth={2} />
    </Svg>
  );
}

export default function Progress() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [steps, setSteps] = useState(null);
  const [kg, setKg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, st] = await Promise.all([api('/progress'), api('/steps', { query: { days: 7, date: today() } })]);
      setD(p); setSteps(st);
    } catch (e) { setErr(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const logWeight = async () => {
    const v = Number(kg.replace(',', '.'));
    if (!v) return;
    try { await api('/progress/weight', { method: 'POST', body: { weightKg: v, date: today() } }); setKg(''); load(); } catch (e) { setErr(e.message); }
  };

  if (!d) return <Screen><Text style={T.display}>Progress</Text><ErrorText>{err}</ErrorText></Screen>;
  const w = d.weight;
  const change = w.start != null && w.current != null ? Math.round((w.current - w.start) * 10) / 10 : 0;

  return (
    <Screen>
      <Text style={T.display}>Progress</Text>
      <Card style={{ backgroundColor: '#1a1209' }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <View>
            <Text style={T.caption}>Body weight</Text>
            <Text style={T.numL}>{w.current ?? '—'} <Text style={T.bodyS}>kg</Text></Text>
          </View>
          {w.series.length > 1 && <Pill label={`${change > 0 ? '+' : ''}${change} kg`} color={C.success} icon={change >= 0 ? 'arrow-up' : 'arrow-down'} />}
        </View>
        <LineChart points={w.series.map((p) => p.weightKg)} />
      </Card>

      {w.target != null && (
        <Card>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={T.titleS}>Goal · {w.target} kg</Text>
            <Text style={[T.label, { color: C.accent }]}>{Math.round((w.progress || 0) * 100)}%</Text>
          </View>
          <Bar value={w.progress} height={8} />
          <Text style={T.bodyS}>{Math.abs(Math.round((w.target - w.current) * 10) / 10)} kg to go</Text>
        </Card>
      )}

      <Card>
        <Text style={T.titleS}>Log today's weight</Text>
        <View style={[s.row, { gap: 10 }]}>
          <View style={{ flex: 1 }}><Field value={kg} onChangeText={setKg} placeholder={String(w.current ?? '')} keyboardType="decimal-pad" right={<Text style={T.bodyS}>kg</Text>} /></View>
          <Button title="Save" small onPress={logWeight} />
        </View>
        <ErrorText>{err}</ErrorText>
      </Card>

      {steps && (
        <Pressable onPress={() => router.push('/steps')}>
          <Card>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={T.titleS}>Steps · last 7 days</Text>
              <Feather name="chevron-right" size={18} color={C.text3} />
            </View>
            <View style={[s.row, { alignItems: 'flex-end', height: 90, justifyContent: 'space-between' }]}>
              {steps.days.map((x) => (
                <View key={x.date} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 22, height: Math.max(4, (80 * x.steps) / Math.max(steps.stepGoal * 1.3, ...steps.days.map((y) => y.steps))), borderRadius: 6, backgroundColor: x.steps >= steps.stepGoal ? C.steps : C.surface3 }} />
                  <Text style={T.caption}>{'SMTWTFS'[new Date(x.date + 'T12:00:00').getDay()]}</Text>
                </View>
              ))}
            </View>
            <Text style={T.bodyS}>Avg {steps.average.toLocaleString()} · goal hit {steps.goalDays} of 7 days</Text>
          </Card>
        </Pressable>
      )}

      <View style={[s.row, { gap: 12 }]}>
        {[['moon', 'Sleep', 'Log & trends', C.sleep, '/sleep'], ['award', 'Challenges', 'Compete with friends', C.accent, '/challenges']].map(([ic, l, sub, col, to]) => (
          <Pressable key={l} style={{ flex: 1 }} onPress={() => router.push(to)}>
            <Card style={{ gap: 8 }}>
              <Feather name={ic} size={20} color={col} />
              <Text style={T.titleS}>{l}</Text>
              <Text style={T.caption}>{sub}</Text>
            </Card>
          </Pressable>
        ))}
      </View>

      <View style={[s.row, { gap: 12 }]}>
        <Stat icon="calendar" label="Workouts" value={d.workouts.count} />
        <Stat icon="clock" label="Avg session" value={d.workouts.avgMinutes} unit="min" />
      </View>

      {d.bestLifts.length > 0 && (<>
        <SectionHeader title="Best lifts" />
        <Card>
          {d.bestLifts.map((l) => (
            <View key={l.name} style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={T.bodyS}>{l.name}</Text><Text style={T.label}>{l.best} kg</Text>
            </View>
          ))}
        </Card>
      </>)}
    </Screen>
  );
}
