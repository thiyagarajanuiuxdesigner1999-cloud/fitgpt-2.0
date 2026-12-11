import { useCallback, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Field, Bar, ErrorText, Loading, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';

const ICON = { Protein: 'zap', Vegetables: 'feather', Fruit: 'sun', Dairy: 'droplet', Grains: 'layers', 'Nuts & seeds': 'circle', Pantry: 'archive', Other: 'shopping-bag' };

export default function Grocery() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => api('/grocery').then(setD).catch((e) => setErr(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const generate = async () => {
    setBusy(true); setErr('');
    try { const r = await api('/grocery/generate', { method: 'POST' }); setOffline(r.offline); setD(r); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  // Optimistic toggle so ticking items feels instant in the shop.
  const toggle = async (it) => {
    setD((x) => ({ ...x, done: x.done + (it.checked ? -1 : 1), groups: x.groups.map((g) => ({ ...g, items: g.items.map((y) => (y.id === it.id ? { ...y, checked: !y.checked } : y)) })) }));
    try { await api(`/grocery/${it.id}`, { method: 'PATCH', body: { checked: !it.checked } }); } catch (e) { setErr(e.message); load(); }
  };
  const add = async () => {
    const v = name.trim(); if (!v) return;
    setName('');
    try { await api('/grocery', { method: 'POST', body: { name: v } }); load(); } catch (e) { setErr(e.message); }
  };
  const clearDone = async () => { try { await api('/grocery/checked', { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); } };
  const share = () => Share.share({
    message: 'Grocery list\n\n' + d.groups.map((g) => `${g.category}\n` + g.items.filter((i) => !i.checked).map((i) => `• ${i.name}${i.qty ? ` — ${i.qty}` : ''}`).join('\n')).join('\n\n'),
  });

  if (!d && !err) return <Loading />;
  const empty = !d || d.total === 0;

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Grocery list</Text>
        {!empty && <IconButton icon="share-2" onPress={share} />}
      </View>

      {empty ? (
        <Card style={{ alignItems: 'center', gap: 12 }}>
          <Feather name="shopping-cart" size={36} color={C.accent} />
          <Text style={T.titleM}>Shop for your plan</Text>
          <Text style={[T.bodyS, { textAlign: 'center' }]}>Get one week of groceries sized to your calories, protein and diet.</Text>
          <Button style={{ alignSelf: 'stretch' }} title="Make this week's list" icon="zap" onPress={generate} loading={busy} />
        </Card>
      ) : (
        <Card>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={T.titleS}>{d.done} of {d.total} in the cart</Text>
            {d.done > 0 && <Pressable onPress={clearDone}><Text style={[T.label, { color: C.accent }]}>Clear ticked</Text></Pressable>}
          </View>
          <Bar value={d.done / d.total} />
        </Card>
      )}
      {offline && <Text style={T.caption}>Basic list for your diet. Add an AI key on the server for a personalised one.</Text>}
      <ErrorText>{err}</ErrorText>

      {!empty && (<>
        <Field placeholder="Add an item" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done"
          right={<Feather name="plus" size={20} color={C.accent} onPress={add} />} />
        {d.groups.map((g) => (
          <Card key={g.category} style={{ gap: 4 }}>
            <View style={[s.row, { marginBottom: 4 }]}>
              <Feather name={ICON[g.category] || 'shopping-bag'} size={16} color={C.accent} />
              <Text style={T.titleS}>{g.category}</Text>
            </View>
            {g.items.map((it) => (
              <Pressable key={it.id} onPress={() => toggle(it)} style={[s.row, { paddingVertical: 8 }]}>
                <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: it.checked ? C.accent : 'transparent', borderWidth: it.checked ? 0 : 1, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                  {it.checked && <Feather name="check" size={14} color={C.onAccent} />}
                </View>
                <Text style={[T.body, { flex: 1 }, it.checked && { color: C.text3, textDecorationLine: 'line-through' }]}>{it.name}</Text>
                <Text style={T.caption}>{it.qty}</Text>
              </Pressable>
            ))}
          </Card>
        ))}
        <Button kind="secondary" title="Regenerate for a new week" icon="refresh-cw" onPress={generate} loading={busy} />
      </>)}
    </Screen>
  );
}
