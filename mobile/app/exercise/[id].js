import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Card, IconButton, Button, Pill, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';

export default function Exercise() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [e, setE] = useState(null);
  useEffect(() => { api(`/exercises/${id}`).then(setE).catch(() => router.back()); }, [id, router]);
  if (!e) return <Loading />;
  return (
    <Screen>
      <IconButton icon="chevron-left" onPress={() => router.back()} />
      <Text style={T.displayM}>{e.name}</Text>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        <Pill label={e.category} color={C.accent} />
        <Pill label={e.equipment} color={C.info} />
        {e.muscles.map((m) => <Pill key={m} label={m} color={C.protein} />)}
      </View>
      <Card>
        <Text style={T.titleS}>How to</Text>
        {e.instructions.map((t, i) => (
          <View key={i} style={[s.row, { alignItems: 'flex-start' }]}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,106,0,0.15)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[T.label, { color: C.accent }]}>{i + 1}</Text>
            </View>
            <Text style={[T.bodyS, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={T.label}>Your best</Text>
        {e.best ? (
          <Text style={T.numM}>{e.best.weightKg} kg × {e.best.reps} <Text style={T.bodyS}>· est. 1RM {e.best.est1rm} kg</Text></Text>
        ) : <Text style={T.bodyS}>Log this exercise to see your best.</Text>}
      </Card>
      <Button title="Check my form with AI" icon="camera" onPress={() => router.push({ pathname: '/form-check', params: { exercise: e.name } })} />
    </Screen>
  );
}
