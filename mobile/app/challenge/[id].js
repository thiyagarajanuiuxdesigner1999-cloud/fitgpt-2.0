import { useCallback, useState } from 'react';
import { Share, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Bar, Pill, ErrorText, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';

const MEDAL = ['#F5B400', '#C0C4CC', '#CD7F32'];

export default function Challenge() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [c, setC] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api(`/challenges/${id}`).then(setC).catch((e) => setErr(e.message)), [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const join = async () => {
    setBusy(true);
    try { await api(`/challenges/${id}/join`, { method: 'POST' }); await load(); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const leave = async () => {
    setBusy(true);
    try { await api(`/challenges/${id}/membership`, { method: 'DELETE' }); router.back(); } catch (e) { setErr(e.message); setBusy(false); }
  };
  const invite = () => Share.share({ message: `Join my FitGPT challenge "${c.title}" — code ${c.joinCode}` });

  if (!c) return err ? <Screen><ErrorText>{err}</ErrorText></Screen> : <Loading />;
  const unit = c.metric === 'steps' ? 'steps' : 'workouts';
  const top = c.leaderboard[0]?.score || 1;

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>{c.title}</Text>
          <Text style={T.caption}>{c.startDate} → {c.endDate} · {c.members} members</Text>
        </View>
        {c.joined && <IconButton icon="share-2" onPress={invite} />}
      </View>

      {c.me && (
        <Card accent>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={T.label}>Your rank</Text>
            <Pill label={`#${c.me.rank} of ${c.members}`} color={C.accent} icon="award" />
          </View>
          <Text style={T.numL}>{c.me.score.toLocaleString()} <Text style={T.bodyS}>/ {c.target.toLocaleString()} {unit}</Text></Text>
          <Bar value={c.me.score / c.target} />
        </Card>
      )}

      {c.joined && (
        <Card style={s.row}>
          <Feather name="key" size={18} color={C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={T.caption}>Join code</Text>
            <Text style={[T.titleM, { letterSpacing: 2 }]}>{c.joinCode}</Text>
          </View>
          <Button small kind="secondary" title="Invite" icon="send" onPress={invite} />
        </Card>
      )}

      <Card>
        <Text style={T.titleS}>Leaderboard</Text>
        {c.leaderboard.map((m) => (
          <View key={m.rank} style={[s.row, { paddingVertical: 6, gap: 12 }]}>
            <Text style={[T.titleS, { width: 22, color: MEDAL[m.rank - 1] || C.text3 }]}>{m.rank}</Text>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: m.me ? C.accent : C.surface3, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[T.label, { color: m.me ? C.onAccent : C.text }]}>{m.initials}</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={[T.titleS, m.me && { color: C.accent }]}>{m.name}</Text>
                <Text style={T.label}>{m.score.toLocaleString()}</Text>
              </View>
              <Bar value={m.score / top} height={4} color={m.me ? C.accent : C.text3} />
            </View>
          </View>
        ))}
      </Card>
      <ErrorText>{err}</ErrorText>
      {c.joined
        ? <Button kind="secondary" title="Leave challenge" onPress={leave} loading={busy} />
        : <Button title="Join challenge" icon="flag" onPress={join} loading={busy} />}
    </Screen>
  );
}
