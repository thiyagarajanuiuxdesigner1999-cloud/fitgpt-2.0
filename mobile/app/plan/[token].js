import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, ErrorText, Loading, Logo, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { API_URL } from '../../src/api';
import { PlanView } from '../../src/PlanView';

// Public page a client opens from the trainer's WhatsApp link. No login.
export default function SharedPlan() {
  const { token } = useLocalSearchParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetch(`${API_URL}/shared-plan/${encodeURIComponent(token)}`, { headers: { Accept: 'application/json' } })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Plan not found'); setD(j); })
      .catch((e) => setErr(e.message));
  }, [token]);

  if (!d && !err) return <Loading />;
  return (
    <Screen>
      <View style={[s.row, { justifyContent: 'space-between' }]}><Logo /><Text style={T.caption}>Plan from your coach</Text></View>
      <ErrorText>{err}</ErrorText>
      {d && (
        <>
          <View style={{ gap: 4 }}>
            <Text style={T.bodyS}>Hi {d.clientFirstName},</Text>
            <Text style={T.display}>Your week {d.week || 1} plan</Text>
          </View>
          <Card accent style={[s.row, { gap: 12 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: C.accent, backgroundColor: 'rgba(255,106,0,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="user" size={20} color={C.accentLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={T.titleS}>From Coach {d.trainerName.split(' ')[0]}</Text>
              <Text style={T.caption}>Built with FitGPT · tap a workout day to see the exercises</Text>
            </View>
          </Card>
          <PlanView plan={d.plan} />
          <Text style={[T.caption, { textAlign: 'center' }]}>This plan is general fitness guidance, not medical advice. Stop and tell your coach if anything hurts.</Text>
        </>
      )}
    </Screen>
  );
}
