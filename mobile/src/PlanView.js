import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Card, Segmented, Tile, s } from './ui';
import { C, T } from './theme';

export const GOALS = { lose_fat: 'Fat loss', build_muscle: 'Muscle gain', strength: 'Strength', get_fit: 'General fitness' };
const fmt = (n) => Number(n).toLocaleString('en-IN');
const TYPE = { workout: ['trending-up', C.accent], active: ['activity', C.steps], rest: ['moon', C.info] };

export function Targets({ t, workouts }) {
  return (
    <View style={[s.row, { gap: 8 }]}>
      {[['trending-up', C.accent, String(workouts), 'workouts'], ['zap', C.carbs, fmt(t.kcal), 'kcal a day'], ['coffee', C.protein, `${t.protein} g`, 'protein'], ['activity', C.steps, fmt(t.steps), 'steps a day']].map(([ic, col, v, l]) => (
        <Card key={l} style={{ flex: 1, padding: 10, gap: 4, alignItems: 'center' }}>
          <Feather name={ic} size={16} color={col} />
          <Text style={T.titleS}>{v}</Text>
          <Text style={[T.caption, { textAlign: 'center' }]}>{l}</Text>
        </Card>
      ))}
    </View>
  );
}

function Workouts({ plan }) {
  const [open, setOpen] = useState(0);
  return (
    <>
      <Card style={{ padding: 4, gap: 0 }}>
        {plan.week.map((d, i) => {
          const [ic, col] = TYPE[d.type];
          const isOpen = open === i && d.exercises.length > 0;
          return (
            <View key={d.day}>
              <Pressable onPress={() => setOpen(isOpen ? -1 : i)} style={[s.row, { gap: 12, padding: 12 }]}>
                <Text style={[T.label, { width: 32, color: d.type === 'workout' ? C.accentLight : C.text3 }]}>{d.day.toUpperCase()}</Text>
                <Tile icon={ic} color={col} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={T.titleS}>{d.name}</Text>
                  <Text style={T.caption}>{d.type === 'workout' ? `${d.minutes} min · ${d.exercises.length} exercises` : d.type === 'active' ? `${d.minutes} min · active rest` : d.note}</Text>
                </View>
                {d.exercises.length > 0 && <Feather name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={C.text3} />}
              </Pressable>
              {isOpen && (
                <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
                  {d.exercises.map((e, k) => (
                    <View key={k} style={[s.row, { justifyContent: 'space-between' }]}>
                      <Text style={[T.bodyS, { color: C.text, flex: 1 }]}>{k + 1}. {e.name}{e.swapped ? '  ·  safer swap' : ''}</Text>
                      <Text style={T.caption}>{e.sets}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </Card>
      {plan.notes.map((n) => (
        <Card key={n} accent style={[s.row, { gap: 10 }]}>
          <Feather name="star" size={16} color={C.accentLight} />
          <Text style={[T.bodyS, { flex: 1 }]}>{n}</Text>
        </Card>
      ))}
    </>
  );
}

function Diet({ plan }) {
  const [day, setDay] = useState(0);
  const d = plan.diet[day];
  const t = plan.targets;
  return (
    <>
      <View style={[s.row, { gap: 6 }]}>
        {plan.diet.map((x, i) => (
          <Pressable key={x.day} onPress={() => setDay(i)} style={{ flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12, backgroundColor: i === day ? C.accent : C.surface, borderWidth: 1, borderColor: i === day ? C.accent : C.border }}>
            <Text style={[T.label, { color: i === day ? C.onAccent : C.text2 }]}>{x.day.slice(0, 1)}</Text>
          </Pressable>
        ))}
      </View>
      <Card style={{ gap: 10 }}>
        <View style={[s.row, { alignItems: 'baseline' }]}><Text style={T.numM}>{fmt(d.kcal)}</Text><Text style={T.bodyS}>kcal · {d.day}</Text></View>
        <Text style={T.caption}>Protein {d.protein} g of {t.protein} g · carbs {t.carbs} g · fat {t.fat} g</Text>
      </Card>
      <Card style={{ padding: 4, gap: 0 }}>
        {d.meals.map((m) => (
          <View key={m.meal} style={[s.row, { gap: 12, padding: 12 }]}>
            <Tile icon="coffee" color={C.carbs} size={36} />
            <View style={{ flex: 1 }}>
              <View style={s.row}><Text style={T.titleS}>{m.meal}</Text><Text style={T.caption}>{m.time}</Text></View>
              <Text style={T.bodyS}>{m.food}</Text>
              <Text style={[T.caption, { color: C.accentLight }]}>{m.kcal} kcal · {m.protein} g protein</Text>
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}

export function PlanView({ plan }) {
  const [tab, setTab] = useState('workouts');
  return (
    <>
      <Segmented items={[{ value: 'workouts', label: 'Workouts' }, { value: 'diet', label: 'Diet' }]} value={tab} onChange={setTab} />
      <Targets t={plan.targets} workouts={plan.workoutsPerWeek} />
      {tab === 'workouts' ? <Workouts plan={plan} /> : <Diet plan={plan} />}
    </>
  );
}
