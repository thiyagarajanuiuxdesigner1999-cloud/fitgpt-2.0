import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Bar, ErrorText, Loading, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api, today } from '../src/api';

const initials = (n) => n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
const fmt = (n) => n.toLocaleString('en-IN');
const name = (n) => (n || '').replace(/\.$/, '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const label = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}`;
const left = (to) => { const ms = new Date(to + 'T23:59:59') - new Date(); const d = Math.floor(ms / 864e5); const h = Math.floor((ms % 864e5) / 36e5); return ms > 0 ? `${d}d ${h}h left` : 'ends today'; };

function Avatar({ name, size = 36, color = C.steps, you }) {
  const c = you ? C.accent : color;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: c, backgroundColor: c + '22', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: you ? C.accentLight : c, fontWeight: '600', fontSize: size * 0.33 }}>{initials(name)}</Text>
    </View>
  );
}

function Podium({ rows, unit }) {
  const top = [rows[1], rows[0], rows[2]].filter(Boolean);
  const height = { 1: 96, 2: 64, 3: 44 };
  return (
    <View style={[s.row, { justifyContent: 'center', alignItems: 'flex-end', gap: 10, paddingTop: 8 }]}>
      {top.map((r) => {
        const first = r.rank === 1;
        return (
          <View key={r.id} style={{ width: 104, alignItems: 'center', gap: 6 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: first ? C.accent : C.accentDim, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontWeight: '700', color: first ? C.onAccent : C.accentLight }}>{r.rank}</Text>
            </View>
            <Avatar name={r.name} size={first ? 68 : 56} color={first ? C.accent : C.steps} you={r.you} />
            <Text style={[T.titleS, { textAlign: 'center' }]} numberOfLines={1}>{r.you ? 'You' : r.name}</Text>
            <Text style={T.caption}>{fmt(r.score)}{unit}</Text>
            <View style={{ alignSelf: 'stretch', height: height[r.rank], borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: first ? 'rgba(255,106,0,0.18)' : C.surface2, borderWidth: 1, borderColor: first ? 'rgba(255,106,0,0.6)' : C.border }} />
          </View>
        );
      })}
    </View>
  );
}

export default function Leaderboard() {
  const router = useRouter();
  const [type, setType] = useState('steps');
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    setErr('');
    api('/leaderboard', { query: { type, date: today() } }).then(setD).catch((e) => setErr(e.message));
  }, [type]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const steps = type === 'steps';
  const unit = steps ? '' : ' pts';
  const me = d?.you;
  const above = me && d.rows[me.rank - 2];
  const progress = me && above ? Math.min(1, me.score / Math.max(1, above.score)) : 1;

  return (
    <Screen onRefresh={load}>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Leaderboard</Text>
          <Text style={T.caption}>Rank up with the FitGPT community</Text>
        </View>
        <IconButton icon="info" onPress={() => router.push('/leaderboard-info')} />
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 14, padding: 4, gap: 4 }}>
        {[['steps', 'Weekly steps', 'activity'], ['points', 'Workout & diet points', 'zap']].map(([v, l, ic]) => {
          const on = type === v;
          return (
            <Pressable key={v} onPress={() => { setD(null); setType(v); }} style={{ flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 10, backgroundColor: on ? C.accent : 'transparent' }}>
              <Feather name={ic} size={15} color={on ? C.onAccent : C.text2} />
              <Text style={[T.label, { color: on ? C.onAccent : C.text2 }]}>{l}</Text>
            </Pressable>
          );
        })}
      </View>

      <ErrorText>{err}</ErrorText>
      {!d ? (!err && <View style={{ height: 300 }}><Loading /></View>) : (
        <>
          <View style={s.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={T.titleM}>{steps ? `This week · ${label(d.from)} – ${label(d.to)}` : `This month · ${MONTHS[Number(d.from.slice(5, 7)) - 1]}`}</Text>
              <View style={s.row}><Feather name="clock" size={12} color={C.text3} /><Text style={T.caption}>Resets {steps ? 'Sunday midnight' : `${label(d.to)}`} · {left(d.to)}</Text></View>
            </View>
          </View>

          {!steps && (
            <View style={[s.row, { gap: 8 }]}>
              {[['trending-up', `+${d.points.workout}`, 'Workout done', C.accent], ['coffee', `+${d.points.dietDay}`, 'Diet plan day', C.carbs], ['zap', `+${d.points.streak}`, '7-day streak', C.accentLight]].map(([ic, p, l, col]) => (
                <Card key={l} style={{ flex: 1, padding: 12, gap: 4 }}>
                  <View style={s.row}><Feather name={ic} size={16} color={col} /><Text style={T.titleS}>{p}</Text></View>
                  <Text style={T.caption}>{l}</Text>
                </Card>
              ))}
            </View>
          )}

          <Podium rows={d.rows} unit={unit} />

          {me && (
            <Card accent style={{ gap: 14 }}>
              <View style={s.row}>
                <Avatar name={d.rows.find((r) => r.you)?.name || "You"} size={52} you />
                <View style={{ flex: 1 }}>
                  <Text style={[T.label, { color: C.accentLight }]}>Your rank</Text>
                  <View style={[s.row, { alignItems: 'baseline' }]}>
                    <Text style={T.numL}>#{me.rank}</Text>
                    <Text style={T.bodyS}>{fmt(me.score)} {steps ? 'steps' : 'pts'}</Text>
                  </View>
                </View>
                <Text style={T.caption}>of {d.total}</Text>
              </View>
              <Bar value={progress} />
              <Text style={T.bodyS}>
                {me.rank === 1 ? 'You are leading. Keep it up to hold the top spot.'
                  : steps ? `${fmt(me.gap)} steps to pass ${name(me.nextName)}. ${me.gap <= 8000 ? `About ${Math.max(1, Math.round(me.gap / 100))} minutes of walking gets you there.` : `That's about ${(me.gap * 0.00075).toFixed(1)} km of walking before the week ends.`}`
                    : `${fmt(me.gap)} pts to pass ${name(me.nextName)}. Each workout is +${d.points.workout}, each full diet day +${d.points.dietDay}.`}
              </Text>
              <Button title={steps ? 'See my steps' : 'Start a workout'} icon="chevron-right" onPress={() => router.push(steps ? '/steps' : '/(tabs)/train')} />
            </Card>
          )}

          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={T.titleM}>Rankings</Text>
            <Text style={T.caption}>{d.total} people</Text>
          </View>
          <Card style={{ padding: 4, gap: 0 }}>
            {d.rows.slice(0, 15).map((r) => (
              <View key={r.id} style={[s.row, { gap: 12, padding: 12, borderRadius: 14, backgroundColor: r.you ? 'rgba(255,106,0,0.10)' : 'transparent' }]}>
                <Text style={[T.titleS, { width: 24, textAlign: 'center', color: r.you ? C.accent : C.text2 }]}>{r.rank}</Text>
                <Avatar name={r.name} you={r.you} />
                <View style={{ flex: 1 }}>
                  <Text style={[T.titleS, r.you && { color: C.accentLight }]}>{r.you ? 'You' : r.name}</Text>
                  <Text style={T.caption}>{r.detail}{r.sample ? ' · sample member' : ''}</Text>
                </View>
                <Text style={T.titleS}>{fmt(r.score)}</Text>
              </View>
            ))}
          </Card>
          <Text style={[T.caption, { textAlign: 'center' }]}>
            {steps ? 'Steps sync from your phone. ' : 'Points come from workouts you finish and days you log 3+ meals. '}
            Sample members are shown until more friends join.
          </Text>
        </>
      )}
    </Screen>
  );
}
