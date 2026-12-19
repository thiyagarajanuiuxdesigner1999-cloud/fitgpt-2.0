import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, IconButton, Tile, s } from '../src/ui';
import { C, T } from '../src/theme';

const RULES = [
  ['trending-up', C.accent, 'Finish a workout', 'Any workout you complete in FitGPT', '+50'],
  ['coffee', C.carbs, 'Follow your diet for a day', 'Log at least 3 meals in a day', '+30'],
  ['zap', C.accentLight, '7-day streak', 'A workout or diet day, 7 days in a row', '+100'],
];

export default function LeaderboardInfo() {
  const router = useRouter();
  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>How points work</Text>
      </View>
      <Card accent style={{ gap: 10 }}>
        <Tile icon="award" />
        <Text style={T.titleM}>Points reward showing up, not being the fittest</Text>
        <Text style={T.bodyS}>Everyone earns the same for each workout and each diet day, so a beginner can beat a gym regular by being consistent.</Text>
      </Card>
      <Text style={T.titleM}>Ways to earn</Text>
      <Card style={{ padding: 4, gap: 0 }}>
        {RULES.map(([ic, col, l, d, p]) => (
          <View key={l} style={[s.row, { gap: 12, padding: 12 }]}>
            <Tile icon={ic} color={col} />
            <View style={{ flex: 1 }}><Text style={T.titleS}>{l}</Text><Text style={T.caption}>{d}</Text></View>
            <Text style={[T.titleS, { color: C.accentLight }]}>{p}</Text>
          </View>
        ))}
      </Card>
      <Text style={T.titleM}>Two boards</Text>
      <Card style={{ gap: 8 }}>
        <Text style={T.bodyS}>Weekly steps resets every Sunday at midnight. Workout and diet points reset at the end of each month.</Text>
        <Text style={T.bodyS}>Steps come from your phone's step counter. Only activity tracked in FitGPT counts.</Text>
      </Card>
    </Screen>
  );
}
