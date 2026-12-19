import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Pill, ErrorText, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';
import { GOALS } from '../../src/PlanView';
const COLORS = [C.steps, C.protein, C.info, C.carbs, C.fat, C.accent];
const initials = (n) => n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export default function TrainerClients() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api('/trainer/clients').then(setD).catch((e) => setErr(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!d && !err) return <Loading />;
  const full = d && !d.unlimited && d.used >= d.freeLimit;
  const until = d?.activeUntil ? new Date(d.activeUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const add = () => router.push(full ? '/trainer/limit' : '/trainer/new');

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.display}>Clients</Text>
          <Text style={T.caption}>Trainer mode · plans drafted by FitGPT, approved by you</Text>
        </View>
        <IconButton icon="plus" onPress={add} />
      </View>
      <ErrorText>{err}</ErrorText>
      {d && (
        <>
          {d.unlimited ? (
            <Pressable onPress={() => router.push('/trainer/limit')}>
              <Card style={[s.row, { gap: 12 }]}>
                <Feather name="award" size={18} color={C.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={T.titleS}>Trainer Pro · unlimited clients</Text>
                  <Text style={T.caption}>{d.used} client{d.used === 1 ? '' : 's'} · active until {until}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={C.text3} />
              </Card>
            </Pressable>
          ) : (
            <Card style={[s.row, { gap: 12 }]}>
              <Feather name="users" size={18} color={C.info} />
              <View style={{ flex: 1 }}>
                <Text style={T.titleS}>{d.used} of {d.freeLimit} free client slots used</Text>
                <Text style={T.caption}>{full ? 'Upgrade to Trainer Pro to coach more clients.' : `${d.freeLimit - d.used} free slot${d.freeLimit - d.used === 1 ? '' : 's'} left.`}</Text>
              </View>
            </Card>
          )}
          {d.clients.length === 0 ? (
            <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
              <Feather name="user-plus" size={32} color={C.accent} />
              <Text style={T.titleM}>Add your first client</Text>
              <Text style={[T.bodyS, { textAlign: 'center' }]}>Enter their details once. FitGPT drafts a week of workouts and South Indian meals that you can share on WhatsApp.</Text>
              <Button title="Add a client" icon="plus" onPress={add} />
            </Card>
          ) : (
            <Card style={{ padding: 4, gap: 0 }}>
              {d.clients.map((c, i) => (
                <Pressable key={c.id} onPress={() => router.push(`/trainer/${c.id}`)} style={[s.row, { gap: 12, padding: 12 }]}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS[i % COLORS.length], backgroundColor: COLORS[i % COLORS.length] + '22', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: COLORS[i % COLORS.length], fontWeight: '600' }}>{initials(c.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={T.titleS}>{c.name}</Text>
                    <Text style={T.caption}>{GOALS[c.goal]} · {c.days} days/week · {c.kcal.toLocaleString('en-IN')} kcal</Text>
                  </View>
                  <Pill label={`Week ${c.week || 1}`} color={C.accent} />
                  <Feather name="chevron-right" size={18} color={C.text3} />
                </Pressable>
              ))}
            </Card>
          )}
          {d.clients.length > 0 && <Button kind="secondary" title={full ? 'Add more clients' : 'Add a client'} icon="plus" onPress={add} />}
        </>
      )}
    </Screen>
  );
}
