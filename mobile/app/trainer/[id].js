import { useCallback, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, ErrorText, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api, API_URL } from '../../src/api';
import { PlanView, GOALS } from '../../src/PlanView';

const DIET = { veg: 'Vegetarian', egg: 'Eggetarian', non_veg: 'Non-veg', vegan: 'Vegan' };

export default function ClientPlan() {
  const router = useRouter();
  const { id, fresh } = useLocalSearchParams();
  const [c, setC] = useState(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const load = useCallback(() => api(`/trainer/clients/${id}`).then(setC).catch((e) => setErr(e.message)), [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!c) return err ? <Screen><IconButton icon="chevron-left" onPress={() => router.back()} /><ErrorText>{err}</ErrorText></Screen> : <Loading />;

  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : API_URL;
  const link = `${origin}/plan/${c.shareToken}`;
  const first = c.name.split(' ')[0];
  const message = `Hi ${first}, your week 1 FitGPT plan is ready: ${c.plan.workoutsPerWeek} workouts and ${c.plan.targets.kcal} kcal a day of meals. Open it here: ${link}`;
  const phone = c.phone.replace(/[^\d]/g, '');
  const whatsapp = () => Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  const remove = async () => {
    try { await api(`/trainer/clients/${id}`, { method: 'DELETE' }); router.replace('/trainer'); } catch (e) { setErr(e.message); }
  };

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.replace('/trainer')} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>{first}'s week 1</Text>
          <Text style={T.caption}>{GOALS[c.goal]} · {c.level} · {DIET[c.diet]} · {c.location === 'gym' ? 'Gym' : 'Home'}</Text>
        </View>
      </View>
      {fresh ? (
        <Card style={[s.row, { gap: 10, borderColor: 'rgba(34,197,94,0.4)' }]}>
          <Feather name="check-circle" size={18} color={C.success} />
          <Text style={[T.bodyS, { flex: 1 }]}>Plan ready. Review it, then share it with {first}.</Text>
        </Card>
      ) : null}
      <PlanView plan={c.plan} />

      <Text style={T.titleM}>Share with {first}</Text>
      <Card style={{ gap: 12 }}>
        <Text style={T.bodyS}>{first} opens the plan from a link, no app or account needed.</Text>
        <Button title={phone ? `Send on WhatsApp` : 'Open WhatsApp'} icon="send" onPress={whatsapp} />
        <View style={[s.row, { gap: 10 }]}>
          <Button kind="secondary" small title={copied ? 'Link copied' : 'Copy link'} icon={copied ? 'check' : 'link'} onPress={copy} style={{ flex: 1 }} />
          <Button kind="secondary" small title="Client view" icon="eye" onPress={() => router.push(`/plan/${c.shareToken}`)} style={{ flex: 1 }} />
        </View>
      </Card>
      <ErrorText>{err}</ErrorText>
      <Button kind="ghost" title="Remove client" onPress={remove} />
    </Screen>
  );
}
