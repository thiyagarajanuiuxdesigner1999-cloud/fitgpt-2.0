import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Ring, Pill, ErrorText, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';

const TIPS = ['Prop the phone at hip height, 2–3 m away', 'Side view for squats, deadlifts and rows', 'Front view for presses and lunges', 'Pause at the hardest point of the rep'];

export default function FormCheck() {
  const router = useRouter();
  const { exercise = 'Exercise' } = useLocalSearchParams();
  const [photo, setPhoto] = useState(null);
  const [r, setR] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (camera) => {
    setErr('');
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setErr('Allow camera or photo access in Settings to use form check.');
    const opts = { mediaTypes: ['images'], quality: 0.8 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled) return;
    const small = await ImageManipulator.manipulateAsync(res.assets[0].uri, [{ resize: { width: 1024 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    setPhoto(small.uri); setR(null); setBusy(true);
    try { setR(await api('/workouts/form-check', { method: 'POST', body: { exercise: String(exercise), imageBase64: small.base64, mediaType: 'image/jpeg' } })); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const scoreColor = (n) => (n >= 8 ? C.success : n >= 5 ? C.warning : C.danger || C.accent);

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Form check</Text>
          <Text style={T.caption}>{exercise}</Text>
        </View>
      </View>

      <Pressable onPress={() => pick(true)} style={{ height: 340, borderRadius: 24, overflow: 'hidden', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
          <View style={{ alignItems: 'center', gap: 10, padding: 20 }}>
            <Feather name="camera" size={40} color={C.accent} />
            <Text style={T.titleS}>Take a photo mid-rep</Text>
            {TIPS.map((t) => <Text key={t} style={[T.caption, { textAlign: 'center' }]}>• {t}</Text>)}
          </View>
        )}
        {busy && (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <ActivityIndicator color={C.accent} size="large" /><Text style={T.titleS}>Checking your form…</Text>
          </View>
        )}
      </Pressable>
      <View style={[s.row, { gap: 10 }]}>
        <Button style={{ flex: 1 }} title={photo ? 'Retake' : 'Camera'} icon="camera" kind={photo ? 'secondary' : 'primary'} onPress={() => pick(true)} />
        <Button style={{ flex: 1 }} title="Gallery" icon="image" kind="secondary" onPress={() => pick(false)} />
      </View>
      <ErrorText>{err}</ErrorText>

      {r && !r.isExercise && <Card><Text style={T.body}>{r.summary}</Text></Card>}
      {r && r.isExercise && (<>
        <Card style={[s.row, { gap: 16 }]}>
          <Ring size={92} value={(r.score || 0) / 10} color={scoreColor(r.score)}>
            <Text style={T.numM}>{r.score}</Text><Text style={T.caption}>/ 10</Text>
          </Ring>
          <Text style={[T.body, { flex: 1 }]}>{r.summary}</Text>
        </Card>
        {r.safety ? (
          <Card style={[s.row, { alignItems: 'flex-start', borderColor: C.warning }]}>
            <Feather name="alert-triangle" size={18} color={C.warning} />
            <Text style={[T.bodyS, { flex: 1, color: C.text }]}>{r.safety}</Text>
          </Card>
        ) : null}
        {r.good.length > 0 && (
          <Card>
            <Pill label="Doing well" icon="check" />
            {r.good.map((g) => <Text key={g} style={T.bodyS}>• {g}</Text>)}
          </Card>
        )}
        {r.fixes.length > 0 && (
          <Card>
            <Pill label="Fix next set" icon="tool" color={C.accent} />
            {r.fixes.map((f, i) => (
              <View key={f} style={[s.row, { alignItems: 'flex-start' }]}>
                <Text style={[T.label, { color: C.accent, width: 18 }]}>{i + 1}</Text>
                <Text style={[T.bodyS, { flex: 1 }]}>{f}</Text>
              </View>
            ))}
          </Card>
        )}
        <Text style={T.caption}>AI feedback from one photo. It can't see your full movement, so if something hurts, stop and ask a coach or physio.</Text>
      </>)}
    </Screen>
  );
}
