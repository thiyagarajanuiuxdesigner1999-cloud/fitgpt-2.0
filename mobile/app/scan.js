import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Chip, Pill, ErrorText, Ring, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Snack'], ['dinner', 'Dinner'], ['post_workout', 'Post-workout']];
const guessMeal = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner'; };

export default function Scan() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [meal, setMeal] = useState(params.meal || guessMeal());
  const [photo, setPhoto] = useState(null);
  const [items, setItems] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (camera) => {
    setErr('');
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setErr(camera ? 'Camera access is off. Turn it on in Settings, or choose a photo instead.' : 'Photo access is off. Turn it on in Settings.');
    const opts = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled) return;
    // Shrink before upload: faster, cheaper, and plenty for recognition.
    const small = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 1024 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    setPhoto(small.uri);
    setItems(null);
    setBusy(true);
    try {
      const res = await api('/nutrition/scan', { method: 'POST', body: { imageBase64: small.base64, mediaType: 'image/jpeg' } });
      if (!res.isFood) { setErr(res.note || "That doesn't look like food. Try another photo."); return; }
      setItems(res.items.map((i, k) => ({ ...i, key: k, on: true, factor: 1 })));
      setNote(res.note || '');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const chosen = (items || []).filter((i) => i.on);
  const total = (k) => Math.round(chosen.reduce((a, i) => a + i[k] * i.factor, 0));
  const setItem = (key, patch) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  const save = async () => {
    setSaving(true); setErr('');
    try {
      await api('/nutrition/logs/batch', {
        method: 'POST',
        body: {
          date: today(), meal,
          items: chosen.map((i) => ({ name: `${i.name}${i.factor !== 1 ? ` ×${i.factor}` : ''}`, kcal: Math.round(i.kcal * i.factor), proteinG: Math.round(i.proteinG * i.factor), carbsG: Math.round(i.carbsG * i.factor), fatG: Math.round(i.fatG * i.factor) })),
        },
      });
      router.back();
    } catch (e) { setErr(e.message); } finally { setSaving(false); }
  };

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="x" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Scan a meal</Text>
      </View>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {MEALS.map(([v, l]) => <Chip key={v} label={l} on={meal === v} onPress={() => setMeal(v)} />)}
      </View>

      <Pressable onPress={() => pick(true)} style={{ height: 280, borderRadius: 24, overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} /> : (
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Feather name="camera" size={40} color={C.accent} />
            <Text style={T.titleS}>Take a photo of your plate</Text>
            <Text style={T.bodyS}>Shoot from above, in good light</Text>
          </View>
        )}
        {busy && (
          <View style={{ position: 'absolute', inset: 0, top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <ActivityIndicator color={C.accent} size="large" /><Text style={T.titleS}>Recognising food…</Text>
          </View>
        )}
      </Pressable>
      <View style={[s.row, { gap: 10 }]}>
        <Button style={{ flex: 1 }} title={photo ? 'Retake' : 'Camera'} icon="camera" onPress={() => pick(true)} kind={photo ? 'secondary' : 'primary'} />
        <Button style={{ flex: 1 }} title="Gallery" icon="image" kind="secondary" onPress={() => pick(false)} />
      </View>
      <ErrorText>{err}</ErrorText>

      {items && (<>
        <Card style={[s.row, { gap: 16 }]}>
          <Ring size={96} value={1} segments={total('kcal') ? [[total('proteinG') * 4 / total('kcal'), C.protein], [total('carbsG') * 4 / total('kcal'), C.carbs], [total('fatG') * 9 / total('kcal'), C.fat]] : [[0, C.accent]]}>
            <Text style={T.numM}>{total('kcal')}</Text><Text style={T.caption}>kcal</Text>
          </Ring>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[T.label, { color: C.protein }]}>Protein {total('proteinG')} g</Text>
            <Text style={[T.label, { color: C.carbs }]}>Carbs {total('carbsG')} g</Text>
            <Text style={[T.label, { color: C.fat }]}>Fat {total('fatG')} g</Text>
          </View>
        </Card>
        {items.map((i) => (
          <Card key={i.key} style={{ gap: 8, opacity: i.on ? 1 : 0.5 }}>
            <View style={s.row}>
              <Pressable onPress={() => setItem(i.key, { on: !i.on })} style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: i.on ? C.accent : 'transparent', borderWidth: i.on ? 0 : 1, borderColor: C.borderStrong, alignItems: 'center', justifyContent: 'center' }}>
                {i.on && <Feather name="check" size={14} color={C.onAccent} />}
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={T.titleS}>{i.name}</Text>
                <Text style={T.caption}>{i.portion} · P {Math.round(i.proteinG * i.factor)} C {Math.round(i.carbsG * i.factor)} F {Math.round(i.fatG * i.factor)}</Text>
              </View>
              <Text style={T.titleS}>{Math.round(i.kcal * i.factor)}</Text>
            </View>
            <View style={s.row}>
              {i.confidence < 0.6 && <Pill label="Check this" color={C.warning} icon="alert-circle" />}
              <View style={{ flex: 1 }} />
              {[0.5, 1, 1.5, 2].map((f) => <Chip key={f} label={`${f}×`} on={i.factor === f} onPress={() => setItem(i.key, { factor: f })} />)}
            </View>
          </Card>
        ))}
        {note ? <Text style={T.caption}>{note}</Text> : null}
        <Text style={T.caption}>Portions are estimated from the photo. Adjust anything that looks off.</Text>
        <Button title={`Log ${chosen.length} item${chosen.length !== 1 ? 's' : ''} · ${total('kcal')} kcal`} icon="check" onPress={save} loading={saving} disabled={!chosen.length} />
      </>)}
    </Screen>
  );
}
