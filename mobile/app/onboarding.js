import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Button, Bar, Chip, Field, IconButton, Segmented, Card, ErrorText, Ring, Tile, s } from '../src/ui';
import { C, T } from '../src/theme';
import { useAuth } from '../src/auth';
import { loadReminders, applyReminders } from '../src/reminders';

const YEAR = new Date().getFullYear();
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function Option({ icon, color = C.accent, title, sub, on, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.card, s.row, { padding: 14, gap: 12 }, on && { borderColor: C.accent, backgroundColor: 'rgba(255,106,0,0.1)' }]}>
      {icon && <Tile icon={icon} color={color} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.titleS}>{title}</Text>
        {sub && <Text style={T.bodyS}>{sub}</Text>}
      </View>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 0 : 1, borderColor: C.borderStrong, backgroundColor: on ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on && <Feather name="check" size={14} color={C.onAccent} />}
      </View>
    </Pressable>
  );
}

function Stepper({ value, onChange, step = 1, min, max, unit }) {
  const set = (v) => onChange(Math.round(Math.min(max, Math.max(min, v)) * 10) / 10);
  return (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <IconButton icon="minus" size={44} onPress={() => set(value - step)} />
      <View style={[s.row, { alignItems: 'baseline', gap: 4 }]}>
        <Text style={T.numXL}>{value}</Text><Text style={T.body}>{unit}</Text>
      </View>
      <IconButton icon="plus" size={44} onPress={() => set(value + step)} />
    </View>
  );
}

