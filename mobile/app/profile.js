import { Alert, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen, Card, IconButton, Button, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';
import { useAuth } from '../src/auth';
import RemindersCard from '../src/RemindersCard';
import { clearReminders } from '../src/reminders';

const GOAL = { build_muscle: 'Build lean muscle', lose_fat: 'Lose fat', get_fit: 'Get fitter', endurance: 'Endurance' };

export default function Profile() {
  const router = useRouter();
  const { profile, plan, signOut: authSignOut } = useAuth();
  const signOut = async () => { await clearReminders(); authSignOut(); };
  if (!profile) return null;

  const del = () => Alert.alert('Delete account?', 'This permanently removes your workouts, meals and progress. It cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await api('/me', { method: 'DELETE' }).catch(() => {}); signOut(); } },
  ]);

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Profile</Text>
      </View>
      <Card style={{ alignItems: 'center' }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.accentDim, borderWidth: 2, borderColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[T.titleL, { color: C.accent }]}>{profile.fullName.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}</Text>
        </View>
        <Text style={T.titleL}>{profile.fullName}</Text>
        <Text style={T.bodyS}>{profile.email}</Text>
      </Card>
      <Card>
        <Text style={T.titleS}>My plan</Text>
        {[['Goal', `${GOAL[profile.goal]}${profile.targetWeightKg ? ` → ${profile.targetWeightKg} kg` : ''}`],
          ['Body', `${profile.heightCm} cm · ${profile.weightKg} kg`],
          ['Calories', `${plan?.calories} kcal · P${plan?.proteinG} C${plan?.carbsG} F${plan?.fatG}`],
          ['Training', `${profile.trainingDays.length} days · ${profile.sessionMinutes} min`],
          ['Steps', `${plan?.stepGoal.toLocaleString()} / day`]].map(([l, v]) => (
          <View key={l} style={[s.row, { justifyContent: 'space-between' }]}><Text style={T.bodyS}>{l}</Text><Text style={[T.label, { color: C.text }]}>{v}</Text></View>
        ))}
      </Card>
      <RemindersCard trainingDays={profile.trainingDays} />
      <Card style={{ gap: 4 }}>
        {[['bar-chart-2', 'Leaderboards', '/leaderboard'], ['users', 'Trainer mode · my clients', '/trainer'], ['shopping-cart', 'Grocery list', '/grocery'], ['music', 'Workout music', '/music'], ['award', 'Challenges', '/challenges']].map(([ic, l, to]) => (
          <Pressable key={l} onPress={() => router.push(to)} style={[s.row, { paddingVertical: 10 }]}>
            <Feather name={ic} size={18} color={C.accent} />
            <Text style={[T.body, { flex: 1, color: C.text }]}>{l}</Text>
            <Feather name="chevron-right" size={18} color={C.text3} />
          </Pressable>
        ))}
      </Card>
      <Button kind="secondary" title="Redo setup" icon="refresh-cw" onPress={() => router.push('/onboarding')} />
      <Button kind="danger" title="Log out" icon="log-out" onPress={signOut} />
      <Button kind="ghost" title="Delete account" onPress={del} />
    </Screen>
  );
}
