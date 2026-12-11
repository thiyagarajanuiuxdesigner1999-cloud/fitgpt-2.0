import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Chip, Field, Pill, ErrorText, Segmented, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const SUGGEST = ['Eggs', 'Paneer', 'Chicken', 'Rice', 'Onion', 'Tomato', 'Spinach', 'Dal', 'Curd', 'Oats'];

export default function Recipes() {
  const router = useRouter();
  const [ingredients, setIngredients] = useState(['Paneer', 'Spinach', 'Rice']);
  const [input, setInput] = useState('');
  const [minutes, setMinutes] = useState(30);
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [logged, setLogged] = useState({});

  const toggle = (x) => setIngredients((a) => (a.includes(x) ? a.filter((y) => y !== x) : [...a, x]));
  const addTyped = () => { const v = input.trim(); if (v && !ingredients.includes(v)) setIngredients([...ingredients, v]); setInput(''); };

  const generate = async () => {
    setBusy(true); setErr(''); setList(null);
    try {
      const r = await api('/nutrition/recipes', { method: 'POST', body: { ingredients, maxMinutes: minutes, date: today() } });
      setList(r); setOpen(0);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const log = async (r, i) => {
    try {
      const h = new Date().getHours();
      await api('/nutrition/logs/batch', { method: 'POST', body: { date: today(), meal: h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner', items: [{ name: r.title, kcal: r.kcal, proteinG: r.proteinG, carbsG: r.carbsG, fatG: r.fatG }] } });
      setLogged((x) => ({ ...x, [i]: true }));
    } catch (e) { setErr(e.message); }
  };

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>AI recipes</Text>
          <Text style={T.caption}>Cook with what you have, sized to your day</Text>
        </View>
      </View>
      <Card>
        <Text style={T.label}>What do you have?</Text>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {[...new Set([...ingredients, ...SUGGEST])].map((x) => <Chip key={x} label={x} on={ingredients.includes(x)} onPress={() => toggle(x)} />)}
        </View>
        <Field placeholder="Add an ingredient" value={input} onChangeText={setInput} onSubmitEditing={addTyped} returnKeyType="done"
          right={<Feather name="plus" size={20} color={C.accent} onPress={addTyped} />} />
        <Text style={T.label}>Time</Text>
        <Segmented items={[{ value: 15, label: '15 min' }, { value: 30, label: '30 min' }, { value: 45, label: '45 min' }]} value={minutes} onChange={setMinutes} />
        <Button title="Generate recipes" icon="zap" onPress={generate} loading={busy} disabled={!ingredients.length} />
      </Card>
      <ErrorText>{err}</ErrorText>
      {list?.offline && <Text style={T.caption}>Offline mode: showing sample recipes. Add an AI key on the server for personalised ones.</Text>}
      {list?.recipes.map((r, i) => (
        <Card key={i}>
          <Pressable onPress={() => setOpen(open === i ? -1 : i)} style={s.row}>
            <View style={{ flex: 1, gap: 4 }}>
              {i === 0 && <Pill label="Best fit" icon="check" />}
              <Text style={T.titleM}>{r.title}</Text>
              <Text style={T.bodyS}>{r.minutes} min · {Math.round(r.kcal)} kcal · P {Math.round(r.proteinG)} C {Math.round(r.carbsG)} F {Math.round(r.fatG)}</Text>
            </View>
            <Feather name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={C.text3} />
          </Pressable>
          {open === i && (<>
            <Text style={T.label}>Ingredients</Text>
            {r.ingredients.map((x) => <Text key={x} style={T.bodyS}>• {x}</Text>)}
            <Text style={T.label}>Steps</Text>
            {r.steps.map((x, k) => (
              <View key={k} style={[s.row, { alignItems: 'flex-start' }]}>
                <Text style={[T.label, { color: C.accent, width: 18 }]}>{k + 1}</Text>
                <Text style={[T.bodyS, { flex: 1 }]}>{x}</Text>
              </View>
            ))}
            <Button small kind={logged[i] ? 'secondary' : 'primary'} title={logged[i] ? 'Logged' : 'I made this — log it'} icon="check" disabled={logged[i]} onPress={() => log(r, i)} />
          </>)}
        </Card>
      ))}
      {list && <Text style={T.caption}>Recipes are AI-generated. Check allergens before cooking.</Text>}
    </Screen>
  );
}
