import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Field, ErrorText, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';

function Choice({ label, items, value, onChange, multi }) {
  const on = (v) => (multi ? value.includes(v) : value === v);
  const tap = (v) => {
    if (!multi) return onChange(v);
    if (v === 'none') return onChange([]);
    onChange(on(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={T.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {items.map(([v, l]) => {
          const sel = v === 'none' ? multi && value.length === 0 : on(v);
          return (
            <Pressable key={String(v)} onPress={() => tap(v)} style={[s.row, { gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: sel ? C.accent : C.border, backgroundColor: sel ? 'rgba(255,106,0,0.14)' : C.surface }]}>
              {sel && multi && v !== 'none' && <Feather name="check" size={13} color={C.accentLight} />}
              <Text style={[T.label, { color: sel ? C.accentLight : C.text2 }]}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const Steps = ({ step }) => (
  <View style={{ gap: 8 }}>
    <View style={[s.row, { gap: 6 }]}>{[1, 2].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? C.accent : C.surface3 }} />)}</View>
    <Text style={T.caption}>Step {step} of 2 · {step === 1 ? 'Basic details' : 'Health & lifestyle'}</Text>
  </View>
);

export default function NewClient() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ name: '', phone: '', age: '', sex: 'female', heightCm: '', weightKg: '', goal: 'lose_fat', level: 'beginner', days: 4, sessionMin: 45, location: 'gym', diet: 'egg', injuries: [], notes: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  // ?edit=<id> reuses this form to change an existing client's details.
  const { edit } = useLocalSearchParams();
  const [loaded, setLoaded] = useState(!edit);
  useEffect(() => {
    if (!edit) return;
    api(`/trainer/clients/${edit}`).then((c) => {
      setF({ name: c.name, phone: c.phone, age: String(c.age), sex: c.sex, heightCm: String(c.heightCm), weightKg: String(c.weightKg), goal: c.goal, level: c.level, days: c.days, sessionMin: c.sessionMin, location: c.location, diet: c.diet, injuries: c.injuries, notes: c.notes });
      setLoaded(true);
    }).catch((e) => { setErr(e.message); setLoaded(true); });
  }, [edit]);

  const next = () => {
    const age = Number(f.age), h = Number(f.heightCm), w = Number(f.weightKg);
    if (f.name.trim().length < 2) return setErr('Enter the client’s name.');
    if (!(age >= 14 && age <= 90)) return setErr('Age should be between 14 and 90.');
    if (!(h >= 120 && h <= 230)) return setErr('Height should be in centimetres, 120–230.');
    if (!(w >= 30 && w <= 250)) return setErr('Weight should be in kilograms, 30–250.');
    setErr(''); setStep(2);
  };

  const build = async () => {
    setErr(''); setBusy(true);
    try {
      const body = { ...f, age: Number(f.age), heightCm: Number(f.heightCm), weightKg: Number(f.weightKg) };
      if (edit) {
        await api(`/trainer/clients/${edit}`, { method: 'PATCH', body });
        router.replace(`/trainer/${edit}?saved=1`);
        return;
      }
      const c = await api('/trainer/clients', { method: 'POST', body });
      router.replace(`/trainer/${c.id}?fresh=1`);
    } catch (e) {
      if (e.status === 402) router.replace('/trainer/limit');
      else setErr(e.message);
    } finally { setBusy(false); }
  };

  if (!loaded) return <Loading />;
  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => (step === 2 ? setStep(1) : router.back())} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>{edit ? 'Edit client' : 'Add a client'}</Text>
          <Text style={T.caption}>{step === 1 ? 'Trainer mode' : `${f.name} · ${f.level}`}</Text>
        </View>
      </View>
      <Steps step={step} />
      {step === 1 ? (
        <>
          <Field label="Full name" value={f.name} onChangeText={set('name')} placeholder="Sneha R." />
          <Field label="Mobile number (for WhatsApp)" value={f.phone} onChangeText={set('phone')} placeholder="+91 98765 43210" keyboardType="phone-pad" />
          <View style={[s.row, { gap: 12, alignItems: 'flex-start' }]}>
            <View style={{ flex: 1 }}><Field label="Age" value={f.age} onChangeText={set('age')} placeholder="27" keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Height (cm)" value={f.heightCm} onChangeText={set('heightCm')} placeholder="162" keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Weight (kg)" value={f.weightKg} onChangeText={set('weightKg')} placeholder="68" keyboardType="decimal-pad" /></View>
          </View>
          <Choice label="Gender" items={[['female', 'Female'], ['male', 'Male'], ['other', 'Other']]} value={f.sex} onChange={set('sex')} />
          <Choice label="Main goal" items={[['lose_fat', 'Fat loss'], ['build_muscle', 'Muscle gain'], ['strength', 'Strength'], ['get_fit', 'General fitness']]} value={f.goal} onChange={set('goal')} />
          <Choice label="Training experience" items={[['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']]} value={f.level} onChange={set('level')} />
          <ErrorText>{err}</ErrorText>
          <Button title="Next: health & lifestyle" icon="chevron-right" onPress={next} />
        </>
      ) : (
        <>
          <Choice label="Training days per week" items={[2, 3, 4, 5, 6].map((n) => [n, String(n)])} value={f.days} onChange={set('days')} />
          <Choice label="Session length" items={[[30, '30 min'], [45, '45 min'], [60, '60 min'], [90, '90 min']]} value={f.sessionMin} onChange={set('sessionMin')} />
          <Choice label="Where they train" items={[['gym', 'Gym'], ['home', 'Home']]} value={f.location} onChange={set('location')} />
          <Choice label="Diet preference" items={[['veg', 'Vegetarian'], ['egg', 'Eggetarian'], ['non_veg', 'Non-veg'], ['vegan', 'Vegan']]} value={f.diet} onChange={set('diet')} />
          <Choice label="Injuries or pain" multi items={[['none', 'None'], ['knee', 'Knee'], ['back', 'Lower back'], ['shoulder', 'Shoulder']]} value={f.injuries} onChange={set('injuries')} />
          <Field label="Notes for the plan (optional)" value={f.notes} onChangeText={set('notes')} placeholder="Works till 7 pm, prefers evening sessions" multiline />
          <Card accent style={[s.row, { gap: 10 }]}>
            <Feather name="star" size={16} color={C.accentLight} />
            <Text style={[T.bodyS, { flex: 1 }]}>{edit ? "FitGPT redrafts this week's plan with the new details. The week number stays the same." : 'FitGPT builds week 1 from these details. You can review every workout and meal before sharing.'}</Text>
          </Card>
          <ErrorText>{err}</ErrorText>
          <Button title={edit ? 'Save changes' : 'Build weekly plan'} icon={edit ? 'check' : 'chevron-right'} loading={busy} onPress={build} />
        </>
      )}
    </Screen>
  );
}
