import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Screen, Card, Button, IconButton, Ring, Pill, Chip, ErrorText, Stat, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';

const REST_SECONDS = 90;
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export default function LiveWorkout() {
  const { day } = useLocalSearchParams();
  const router = useRouter();
  const { plan } = useAuth();
  const session = useMemo(() => plan?.split.find((d) => String(d.day) === String(day)), [plan, day]);

  const [workout, setWorkout] = useState(null);
  const [idx, setIdx] = useState(0);
  const [rows, setRows] = useState({});       // exerciseId -> [{kg, reps, done, prev}]
  const [rest, setRest] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState(null);
  const [effort, setEffort] = useState('good');
  const [err, setErr] = useState('');
  const [pb, setPb] = useState(null);
  const started = useRef(Date.now());

  // Start the workout and prefill each exercise with last session's numbers.
  useEffect(() => {
    if (!session) return;
    (async () => {
      try {
        const w = await api('/workouts', { method: 'POST', body: { name: session.name } });
        setWorkout(w);
        const init = {};
        await Promise.all(session.exercises.map(async (e) => {
          const prev = e.id ? await api('/workouts/previous', { query: { exerciseId: e.id } }).catch(() => []) : [];
          init[e.id] = Array.from({ length: e.sets }, (_, i) => ({
            kg: String(prev[i]?.weightKg ?? prev.at(-1)?.weightKg ?? 0),
            reps: String(prev[i]?.reps ?? e.reps),
            prev: prev[i] ? `${prev[i].weightKg} × ${prev[i].reps}` : '—',
            done: false,
          }));
        }));
        setRows(init);
      } catch (e) { setErr(e.message); }
    })();
  }, [session]);

  useEffect(() => {
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started.current) / 1000));
      setRest((r) => {
        if (r === 1) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        return Math.max(0, r - 1);
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  if (!session) return <Screen><Text style={T.body}>This day isn't in your plan.</Text><Button title="Back" onPress={() => router.back()} /></Screen>;
  const ex = session.exercises[idx];
  const sets = rows[ex.id] || [];

  const edit = (i, k, v) => setRows((r) => ({ ...r, [ex.id]: r[ex.id].map((row, j) => (j === i ? { ...row, [k]: v.replace(/[^0-9.]/g, '') } : row)) }));

  const complete = async (i) => {
    const row = sets[i];
    if (row.done || !workout) return;
    const weightKg = Number(row.kg) || 0; const reps = Number(row.reps) || 0;
    if (reps < 1) return setErr('Enter how many reps you did.');
    setErr('');
    try {
      const r = await api(`/workouts/${workout.id}/sets`, { method: 'POST', body: { exerciseId: ex.id, setNumber: i + 1, weightKg, reps } });
      setRows((x) => ({ ...x, [ex.id]: x[ex.id].map((s2, j) => (j === i ? { ...s2, done: true } : s2)) }));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      if (r.personalBest) setPb(`${ex.name}: ${weightKg} kg × ${reps}`);
      setRest(REST_SECONDS);
    } catch (e) { setErr(e.message); }
  };

  const addSet = () => setRows((r) => ({ ...r, [ex.id]: [...r[ex.id], { ...r[ex.id].at(-1), done: false, prev: '—' }] }));

  const finish = async () => {
    try {
      await api(`/workouts/${workout.id}/finish`, { method: 'POST', body: { effort } });
      setSummary(await api(`/workouts/${workout.id}`));
    } catch (e) { setErr(e.message); }
  };

  const quit = () => Alert.alert('End workout?', 'Sets you completed are saved.', [
    { text: 'Keep going', style: 'cancel' },
    { text: 'End', style: 'destructive', onPress: () => router.back() },
  ]);

  if (summary) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 24 }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.success, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="check" size={40} color={C.onAccent} />
          </View>
          <Text style={T.display}>Workout complete</Text>
          <Text style={T.bodyS}>{summary.name} · {new Date(summary.started_at).toDateString()}</Text>
          {pb && <Pill label={`New PB · ${pb}`} color={C.warning} icon="award" />}
        </View>
        <View style={[s.row, { gap: 12 }]}>
          <Stat icon="clock" label="Duration" value={Math.round((new Date(summary.finished_at) - new Date(summary.started_at)) / 60000)} unit="min" />
          <Stat icon="zap" label="Burned" value={summary.calories} unit="kcal" />
        </View>
        <View style={[s.row, { gap: 12 }]}>
          <Stat icon="list" label="Sets · Reps" value={`${summary.totals.sets} · ${summary.totals.reps}`} />
          <Stat icon="bar-chart-2" label="Volume" value={summary.totals.volume.toLocaleString()} unit="kg" />
        </View>
        <Button title="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const allDone = Object.values(rows).every((r) => r.every((x) => x.done));
  const isLast = idx === session.exercises.length - 1;

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="x" onPress={quit} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={T.caption}>{session.name} · Exercise {idx + 1} of {session.exercises.length}</Text>
          <Text style={T.numM}>{fmt(elapsed)}</Text>
        </View>
        <IconButton icon="music" onPress={() => router.push('/music')} />
      </View>
      <View style={[s.row, { gap: 4 }]}>
        {session.exercises.map((e, i) => (
          <Pressable key={e.slug} onPress={() => setIdx(i)} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i === idx ? C.accent : (rows[e.id]?.every((x) => x.done) ? C.success : C.surface3) }} />
        ))}
      </View>

      <View>
        <Text style={T.titleL}>{ex.name}</Text>
        <Text style={T.bodyS}>Target {ex.sets} × {ex.reps} · {ex.muscles.join(', ')}</Text>
        <Pressable onPress={() => router.push({ pathname: '/form-check', params: { exercise: ex.name } })} style={[s.row, { marginTop: 6 }]}>
          <Feather name="camera" size={14} color={C.accent} />
          <Text style={[T.label, { color: C.accent }]}>Check my form</Text>
        </Pressable>
      </View>

      {rest > 0 && (
        <Card accent style={[s.row, { gap: 16 }]}>
          <Ring size={72} stroke={7} value={rest / REST_SECONDS}><Text style={T.titleS}>{fmt(rest)}</Text></Ring>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={T.titleS}>Rest</Text>
            <View style={s.row}>
              <Chip label="+15 s" onPress={() => setRest((r) => r + 15)} />
              <Chip label="Skip" onPress={() => setRest(0)} />
            </View>
          </View>
        </Card>
      )}

      <Card style={{ gap: 8 }}>
        <View style={[s.row, { paddingHorizontal: 4 }]}>
          {['SET', 'PREVIOUS', 'KG', 'REPS', ''].map((h, i) => <Text key={i} style={[T.caption, { width: [32, 80, 64, 64, 36][i] }]}>{h}</Text>)}
        </View>
        {sets.map((row, i) => (
          <View key={i} style={[s.row, { padding: 4, borderRadius: 12, backgroundColor: row.done ? 'rgba(34,197,94,0.08)' : 'transparent' }]}>
            <Text style={[T.titleS, { width: 32 }]}>{i + 1}</Text>
            <Text style={[T.bodyS, { width: 80 }]}>{row.prev}</Text>
            {['kg', 'reps'].map((k) => (
              <TextInput key={k} value={row[k]} onChangeText={(v) => edit(i, k, v)} editable={!row.done} keyboardType="decimal-pad" selectTextOnFocus
                style={{ width: 56, height: 38, marginRight: 8, borderRadius: 10, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.border, color: C.text, textAlign: 'center', fontSize: 15, fontWeight: '600' }} />
            ))}
            <Pressable onPress={() => complete(i)} style={{ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: row.done ? C.success : C.surface3 }}>
              <Feather name="check" size={16} color={row.done ? C.onAccent : C.text3} />
            </Pressable>
          </View>
        ))}
        <Text onPress={addSet} style={[T.label, { color: C.accent, textAlign: 'center', paddingVertical: 6 }]}>+ Add set</Text>
      </Card>
      <ErrorText>{err}</ErrorText>

      {isLast || allDone ? (
        <Card style={{ gap: 10 }}>
          <Text style={T.titleS}>How hard was it?</Text>
          <View style={s.row}>{['easy', 'good', 'hard', 'max'].map((e) => <Chip key={e} label={e[0].toUpperCase() + e.slice(1)} on={effort === e} onPress={() => setEffort(e)} />)}</View>
          <Button title="Finish workout" icon="check" onPress={finish} disabled={!workout} />
        </Card>
      ) : (
        <Button title="Next exercise" icon="arrow-right" onPress={() => { setIdx(idx + 1); setRest(0); }} />
      )}
    </Screen>
  );
}
