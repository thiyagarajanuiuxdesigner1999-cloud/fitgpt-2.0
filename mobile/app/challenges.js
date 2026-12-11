import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Field, Pill, Segmented, ErrorText, Loading, Tile, SectionHeader, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const daysLeft = (end) => Math.max(0, Math.round((new Date(end + 'T23:59:59') - new Date()) / 86400000));

export default function Challenges() {
  const router = useRouter();
  const [list, setList] = useState(null);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState(null); // null | 'create'
  const [form, setForm] = useState({ title: '', metric: 'steps', days: 7 });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/challenges').then(setList).catch((e) => setErr(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const join = async () => {
    setErr(''); setBusy(true);
    try { const r = await api('/challenges/join', { method: 'POST', body: { joinCode: code } }); setCode(''); router.push(`/challenge/${r.id}`); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const create = async () => {
    setErr(''); setBusy(true);
    try {
      const start = today();
      const target = form.metric === 'steps' ? form.days * 10000 : Math.max(2, Math.round(form.days * 0.6));
      const r = await api('/challenges', { method: 'POST', body: { title: form.title, metric: form.metric, target, startDate: start, endDate: addDays(start, form.days - 1) } });
      setMode(null); router.push(`/challenge/${r.id}`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  if (!list && !err) return <Loading />;
  const mine = (list || []).filter((c) => c.joined);
  const open = (list || []).filter((c) => !c.joined);

  const Row = ({ c }) => (
    <Pressable onPress={() => router.push(`/challenge/${c.id}`)}>
      <Card style={s.row}>
        <Tile icon={c.metric === 'steps' ? 'activity' : 'zap'} color={c.metric === 'steps' ? C.steps || C.accent : C.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={T.titleS}>{c.title}</Text>
          <Text style={T.caption}>{c.members} member{c.members !== 1 ? 's' : ''} · {daysLeft(c.endDate)} days left · goal {c.target.toLocaleString()} {c.metric}</Text>
        </View>
        {c.isPublic ? <Pill label="Public" color={C.info} /> : null}
        <Feather name="chevron-right" size={18} color={C.text3} />
      </Card>
    </Pressable>
  );

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Challenges</Text>
        <IconButton icon={mode ? 'x' : 'plus'} onPress={() => setMode(mode ? null : 'create')} />
      </View>

      {mode === 'create' ? (
        <Card>
          <Text style={T.titleS}>New challenge</Text>
          <Field label="Name" placeholder="Office step-off" value={form.title} onChangeText={(title) => setForm({ ...form, title })} maxLength={60} />
          <Text style={T.label}>Track</Text>
          <Segmented items={[{ value: 'steps', label: 'Steps' }, { value: 'workouts', label: 'Workouts' }]} value={form.metric} onChange={(metric) => setForm({ ...form, metric })} />
          <Text style={T.label}>Length</Text>
          <Segmented items={[{ value: 7, label: '7 days' }, { value: 14, label: '14 days' }, { value: 30, label: '30 days' }]} value={form.days} onChange={(days) => setForm({ ...form, days })} />
          <Text style={T.caption}>Starts today. You'll get a join code to share with friends.</Text>
          <Button title="Create challenge" icon="flag" onPress={create} loading={busy} disabled={form.title.trim().length < 3} />
        </Card>
      ) : (
        <Card>
          <Text style={T.titleS}>Have a code?</Text>
          <View style={[s.row, { gap: 10 }]}>
            <View style={{ flex: 1 }}><Field placeholder="e.g. A1B2C3" autoCapitalize="characters" value={code} onChangeText={setCode} /></View>
            <Button small title="Join" onPress={join} loading={busy} disabled={code.trim().length < 4} />
          </View>
        </Card>
      )}
      <ErrorText>{err}</ErrorText>

      {mine.length > 0 && <SectionHeader title="Your challenges" />}
      {mine.map((c) => <Row key={c.id} c={c} />)}
      {open.length > 0 && <SectionHeader title="Open to join" />}
      {open.map((c) => <Row key={c.id} c={c} />)}
      {!mine.length && !open.length && <Text style={T.bodyS}>No challenges yet. Create one and invite a friend.</Text>}
    </Screen>
  );
}
