import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Tile, Pill, SectionHeader, Button, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Train() {
  const router = useRouter();
  const { plan } = useAuth();
  const [history, setHistory] = useState([]);
  useFocusEffect(useCallback(() => { api('/workouts', { query: { limit: 10 } }).then(setHistory).catch(() => {}); }, []));

  const todayDow = new Date().getDay();
  const doneToday = history.some((w) => w.finished_at && new Date(w.started_at).toDateString() === new Date().toDateString());
  const next = plan?.split.find((d) => d.day >= todayDow) || plan?.split[0];

  return (
    <Screen>
      <Text style={T.display}>Train</Text>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        {DOW.map((d, i) => {
          const planned = plan?.split.some((x) => x.day === i);
          const isToday = i === todayDow;
          return (
            <View key={d} style={{ width: 44, paddingVertical: 10, borderRadius: 14, alignItems: 'center', gap: 6, backgroundColor: isToday ? C.accent : C.surface, borderWidth: isToday ? 0 : 1, borderColor: C.border }}>
              <Text style={[T.caption, isToday && { color: C.onAccent }]}>{d}</Text>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: planned ? (isToday ? C.onAccent : C.accent) : C.surface3 }} />
            </View>
          );
        })}
      </View>

      {next && (
        <Card style={{ backgroundColor: '#1a1209' }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[T.caption, { color: C.accentLight }]}>{next.day === todayDow ? 'TODAY' : `NEXT · ${DOW[next.day].toUpperCase()}`}</Text>
            {next.day === todayDow && doneToday && <Pill label="Completed" icon="check" />}
          </View>
          <Text style={T.displayM}>{next.name}</Text>
          <Text style={T.bodyS}>{next.focus}</Text>
          {next.exercises.map((e, i) => (
            <Pressable key={e.slug} onPress={() => e.id && router.push(`/exercise/${e.id}`)} style={s.row}>
              <Text style={[T.label, { width: 20 }]}>{i + 1}</Text>
              <Text style={[T.titleS, { flex: 1 }]}>{e.name}</Text>
              <Text style={T.caption}>{e.sets} × {e.reps}</Text>
            </Pressable>
          ))}
          <Button title={next.day === todayDow ? 'Start workout' : 'Start anyway'} icon="play" onPress={() => router.push(`/workout/${next.day}`)} />
        </Card>
      )}

      <SectionHeader title="Your week" />
      <Card style={{ padding: 4, gap: 0 }}>
        {plan?.split.map((d) => (
          <Pressable key={d.day} onPress={() => router.push(`/workout/${d.day}`)} style={[s.row, { padding: 12 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,106,0,0.12)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[T.label, { color: C.accent }]}>{DOW[d.day]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={T.titleS}>{d.name}</Text>
              <Text style={T.bodyS}>{d.exercises.length} exercises · {d.focus}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={C.text3} />
          </Pressable>
        ))}
      </Card>

      <SectionHeader title="History" />
      {history.length === 0 && <Text style={T.bodyS}>No workouts yet. Your first one will show up here.</Text>}
      {history.map((w) => (
        <Card key={w.id} style={[s.row, { padding: 12 }]}>
          <Tile icon="activity" />
          <View style={{ flex: 1 }}>
            <Text style={T.titleS}>{w.name}</Text>
            <Text style={T.bodyS}>{new Date(w.started_at).toDateString()} · {w.sets} sets · {w.reps} reps</Text>
          </View>
          <Text style={T.label}>{w.volume.toLocaleString()} kg</Text>
        </Card>
      ))}
    </Screen>
  );
}
