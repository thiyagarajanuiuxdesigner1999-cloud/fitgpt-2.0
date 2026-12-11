import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Field, IconButton, Card, Button, Segmented, ErrorText, Chip, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Snack'], ['dinner', 'Dinner'], ['post_workout', 'Post-workout']];

export default function FoodSearch() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [meal, setMeal] = useState(params.meal || 'snack');
  const [q, setQ] = useState('');
  const [foods, setFoods] = useState([]);
  const [pick, setPick] = useState(null);
  const [servings, setServings] = useState(1);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { api('/nutrition/foods', { query: { q } }).then(setFoods).catch((e) => setErr(e.message)); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const add = async () => {
    setBusy(true); setErr('');
    try {
      await api('/nutrition/logs', { method: 'POST', body: { date: today(), meal, foodId: pick.id, servings } });
      router.back();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen scroll={false}>
      <View style={[s.row, { marginBottom: 12 }]}>
        <IconButton icon="x" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Add food</Text>
      </View>
      <View style={[s.row, { flexWrap: 'wrap', marginBottom: 12 }]}>
        {MEALS.map(([v, l]) => <Chip key={v} label={l} on={meal === v} onPress={() => setMeal(v)} />)}
      </View>

      {pick ? (
        <View style={{ gap: 16 }}>
          <Card>
            <Text style={T.titleM}>{pick.name}</Text>
            <Text style={T.bodyS}>{pick.serving}</Text>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <IconButton icon="minus" onPress={() => setServings(Math.max(0.5, servings - 0.5))} />
              <Text style={T.numL}>{servings} <Text style={T.bodyS}>serving{servings !== 1 ? 's' : ''}</Text></Text>
              <IconButton icon="plus" onPress={() => setServings(Math.min(10, servings + 0.5))} />
            </View>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              {[['kcal', pick.kcal, C.text], ['Protein', pick.proteinG, C.protein], ['Carbs', pick.carbsG, C.carbs], ['Fat', pick.fatG, C.fat]].map(([l, v, col]) => (
                <View key={l} style={{ alignItems: 'center' }}>
                  <Text style={[T.numM, { color: col }]}>{Math.round(v * servings)}{l === 'kcal' ? '' : 'g'}</Text>
                  <Text style={T.caption}>{l}</Text>
                </View>
              ))}
            </View>
          </Card>
          <ErrorText>{err}</ErrorText>
          <Button title={`Add to ${MEALS.find((m) => m[0] === meal)[1].toLowerCase()}`} icon="plus" onPress={add} loading={busy} />
          <Button kind="ghost" title="Choose another food" onPress={() => setPick(null)} />
        </View>
      ) : (
        <>
          <Field placeholder="Search dosa, chicken, paneer…" value={q} onChangeText={setQ} autoFocus
            right={<Feather name="search" size={18} color={C.text3} />} />
          <ErrorText>{err}</ErrorText>
          <FlatList
            style={{ marginTop: 12 }}
            data={foods}
            keyExtractor={(f) => String(f.id)}
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.border }} />}
            renderItem={({ item }) => (
              <Pressable onPress={() => { setPick(item); setServings(1); }} style={[s.row, { paddingVertical: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={T.titleS}>{item.name}</Text>
                  <Text style={T.caption}>{item.serving} · P {item.proteinG} C {item.carbsG} F {item.fatG}</Text>
                </View>
                <Text style={T.label}>{Math.round(item.kcal)}</Text>
                <Feather name="plus-circle" size={22} color={C.accent} />
              </Pressable>
            )}
            ListEmptyComponent={<Text style={[T.bodyS, { textAlign: 'center', marginTop: 24 }]}>No foods found</Text>}
          />
        </>
      )}
    </Screen>
  );
}