export default function Onboarding() {
  const { saveProfile, signOut, finishOnboarding, profile, user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [plan, setPlan] = useState(null);
  // Prefill from the saved profile when the user redoes setup.
  const pf = profile?.onboarded ? profile : null;
  const [a, setA] = useState({
    sex: pf?.sex || 'male', age: pf?.birthYear ? YEAR - pf.birthYear : 27, heightCm: pf?.heightCm || 174,
    weightKg: pf?.weightKg || 80, goal: pf?.goal || 'build_muscle', targetWeightKg: pf?.targetWeightKg || 85,
    activityLevel: pf?.activityLevel || 'moderate', experience: pf?.experience || 'intermediate',
    dietType: pf?.dietType || 'non_veg', cuisines: pf?.cuisines || ['South Indian'], allergies: pf?.allergies || [],
    mealsPerDay: pf?.mealsPerDay || 4, trainingDays: pf?.trainingDays || [1, 2, 4, 5], sessionMinutes: pf?.sessionMinutes || 60,
  });
  const up = (k, v) => setA((x) => ({ ...x, [k]: v }));
  const toggle = (k, v) => setA((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      const { age, ...rest } = a;
      const p = await saveProfile({ ...rest, birthYear: YEAR - age, targetWeightKg: a.goal === 'build_muscle' || a.goal === 'lose_fat' ? a.targetWeightKg : undefined }, { finish: false });
      setPlan(p);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const bmi = (a.weightKg / ((a.heightCm / 100) ** 2)).toFixed(1);
  const next = () => (step < 6 ? setStep(step + 1) : submit());

  return (
    <Screen>
      <View style={[s.row, { gap: 12 }]}>
        <IconButton icon="chevron-left" onPress={() => (step > 1 ? setStep(step - 1) : user?.onboarded ? router.back() : signOut())} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={T.caption}>Step {step} of 6</Text>
          <Bar value={step / 6} />
        </View>
      </View>

      {step === 1 && (<>
        <Text style={T.display}>Tell us <Text style={{ color: C.accent }}>about you</Text></Text>
        <Text style={T.body}>This sets your calorie and recovery targets.</Text>
        <Text style={T.label}>Sex</Text>
        <Segmented items={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} value={a.sex} onChange={(v) => up('sex', v)} />
        <Text style={T.label}>Age</Text>
        <Card><Stepper value={a.age} onChange={(v) => up('age', v)} min={13} max={90} unit="years" /></Card>
      </>)}

      {step === 2 && (<>
        <Text style={T.display}>Your body <Text style={{ color: C.accent }}>today</Text></Text>
        <Text style={T.body}>Used only to personalise your plan.</Text>
        <Text style={T.label}>Height</Text>
        <Card><Stepper value={a.heightCm} onChange={(v) => up('heightCm', v)} min={120} max={230} unit="cm" /></Card>
        <Text style={T.label}>Weight</Text>
        <Card><Stepper value={a.weightKg} onChange={(v) => up('weightKg', v)} step={0.5} min={30} max={250} unit="kg" /></Card>
        <Card style={{ backgroundColor: 'rgba(56,189,248,0.1)', borderColor: 'transparent' }}>
          <Text style={T.bodyS}>BMI {bmi}. For muscular builds BMI can overstate body fat, so FitGPT also tracks trends over time.</Text>
        </Card>
      </>)}

      {step === 3 && (<>
        <Text style={T.display}>What's your <Text style={{ color: C.accent }}>main goal?</Text></Text>
        <Option icon="trending-up" title="Build lean muscle" sub="Gain size with minimal fat" on={a.goal === 'build_muscle'} onPress={() => { up('goal', 'build_muscle'); up('targetWeightKg', a.weightKg + 5); }} />
        <Option icon="zap" color={C.fat} title="Lose fat" sub="Slim down and keep muscle" on={a.goal === 'lose_fat'} onPress={() => { up('goal', 'lose_fat'); up('targetWeightKg', a.weightKg - 5); }} />
        <Option icon="heart" color={C.success} title="Get fitter & healthier" sub="Energy, mobility, habits" on={a.goal === 'get_fit'} onPress={() => up('goal', 'get_fit')} />
        <Option icon="wind" color={C.steps} title="Build endurance" sub="Run, ride or play further" on={a.goal === 'endurance'} onPress={() => up('goal', 'endurance')} />
        {(a.goal === 'build_muscle' || a.goal === 'lose_fat') && (
          <Card>
            <Text style={T.label}>Target weight</Text>
            <Stepper value={a.targetWeightKg} onChange={(v) => up('targetWeightKg', v)} step={0.5} min={30} max={250} unit="kg" />
          </Card>
        )}
      </>)}

      {step === 4 && (<>
        <Text style={T.display}>How active <Text style={{ color: C.accent }}>are you?</Text></Text>
        <Text style={T.body}>Outside of workouts, on a normal day.</Text>
        {[['sedentary', 'Mostly sitting', 'Under 5,000 steps'], ['light', 'Lightly active', '5,000 – 8,000 steps'], ['moderate', 'Moderately active', '8,000 – 12,000 steps'], ['very', 'Very active', '12,000+ steps or physical job']].map(([v, t, sub]) => (
          <Option key={v} title={t} sub={sub} on={a.activityLevel === v} onPress={() => up('activityLevel', v)} />
        ))}
        <Text style={T.label}>Training experience</Text>
        <Segmented items={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }]} value={a.experience} onChange={(v) => up('experience', v)} />
      </>)}

      {step === 5 && (<>
        <Text style={T.display}>How do <Text style={{ color: C.accent }}>you eat?</Text></Text>
        <Text style={T.label}>Diet type</Text>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {[['non_veg', 'Non-vegetarian'], ['eggetarian', 'Eggetarian'], ['veg', 'Vegetarian'], ['vegan', 'Vegan']].map(([v, l]) => <Chip key={v} label={l} on={a.dietType === v} onPress={() => up('dietType', v)} />)}
        </View>
        <Text style={T.label}>Favourite cuisines</Text>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {['South Indian', 'North Indian', 'Chettinad', 'Continental', 'Chinese'].map((c) => <Chip key={c} label={c} on={a.cuisines.includes(c)} onPress={() => toggle('cuisines', c)} />)}
        </View>
        <Text style={T.label}>Allergies or foods to avoid</Text>
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {['Peanuts', 'Lactose', 'Gluten', 'Seafood', 'Eggs'].map((c) => <Chip key={c} label={c} on={a.allergies.includes(c)} onPress={() => toggle('allergies', c)} />)}
        </View>
        <Text style={T.label}>Meals per day</Text>
        <Segmented items={[3, 4, 5, 6]} value={a.mealsPerDay} onChange={(v) => up('mealsPerDay', v)} />
      </>)}

      {step === 6 && !plan && (<>
        <Text style={T.display}>Your training <Text style={{ color: C.accent }}>week</Text></Text>
        <Text style={T.body}>Pick the days you can realistically train (2–6).</Text>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          {DAYS.map((d, i) => {
            const on = a.trainingDays.includes(i);
            return (
              <Pressable key={i} onPress={() => toggle('trainingDays', i)} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.accent : C.surface, borderWidth: on ? 0 : 1, borderColor: C.border }}>
                <Text style={[T.titleS, { color: on ? C.onAccent : C.text2 }]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={T.bodyS}>{a.trainingDays.length} days a week</Text>
        <Text style={T.label}>Session length</Text>
        <Segmented items={[{ value: 30, label: '30 min' }, { value: 45, label: '45 min' }, { value: 60, label: '60 min' }, { value: 90, label: '90 min' }]} value={a.sessionMinutes} onChange={(v) => up('sessionMinutes', v)} />
      </>)}

      {plan && (<>
        <Text style={T.display}>Your plan <Text style={{ color: C.accent }}>is ready.</Text></Text>
        <Card style={[s.row, { gap: 16 }]}>
          <Ring size={96} value={1} segments={[[plan.proteinG * 4 / plan.calories, C.protein], [plan.carbsG * 4 / plan.calories, C.carbs], [plan.fatG * 9 / plan.calories, C.fat]]}>
            <Text style={T.numM}>{plan.calories}</Text><Text style={T.caption}>kcal/day</Text>
          </Ring>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={T.bodyS}>Protein {plan.proteinG} g · Carbs {plan.carbsG} g · Fat {plan.fatG} g</Text>
            <Text style={T.bodyS}>{plan.stepGoal.toLocaleString()} steps · {(plan.waterMl / 1000).toFixed(1)} L water</Text>
            {plan.weeklyRateKg > 0 && <Text style={T.bodyS}>Safe pace {plan.weeklyRateKg} kg/week · ~{plan.weeks} weeks</Text>}
          </View>
        </Card>
        <Card>
          <Text style={T.titleS}>Your week</Text>
          {plan.split.map((d) => (
            <View key={d.day} style={s.row}>
              <Text style={[T.label, { color: C.accent, width: 40 }]}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.day]}</Text>
              <Text style={T.bodyS}>{d.name} · {d.focus}</Text>
            </View>
          ))}
        </Card>
      </>)}

      <ErrorText>{err}</ErrorText>
      {!plan && <Button title={step === 6 ? 'Build my plan' : 'Continue'} icon={step === 6 ? 'zap' : 'arrow-right'} onPress={next} loading={busy}
        disabled={step === 6 && (a.trainingDays.length < 2 || a.trainingDays.length > 6)} />}
      {plan && <Button title="Start my first week" icon="arrow-right" onPress={() => {
        finishOnboarding();
        // Default workout + water reminders; asks for notification permission once.
        loadReminders().then((r) => applyReminders(r, { trainingDays: a.trainingDays })).catch(() => {});
        router.replace('/(tabs)');
      }} />}
    </Screen>
  );
}
