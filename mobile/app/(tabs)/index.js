import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Ring, Bar, Pill, Stat, Tile, IconButton, SectionHeader, Button, ErrorText, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api, today } from '../../src/api';
import { useSteps } from '../../src/useSteps';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function Home() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setErr(''); setD(await api('/today', { query: { date: today() } })); } catch (e) { setErr(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const { steps } = useSteps(d?.steps || 0);

  const addWater = async () => {
    await api('/nutrition/water', { method: 'POST', body: { ml: 250, date: today() } }).catch(() => {});
    load();
  };

  if (!d) return <Screen><ErrorText>{err}</ErrorText>{err ? <Button title="Retry" onPress={load} /> : null}</Screen>;
  const p = d.plan;
  const kcalLeft = Math.max(0, p.calories - d.eaten.kcal);
  const done = d.workout?.finished_at;
  const goals = [
    { label: 'Workout', value: d.scheduled ? (done ? 'Done' : d.scheduled.name) : 'Rest day', ok: !!done || !d.scheduled },
    { label: 'Calories', value: `${d.eaten.kcal.toLocaleString()} / ${p.calories.toLocaleString()}`, ok: d.eaten.kcal >= p.calories * 0.9 },
    { label: 'Steps', value: `${steps.toLocaleString()} / ${p.stepGoal.toLocaleString()}`, ok: steps >= p.stepGoal },
    { label: 'Water', value: `${(d.eaten.waterMl / 1000).toFixed(1)} / ${(p.waterMl / 1000).toFixed(1)} L`, ok: d.eaten.waterMl >= p.waterMl },
  ];
  const doneCount = goals.filter((g) => g.ok).length;
  const proteinGap = p.proteinG - d.eaten.proteinG;

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={T.caption}>{new Date().toDateString()}</Text>
          <Text style={T.titleL}>{greeting()}, {d.greetingName}</Text>
        </View>
        <IconButton icon="user" onPress={() => router.push('/profile')} />
      </View>

      <Card style={{ backgroundColor: '#1a1209' }}>
        <View style={[s.row, { gap: 16 }]}>
          <Ring size={108} value={doneCount / 4}>
            <Text style={T.numM}>{doneCount}/4</Text><Text style={T.caption}>goals</Text>
          </Ring>
          <View style={{ flex: 1, gap: 8 }}>
            {goals.map((g) => (
              <View key={g.label} style={s.row}>
                <Feather name={g.ok ? 'check-circle' : 'circle'} size={16} color={g.ok ? C.success : C.text3} />
                <Text style={[T.label, { color: C.text, flex: 1 }]}>{g.label}</Text>
                <Text style={T.caption}>{g.value}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={s.row}>
          {d.streak > 0 && <Pill label={`${d.streak}-day streak`} color={C.accent} icon="zap" />}
        </View>
      </Card>

      <View style={[s.row, { justifyContent: 'space-between' }]}>
        {[['search', 'Log meal', C.accent, () => router.push({ pathname: '/food-search', params: { meal: 'snack' } })],
          ['droplet', '+250 ml', C.water, addWater],
          ['trending-up', 'Weigh-in', C.protein, () => router.push('/(tabs)/progress')],
          ['zap', 'Ask coach', C.accentLight, () => router.push('/(tabs)/coach')]].map(([ic, l, col, fn]) => (
          <Pressable key={l} onPress={fn} style={{ alignItems: 'center', gap: 6 }}>
            <Tile icon={ic} color={col} size={52} /><Text style={T.caption}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {proteinGap > 0 && (
        <Card accent style={[s.row, { alignItems: 'flex-start' }]}>
          <Tile icon="zap" size={36} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[T.caption, { color: C.accent }]}>Coach tip</Text>
            <Text style={[T.bodyS, { color: C.text }]}>You're {proteinGap} g short on protein today. A paneer, egg or chicken dish at your next meal closes the gap.</Text>
          </View>
        </Card>
      )}

      <SectionHeader title="Today's workout" action="Train" onAction={() => router.push('/(tabs)/train')} />
      <Card>
        {d.scheduled ? (<>
          <View style={s.row}>
            <Tile icon="activity" size={52} />
            <View style={{ flex: 1 }}>
              <Text style={T.titleM}>{d.scheduled.name}</Text>
              <Text style={T.bodyS}>{d.scheduled.focus} · {d.scheduled.exercises.length} exercises</Text>
            </View>
            {done && <Pill label="Done" icon="check" />}
          </View>
          {!done && <Button title="Start workout" icon="play" small onPress={() => router.push(`/workout/${d.scheduled.day}`)} />}
        </>) : (
          <Text style={T.body}>Rest day. A 20-minute walk helps recovery.</Text>
        )}
      </Card>

      <View style={[s.row, { alignItems: 'stretch', gap: 12 }]}>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[T.titleS, { alignSelf: 'flex-start' }]}>Nutrition</Text>
          <Ring size={96} stroke={9} value={d.eaten.kcal / p.calories}>
            <Text style={T.numM}>{kcalLeft.toLocaleString()}</Text><Text style={T.caption}>kcal left</Text>
          </Ring>
          {[['Protein', d.eaten.proteinG, p.proteinG, C.protein], ['Carbs', d.eaten.carbsG, p.carbsG, C.carbs], ['Fat', d.eaten.fatG, p.fatG, C.fat]].map(([l, v, t, col]) => (
            <View key={l} style={{ alignSelf: 'stretch', gap: 4 }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={T.caption}>{l}</Text><Text style={[T.caption, { color: C.text }]}>{v}/{t} g</Text></View>
              <Bar value={v / t} color={col} height={4} />
            </View>
          ))}
        </Card>
        <Pressable style={{ flex: 1 }} onPress={() => router.push('/steps')}>
          <Card style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[T.titleS, { alignSelf: 'flex-start' }]}>Steps</Text>
            <Ring size={96} stroke={9} value={steps / p.stepGoal} color={C.steps}>
              <Feather name="trending-up" size={16} color={C.steps} />
              <Text style={T.numM}>{steps.toLocaleString()}</Text>
            </Ring>
            <Text style={T.caption}>{Math.max(0, p.stepGoal - steps).toLocaleString()} to go</Text>
            <Text style={T.caption}>{(steps * 0.00075).toFixed(1)} km · {Math.round(steps * 0.04)} kcal</Text>
          </Card>
        </Pressable>
      </View>
    </Screen>
  );
}
