import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { confirm } from '../../src/confirm';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Ring, Bar, Button, ErrorText, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api, today } from '../../src/api';

const LABEL = { post_workout: 'Post-workout', breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };

export default function Nutrition() {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    try { setErr(''); setD(await api('/nutrition/day', { query: { date: today() } })); } catch (e) { setErr(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const water = async (ml) => { await api('/nutrition/water', { method: 'POST', body: { ml, date: today() } }).catch(() => {}); load(); };
  const remove = async (item) => {
    if (!(await confirm('Remove item?', item.name, { ok: 'Remove', destructive: true }))) return;
    try { await api(`/nutrition/logs/${item.id}`, { method: 'DELETE' }); } catch (e) { setErr(e.message); }
    load();
  };

  if (!d) return <Screen><Text style={T.display}>Nutrition</Text><ErrorText>{err}</ErrorText></Screen>;
  const { targets: t, totals } = d;
  const glasses = Math.round(t.waterMl / 250);

  return (
    <Screen>
      <Text style={T.display}>Nutrition</Text>
      <View style={[s.row, { gap: 10 }]}>
        <Button style={{ flex: 1 }} title="Scan meal" icon="camera" onPress={() => router.push('/scan')} />
        <Button style={{ flex: 1 }} kind="secondary" title="AI recipes" icon="book-open" onPress={() => router.push('/recipes')} />
      </View>
      <Button kind="secondary" title="Grocery list for the week" icon="shopping-cart" onPress={() => router.push('/grocery')} />
      <Card style={{ backgroundColor: '#1a1209' }}>
        <View style={[s.row, { gap: 18 }]}>
          <Ring size={124} stroke={12} value={totals.kcal / t.kcal}>
            <Text style={T.numL}>{Math.max(0, t.kcal - totals.kcal).toLocaleString()}</Text>
            <Text style={T.caption}>kcal left</Text>
          </Ring>
          <View style={{ flex: 1, gap: 8 }}>
            <Row l="Target" v={`${t.kcal.toLocaleString()} kcal`} />
            <Row l="Eaten" v={`${totals.kcal.toLocaleString()} kcal`} />
          </View>
        </View>
        <View style={[s.row, { gap: 10, alignItems: 'flex-start' }]}>
          {[['Protein', totals.proteinG, t.proteinG, C.protein], ['Carbs', totals.carbsG, t.carbsG, C.carbs], ['Fat', totals.fatG, t.fatG, C.fat]].map(([l, v, tt, col]) => (
            <View key={l} style={{ flex: 1, gap: 6 }}>
              <Text style={T.caption}>{l}</Text>
              <Text style={T.titleS}>{v}<Text style={T.caption}>/{tt} g</Text></Text>
              <Bar value={v / tt} color={col} height={5} />
            </View>
          ))}
        </View>
      </Card>

      {d.meals.map((m) => (
        <Card key={m.meal} style={{ gap: 8 }}>
          <View style={s.row}>
            <Text style={[T.titleS, { flex: 1 }]}>{LABEL[m.meal]}</Text>
            <Text style={T.label}>{m.kcal} kcal</Text>
            <Pressable onPress={() => router.push({ pathname: '/food-search', params: { meal: m.meal } })} hitSlop={8}
              style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,106,0,0.15)', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="plus" size={16} color={C.accent} />
            </Pressable>
          </View>
          {m.items.length === 0 && <Text style={T.caption}>Nothing logged yet</Text>}
          {m.items.map((it) => (
            <Pressable key={it.id} onLongPress={() => remove(it)} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={[T.bodyS, { color: C.text }]}>{it.name}{it.servings !== 1 ? ` × ${it.servings}` : ''}</Text>
                <Text style={T.caption}>P {Math.round(it.proteinG)} · C {Math.round(it.carbsG)} · F {Math.round(it.fatG)}</Text>
              </View>
              <Text style={T.label}>{it.kcal}</Text>
            </Pressable>
          ))}
        </Card>
      ))}
      <Text style={[T.caption, { textAlign: 'center' }]}>Long-press an item to remove it</Text>

      <Card>
        <View style={s.row}>
          <Feather name="droplet" size={18} color={C.water} />
          <Text style={[T.titleS, { flex: 1 }]}>Water</Text>
          <Text style={[T.label, { color: C.water }]}>{(totals.waterMl / 1000).toFixed(2)} / {(t.waterMl / 1000).toFixed(1)} L</Text>
        </View>
        <View style={[s.row, { gap: 4 }]}>
          {Array.from({ length: glasses }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 26, borderRadius: 5, backgroundColor: i < Math.floor(totals.waterMl / 250) ? C.water : C.surface3 }} />
          ))}
        </View>
        <View style={[s.row, { gap: 10 }]}>
          <Button kind="secondary" small title="+250 ml" style={{ flex: 1 }} onPress={() => water(250)} />
          <Button kind="secondary" small title="+500 ml" style={{ flex: 1 }} onPress={() => water(500)} />
        </View>
      </Card>
    </Screen>
  );
}

const Row = ({ l, v }) => (
  <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={T.bodyS}>{l}</Text><Text style={[T.label, { color: C.text }]}>{v}</Text></View>
);
