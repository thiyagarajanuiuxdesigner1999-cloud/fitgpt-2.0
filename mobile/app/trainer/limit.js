import { useCallback, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Tile, ErrorText, Loading, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';
import { openLegal } from '../../src/confirm';

const PERKS = [
  ['users', 'Unlimited clients', 'Coach as many people as you like'],
  ['calendar', 'Weekly plans for each client', 'Workouts and South Indian diet plans, drafted by FitGPT'],
  ['share-2', 'Share on WhatsApp', 'Clients open their plan from a link, no app needed'],
];

// Trainer Pro: one payment for 30 days. Checkout opens Razorpay's secure page in the browser;
// when the trainer comes back, this screen checks the status again.
export default function TrainerPro() {
  const router = useRouter();
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [waiting, setWaiting] = useState(false);

  const load = useCallback(() => api('/billing/status').then(setSt).catch((e) => setErr(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!st && !err) return <Loading />;
  const until = st?.activeUntil ? new Date(st.activeUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const pay = async () => {
    setErr(''); setBusy(true);
    try {
      const o = await api('/billing/order', { method: 'POST' });
      if (Platform.OS === 'web') globalThis.open?.(o.checkoutUrl, '_blank');
      else await Linking.openURL(o.checkoutUrl);
      setWaiting(true);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="x" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Trainer Pro</Text>
          <Text style={T.caption}>{st?.active ? `Active until ${until}` : 'Free plan · up to 4 clients'}</Text>
        </View>
      </View>

      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <Tile icon="award" size={64} />
        <Text style={[T.titleL, { textAlign: 'center' }]}>{st?.active ? 'Trainer Pro is active' : 'Coach more than 4 clients'}</Text>
        <Text style={[T.bodyS, { textAlign: 'center' }]}>
          {st?.active ? 'You can add as many clients as you like. Pay again any time to add 30 more days.' : 'Your first 4 clients are always free. Upgrade when you need more.'}
        </Text>
      </View>

      <Card style={{ gap: 14 }}>
        {PERKS.map(([ic, l, d]) => (
          <View key={l} style={[s.row, { gap: 12 }]}>
            <Feather name={ic} size={18} color={C.accent} />
            <View style={{ flex: 1 }}><Text style={T.titleS}>{l}</Text><Text style={T.caption}>{d}</Text></View>
          </View>
        ))}
      </Card>

      {st && (
        <Card style={[s.row, { justifyContent: 'space-between' }]}>
          <View>
            <Text style={T.titleS}>₹{st.priceInr.toLocaleString('en-IN')} for {st.periodDays} days</Text>
            <Text style={T.caption}>One payment. It doesn't renew automatically.</Text>
          </View>
        </Card>
      )}

      <ErrorText>{err}</ErrorText>

      {st && !st.paymentsEnabled ? (
        <Card style={[s.row, { gap: 10 }]}>
          <Feather name="clock" size={16} color={C.info} />
          <Text style={[T.bodyS, { flex: 1 }]}>Payments aren't switched on yet. Trainer Pro opens with the official release. Your first 4 clients stay free.</Text>
        </Card>
      ) : waiting ? (
        <>
          <Card style={[s.row, { gap: 10 }]}>
            <Feather name="external-link" size={16} color={C.info} />
            <Text style={[T.bodyS, { flex: 1 }]}>Finish paying on the Razorpay page, then come back here. If you've paid, tap the button below.</Text>
          </Card>
          <Button title="I've paid, check now" icon="refresh-cw" onPress={() => { setWaiting(false); load(); }} />
        </>
      ) : st?.active ? (
        <>
          <Button title="Add a client" icon="user-plus" onPress={() => router.replace('/trainer/new')} />
          <Button kind="secondary" title={`Add 30 more days · ₹${st.priceInr}`} onPress={pay} loading={busy} />
        </>
      ) : (
        <Button title={`Upgrade · ₹${st?.priceInr ?? ''}`} icon="lock" onPress={pay} loading={busy} />
      )}

      <Text style={[T.caption, { textAlign: 'center' }]}>
        Secure payment by Razorpay: UPI, cards and net banking. See our <Text style={{ color: C.accent }} onPress={() => openLegal('terms')}>Terms</Text>.
      </Text>
    </Screen>
  );
}
