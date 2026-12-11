import { useState } from 'react';
import { Text, View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Button, Card, Ring, Logo, s } from '../../src/ui';
import { C, T } from '../../src/theme';

const SLIDES = [
  { a: 'Your AI coach,', b: 'built around you.', body: 'Tell FitGPT your goal, schedule and food habits. It builds a training and nutrition plan that adapts every week.', icon: 'zap' },
  { a: 'Eat for your goal,', b: 'not a diet.', body: 'Search Indian foods you actually eat. Calories and macros are tracked for you.', icon: 'pie-chart' },
  { a: 'Progress you', b: 'can actually see.', body: 'Weight, steps, workouts and strength in one place, with an AI coach that explains what changed.', icon: 'trending-up' },
];

export default function Welcome() {
  const [i, setI] = useState(0);
  const router = useRouter();
  const sl = SLIDES[i];
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, gap: 20, paddingBottom: 24 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Logo />
          <Pressable onPress={() => router.push('/(auth)/login')}><Text style={T.label}>Log in</Text></Pressable>
        </View>
        <Card style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1209' }}>
          <Ring size={190} stroke={14} value={(i + 1) / 3}>
            <Feather name={sl.icon} size={54} color={C.accent} />
          </Ring>
        </Card>
        <View style={s.row}>
          {SLIDES.map((_, k) => <View key={k} style={{ height: 8, width: k === i ? 24 : 8, borderRadius: 4, backgroundColor: k === i ? C.accent : C.surface3 }} />)}
        </View>
        <Text style={T.display}>{sl.a} <Text style={{ color: C.accent }}>{sl.b}</Text></Text>
        <Text style={T.body}>{sl.body}</Text>
        <View style={[s.row, { gap: 12 }]}>
          {i > 0 && <Button kind="secondary" title="Back" onPress={() => setI(i - 1)} />}
          <Button style={{ flex: 1 }} title={i === 2 ? 'Get started' : 'Next'} icon="arrow-right"
            onPress={() => (i === 2 ? router.push('/(auth)/signup') : setI(i + 1))} />
        </View>
      </View>
    </Screen>
  );
}
