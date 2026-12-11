import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, IconButton, Segmented, Pill, s } from '../src/ui';
import { C, T } from '../src/theme';
import { getPref, setPref } from '../src/prefs';

// Workout mixes open in the user's own music app (no licensing needed in FitGPT).
const MIXES = [
  { title: 'Heavy lifting', bpm: '90–110', mood: 'Hard-hitting hip hop and phonk', icon: 'zap', color: C.accent, q: 'gym phonk workout' },
  { title: 'Tamil gym hits', bpm: '120–140', mood: 'Anirudh-style mass beats', icon: 'music', color: '#F472B6', q: 'tamil gym workout songs' },
  { title: 'Bollywood pump', bpm: '120–130', mood: 'High-energy Hindi tracks', icon: 'trending-up', color: '#FBBF24', q: 'bollywood workout songs' },
  { title: 'Cardio & running', bpm: '150–170', mood: 'EDM to keep your pace up', icon: 'activity', color: C.steps, q: 'running edm 160 bpm' },
  { title: 'HIIT intervals', bpm: '140–160', mood: 'Fast drops for work sets', icon: 'clock', color: '#38BDF8', q: 'hiit workout music' },
  { title: 'Cool-down & stretch', bpm: '60–80', mood: 'Lo-fi and calm instrumentals', icon: 'wind', color: C.sleep, q: 'lofi stretching music' },
];

const APPS = {
  spotify: { label: 'Spotify', app: (q) => `spotify:search:${encodeURIComponent(q)}`, web: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}` },
  ytmusic: { label: 'YT Music', app: null, web: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}` },
  jiosaavn: { label: 'JioSaavn', app: null, web: (q) => `https://www.jiosaavn.com/search/${encodeURIComponent(q)}` },
};

export default function Music() {
  const router = useRouter();
  const [appKey, setAppKey] = useState('spotify');
  useEffect(() => { getPref('musicApp', 'spotify').then(setAppKey); }, []);
  const choose = (k) => { setAppKey(k); setPref('musicApp', k); };

  const open = async (q) => {
    const a = APPS[appKey];
    if (a.app && (await Linking.canOpenURL(a.app(q)).catch(() => false))) return Linking.openURL(a.app(q));
    Linking.openURL(a.web(q));
  };

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Workout music</Text>
          <Text style={T.caption}>Opens in your music app. Come back to keep logging sets.</Text>
        </View>
      </View>
      <Segmented items={Object.entries(APPS).map(([value, a]) => ({ value, label: a.label }))} value={appKey} onChange={choose} />
      {MIXES.map((m) => (
        <Pressable key={m.title} onPress={() => open(m.q)}>
          <Card style={s.row}>
            <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: m.color + '29', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={m.icon} size={22} color={m.color} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={T.titleS}>{m.title}</Text>
              <Text style={T.caption}>{m.mood}</Text>
            </View>
            <Pill label={`${m.bpm} BPM`} color={m.color} />
            <Feather name="play-circle" size={26} color={C.text} />
          </Card>
        </Pressable>
      ))}
      <Card accent style={[s.row, { alignItems: 'flex-start' }]}>
        <Feather name="info" size={18} color={C.accent} />
        <Text style={[T.bodyS, { flex: 1, color: C.text }]}>Match tempo to the work: slower, heavier beats for strength sets, 150+ BPM for cardio, and calm music to bring your heart rate down after.</Text>
      </Card>
    </Screen>
  );
}
