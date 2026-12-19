import { useCallback, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, ErrorText, Loading, Field, s } from '../../src/ui';
import { confirm } from '../../src/confirm';
import { C, T } from '../../src/theme';
import { api, API_URL } from '../../src/api';
import { PlanView, GOALS } from '../../src/PlanView';

const DIET = { veg: 'Vegetarian', egg: 'Eggetarian', non_veg: 'Non-veg', vegan: 'Vegan' };

export default function ClientPlan() {
  const router = useRouter();
  const { id, fresh, saved } = useLocalSearchParams();
  const [c, setC] = useState(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [nextOpen, setNextOpen] = useState(false);
  const [newWeight, setNewWeight] = useState('');
  const [busy, setBusy] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const load = useCallback(() => api(`/trainer/clients/${id}`).then(setC).catch((e) => setErr(e.message)), [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!c) return err ? <Screen><IconButton icon="chevron-left" onPress={() => router.back()} /><ErrorText>{err}</ErrorText></Screen> : <Loading />;

  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : API_URL;
  const link = `${origin}/plan/${c.shareToken}`;
  const first = c.name.split(' ')[0];
  const wk = c.week || 1;
  const message = `Hi ${first}, your week ${wk} FitGPT plan is ready: ${c.plan.workoutsPerWeek} workouts and ${c.plan.targets.kcal} kcal a day of meals. Open it here: ${link}`;
  const phone = c.phone.replace(/[^\d]/g, '');
  const whatsapp = () => Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  const remove = async () => {
    if (!(await confirm(`Remove ${first}?`, 'Their plan and history are deleted and the shared link stops working.', { ok: 'Remove', destructive: true }))) return;
    try { await api(`/trainer/clients/${id}`, { method: 'DELETE' }); router.replace('/trainer'); } catch (e) { setErr(e.message); }
  };
  const startNextWeek = async () => {
    const w = Number(newWeight);
    if (!(w >= 30 && w <= 250)) { setErr('Enter this week\'s weight in kg, 30–250.'); return; }
    setErr(''); setBusy(true);
    try { setC(await api(`/trainer/clients/${id}/next-week`, { method: 'POST', body: { weightKg: w } })); setNextOpen(false); setNewWeight(''); setAdvanced(true); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const weights = [...(c.history || []).map((h) => [h.week, h.weightKg]), [wk, c.weightKg]];
  const change = weights.length > 1 ? Math.round((weights[weights.length - 1][1] - weights[0][1]) * 10) / 10 : 0;

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.replace('/trainer')} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>{first}'s week {wk}</Text>
          <Text style={T.caption}>{GOALS[c.goal]} · {c.level} · {DIET[c.diet]} · {c.location === 'gym' ? 'Gym' : 'Home'}</Text>
        </View>
      </View>
      {advanced || saved ? (
        <Card style={[s.row, { gap: 10, borderColor: 'rgba(34,197,94,0.4)' }]}>
          <Feather name="check-circle" size={18} color={C.success} />
          <Text style={[T.bodyS, { flex: 1 }]}>{advanced ? `Week ${wk} is ready (${c.plan.phase}). Review it, then share it with ${first}.` : 'Changes saved. This week\'s plan has been redrafted.'}</Text>
        </Card>
      ) : null}
      {fresh ? (
        <Card style={[s.row, { gap: 10, borderColor: 'rgba(34,197,94,0.4)' }]}>
          <Feather name="check-circle" size={18} color={C.success} />
          <Text style={[T.bodyS, { flex: 1 }]}>Plan ready. Review it, then share it with {first}.</Text>
        </Card>
      ) : null}
      <Card style={{ gap: 10 }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>
            <Text style={T.titleS}>Week {wk}{c.plan.phase ? ` · ${c.plan.phase}` : ''}</Text>
            <Text style={T.caption}>{c.plan.block > 1 ? `Block ${c.plan.block} · ` : ''}4-week blocks: base, more reps, extra set, recovery</Text>
          </View>
          <Button kind="secondary" small title="Edit" icon="edit-2" onPress={() => router.push(`/trainer/new?edit=${id}`)} />
        </View>
        {weights.length > 1 && (
          <View style={{ gap: 6 }}>
            <View style={[s.row, { gap: 6, flexWrap: 'wrap' }]}>
              {weights.map(([w, kg]) => (
                <View key={w} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: w === wk ? 'rgba(255,106,0,0.14)' : C.surface3 }}>
                  <Text style={[T.caption, { color: w === wk ? C.accentLight : C.text2 }]}>W{w} · {kg} kg</Text>
                </View>
              ))}
            </View>
            <Text style={T.caption}>{change === 0 ? 'Weight unchanged since week 1' : `${change > 0 ? '+' : ''}${change} kg since week 1`}</Text>
          </View>
        )}
        {nextOpen ? (
          <View style={{ gap: 10 }}>
            <Field label={`${first}'s weight this week (kg)`} value={newWeight} onChangeText={setNewWeight} keyboardType="decimal-pad" placeholder={String(c.weightKg)} />
            <View style={[s.row, { gap: 10 }]}>
              <Button kind="secondary" small title="Cancel" onPress={() => { setNextOpen(false); setErr(''); }} style={{ flex: 1 }} />
              <Button small title={`Build week ${wk + 1}`} icon="chevron-right" loading={busy} onPress={startNextWeek} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button title={`Start week ${wk + 1}`} icon="calendar" onPress={() => setNextOpen(true)} />
        )}
      </Card>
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
