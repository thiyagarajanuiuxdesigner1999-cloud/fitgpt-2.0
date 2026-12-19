import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, IconButton, ErrorText, Loading, SectionHeader, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';

const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

function Num({ label, value, sub, color = C.text }) {
  return (
    <Card style={{ flex: 1, minWidth: 150, gap: 2 }}>
      <Text style={T.caption}>{label}</Text>
      <Text style={[T.titleL, { color, fontSize: 26, lineHeight: 32 }]}>{value}</Text>
      {sub ? <Text style={T.caption}>{sub}</Text> : null}
    </Card>
  );
}

// Owner dashboard: only shown to accounts listed in ADMIN_EMAILS on the server.
export default function Owner() {
  const router = useRouter();
  const [m, setM] = useState(null);
  const [errs, setErrs] = useState([]);
  const [fb, setFb] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    try {
      setErr('');
      const [metrics, e, f] = await Promise.all([api('/admin/metrics'), api('/admin/errors'), api('/admin/feedback')]);
      setM(metrics); setErrs(e.errors); setFb(f);
    } catch (e) { setErr(e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!m && !err) return <Loading />;
  const maxSign = m ? Math.max(1, ...m.signupsByDay.map((d) => d.signups)) : 1;

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Owner dashboard</Text>
          <Text style={T.caption}>Live numbers from the FitGPT server</Text>
        </View>
        <IconButton icon="refresh-cw" onPress={load} />
      </View>
      <ErrorText>{err}</ErrorText>
      {m && (
        <>
          <SectionHeader title="People" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Num label="Total users" value={m.users.total} sub={`+${m.users.new_7d} this week`} />
            <Num label="Active this week" value={m.users.active_7d} sub={`${m.users.active_today} today · ${m.users.active_30d} in 30 days`} color={C.accent} />
            <Num label="Trainers" value={m.trainers.trainers} sub={`${m.trainers.clients} clients added`} />
            <Num label="Trainer Pro" value={m.pro.active} sub="active subscriptions" color={C.carbs} />
          </View>

          <SectionHeader title="Money" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Num label="Last 30 days" value={inr(m.revenue.inr30d)} color={C.success} />
            <Num label="All time" value={inr(m.revenue.inrAll)} sub={`${m.revenue.payments} payments`} />
          </View>

          <SectionHeader title="Usage this week" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Num label="Workouts finished" value={m.activity.workouts_7d} />
            <Num label="Meals logged" value={m.activity.meals_7d} />
            <Num label="Coach questions" value={m.activity.coach_7d} />
            <Num label="App errors" value={m.activity.errors_7d} color={m.activity.errors_7d ? C.danger : C.success} />
          </View>

          <SectionHeader title="Sign-ups, last 14 days" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 110 }}>
              {m.signupsByDay.map((d) => (
                <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <Text style={[T.caption, { fontSize: 10 }]}>{d.signups || ''}</Text>
                  <View style={{ width: '100%', height: Math.max(3, (d.signups / maxSign) * 80), borderRadius: 4, backgroundColor: d.signups ? C.accent : C.surface3 }} />
                </View>
              ))}
            </View>
            <View style={[s.row, { justifyContent: 'space-between', marginTop: 6 }]}>
              <Text style={T.caption}>{m.signupsByDay[0].day.slice(5)}</Text>
              <Text style={T.caption}>Today</Text>
            </View>
          </Card>

          <SectionHeader title="Tester feedback" />
          {fb && fb.items.length > 0 ? (
            <>
              <Card style={[s.row, { gap: 10 }]}>
                <Feather name="star" size={18} color={C.carbs} />
                <Text style={T.bodyS}>{fb.averageRating30d ? `${fb.averageRating30d} / 5 average` : 'No ratings yet'} · {fb.count30d} message{fb.count30d === 1 ? '' : 's'} in 30 days</Text>
              </Card>
              {fb.items.slice(0, 15).map((f, i) => (
                <Card key={i} style={{ gap: 4 }}>
                  <View style={[s.row, { gap: 8 }]}>
                    <Text style={[T.titleS, { flex: 1 }]}>{f.name || 'Deleted user'}</Text>
                    {f.rating ? <Text style={[T.caption, { color: C.carbs }]}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</Text> : null}
                  </View>
                  <Text style={T.bodyS}>{f.message}</Text>
                  <Text style={T.caption}>{f.email || ''}{f.screen ? ` · from ${f.screen}` : ''} · {new Date(f.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
                </Card>
              ))}
            </>
          ) : (
            <Card><Text style={T.bodyS}>No feedback yet. Testers can send it from Profile → Send feedback.</Text></Card>
          )}

          <SectionHeader title="Recent app errors" />
          {errs.length === 0 ? (
            <Card style={[s.row, { gap: 10 }]}>
              <Feather name="check-circle" size={18} color={C.success} />
              <Text style={T.bodyS}>No errors reported in the last 7 days.</Text>
            </Card>
          ) : errs.map((e, i) => (
            <Pressable key={i} onPress={() => setOpen(open === i ? null : i)}>
              <Card style={{ gap: 4 }}>
                <View style={[s.row, { gap: 8 }]}>
                  <Feather name="alert-triangle" size={16} color={C.danger} />
                  <Text style={[T.titleS, { flex: 1 }]} numberOfLines={open === i ? undefined : 2}>{e.message}</Text>
                  <Text style={T.caption}>×{e.count}</Text>
                </View>
                <Text style={T.caption}>{e.screen || 'unknown screen'} · {e.platform || '?'} {e.appVersion} · {new Date(e.lastSeen).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</Text>
                {open === i && e.stack ? <Text style={[T.caption, { fontFamily: 'monospace', fontSize: 11 }]}>{e.stack}</Text> : null}
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}
