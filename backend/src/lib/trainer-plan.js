// Drafts a trainer's weekly plan for a client: daily targets, a 7-day workout
// schedule and a 7-day South Indian meal plan. Pure functions, no database,
// so the numbers are easy to test and always add up.
const { bmr } = require('./plan');

const round = (n, step = 1) => Math.round(n / step) * step;

const ACTIVITY_BY_DAYS = { 2: 1.375, 3: 1.375, 4: 1.55, 5: 1.55, 6: 1.725 };

function targets(c) {
  const rest = bmr({ sex: c.sex, weight_kg: Number(c.weight_kg), height_cm: Number(c.height_cm), age: c.age });
  const maintain = rest * (ACTIVITY_BY_DAYS[c.days] || 1.55);
  const shift = { lose_fat: -500, build_muscle: 250, strength: 150, get_fit: 0 }[c.goal] || 0;
  const floor = c.sex === 'female' ? 1200 : 1500;
  const kcal = Math.max(floor, round(maintain + shift, 50));
  const perKg = { lose_fat: 1.4, build_muscle: 1.8, strength: 1.6, get_fit: 1.4 }[c.goal] || 1.4;
  const protein = round(Number(c.weight_kg) * perKg, 5);
  const fat = round((kcal * 0.27) / 9, 5);
  const carbs = Math.max(0, round((kcal - protein * 4 - fat * 9) / 4, 5));
  const steps = { lose_fat: 8000, build_muscle: 7000, strength: 7000, get_fit: 8000 }[c.goal] || 8000;
  return { kcal, protein, carbs, fat, steps };
}

// Exercise library by movement, with gym and home versions and safer swaps.
const MOVES = {
  squat: { gym: 'Goblet squat', home: 'Bodyweight squat', knee: 'Box squat to a high bench', reps: '3 × 10' },
  hinge: { gym: 'Romanian deadlift', home: 'Single-leg hip hinge', back: 'Glute bridge', reps: '3 × 10' },
  lunge: { gym: 'Dumbbell step-up', home: 'Reverse lunge', knee: 'Low step-up (20 cm)', reps: '3 × 8 each side' },
  push: { gym: 'Dumbbell bench press', home: 'Push-up', shoulder: 'Floor press', reps: '3 × 10' },
  press: { gym: 'Seated dumbbell press', home: 'Pike push-up', shoulder: 'Landmine press', reps: '3 × 10' },
  pull: { gym: 'Lat pulldown', home: 'Towel row on a door', reps: '3 × 12' },
  row: { gym: 'Seated cable row', home: 'Backpack row', back: 'Chest-supported row', reps: '3 × 12' },
  calf: { gym: 'Standing calf raise', home: 'Single-leg calf raise', reps: '3 × 15' },
  core: { gym: 'Plank', home: 'Plank', back: 'Dead bug', reps: '3 × 40 s' },
  carry: { gym: 'Farmer carry', home: 'Suitcase carry with a bag', back: 'Side plank', reps: '3 × 30 m' },
  arms: { gym: 'Cable curl + triceps pushdown', home: 'Band curl + bench dip', shoulder: 'Band curl + band pushdown', reps: '2 × 12 each' },
};

const SESSIONS = {
  fullA: { name: 'Full body A', moves: ['squat', 'push', 'row', 'hinge', 'core', 'calf'] },
  fullB: { name: 'Full body B', moves: ['lunge', 'press', 'pull', 'hinge', 'carry', 'core'] },
  upper: { name: 'Upper body', moves: ['push', 'row', 'press', 'pull', 'arms', 'core'] },
  lower: { name: 'Lower body', moves: ['squat', 'hinge', 'lunge', 'calf', 'core'] },
};

// Which day of the week (Mon=0) gets which session, by training days per week.
const WEEK = {
  2: { 0: 'fullA', 3: 'fullB' },
  3: { 0: 'fullA', 2: 'upper', 4: 'fullB' },
  4: { 0: 'fullA', 2: 'upper', 4: 'lower', 5: 'fullB' },
  5: { 0: 'fullA', 1: 'upper', 2: 'lower', 4: 'fullB', 5: 'upper' },
  6: { 0: 'upper', 1: 'lower', 2: 'fullA', 3: 'upper', 4: 'lower', 5: 'fullB' },
};
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// 4-week blocks: 1 base, 2 more reps, 3 an extra set, 4 lighter recovery week. Then a new block with heavier weights.
const PHASES = [
  { label: 'Base week', tip: 'Learn each movement and pick weights that leave 2–3 reps in reserve.' },
  { label: 'More reps', tip: 'Same weights as last week, 2 more reps per set.' },
  { label: 'Extra set', tip: 'Same weights, one extra set on every exercise.' },
  { label: 'Recovery week', tip: 'Lighter week: fewer sets so the body recovers. Keep the same weights.' },
];
const phaseOf = (week) => (Math.max(1, week) - 1) % 4;
const blockOf = (week) => Math.floor((Math.max(1, week) - 1) / 4) + 1;

// Applies the week's phase to a prescription like "3 × 10", "3 × 8 each side", "3 × 40 s" or "3 × 30 m".
function progress(reps, week) {
  const m = /^(\d+) × (\d+)( s| m)?(.*)$/.exec(reps);
  if (!m) return reps;
  let sets = Number(m[1]); let n = Number(m[2]); const unit = m[3] || ''; const rest = m[4];
  const phase = phaseOf(week);
  if (phase === 1) n += unit === ' s' ? 10 : unit === ' m' ? 10 : 2;
  if (phase === 2) sets += 1;
  if (phase === 3) sets = Math.max(2, sets - 1);
  return `${sets} × ${n}${unit}${rest}`;
}

function exercise(key, c, week = 1) {
  const m = MOVES[key];
  const injury = (c.injuries || []).find((i) => m[i]);
  return { name: injury ? m[injury] : m[c.location], sets: progress(m.reps, week), swapped: Boolean(injury) };
}

function workouts(c, week = 1) {
  const plan = WEEK[c.days] || WEEK[4];
  const notes = [];
  if (week > 1) notes.push(`Week ${week} · ${PHASES[phaseOf(week)].label}: ${PHASES[phaseOf(week)].tip}`);
  if (blockOf(week) > 1 && phaseOf(week) === 0) notes.push(`New block ${blockOf(week)}: start every exercise slightly heavier than in block ${blockOf(week) - 1} (about 2.5–5%).`);
  if ((c.injuries || []).includes('knee')) notes.push('Knee-friendly: box squats and low step-ups replace deep squats and lunges.');
  if ((c.injuries || []).includes('back')) notes.push('Back-friendly: glute bridges and supported rows replace heavy hinges.');
  if ((c.injuries || []).includes('shoulder')) notes.push('Shoulder-friendly: floor and landmine presses replace overhead pressing.');
  const days = DAY.map((d, i) => {
    const key = plan[i];
    if (key) {
      const s = SESSIONS[key];
      let list = s.moves.map((k) => exercise(k, c, week));
      if (c.session_min <= 30) list = list.slice(0, 4);
      return { day: d, type: 'workout', name: key === 'lower' && (c.injuries || []).includes('knee') ? 'Lower body · knee-safe' : s.name, minutes: c.session_min, exercises: list };
    }
    const prevWorkout = plan[i - 1];
    if (prevWorkout && i < 6 && c.goal === 'lose_fat') return { day: d, type: 'active', name: 'Brisk walk', minutes: 30, exercises: [] };
    return { day: d, type: 'rest', name: 'Rest day', minutes: i === 6 ? 0 : 15, exercises: [], note: i === 6 ? 'Sleep and recover' : '15 min mobility' };
  });
  return { days, notes };
}

// Meals are written for a 1,650 kcal day; portions scale to the client's target.
const MEALS = {
  egg: [
    [['Breakfast', '7:30 am', 'Vegetable oats + 2 boiled eggs', 380, 22], ['Breakfast', '7:30 am', '3 idli, sambar + 2 egg whites', 380, 20]],
    [['Mid-morning', '10:30 am', 'Curd with roasted chana', 220, 14], ['Mid-morning', '10:30 am', 'Buttermilk + a handful of peanuts', 220, 11]],
    [['Lunch', '1:30 pm', '2 phulka, dal, paneer bhurji, salad', 520, 30], ['Lunch', '1:30 pm', 'Rice, sambar, egg curry, poriyal', 520, 26]],
    [['Pre-workout', '6:45 pm', '1 banana', 80, 1], ['Pre-workout', '6:45 pm', '2 dates + black coffee', 80, 1]],
    [['Dinner', '9:00 pm', '2 millet dosa, sambar, sprouts', 450, 28], ['Dinner', '9:00 pm', 'Chapati, egg bhurji, cucumber raita', 450, 30]],
  ],
  veg: [
    [['Breakfast', '7:30 am', 'Vegetable oats + paneer cubes', 380, 22], ['Breakfast', '7:30 am', '3 idli, sambar + peanut chutney', 380, 15]],
    [['Mid-morning', '10:30 am', 'Curd with roasted chana', 220, 14], ['Mid-morning', '10:30 am', 'Sundal (chickpea salad)', 220, 12]],
    [['Lunch', '1:30 pm', '2 phulka, dal, paneer bhurji, salad', 520, 30], ['Lunch', '1:30 pm', 'Rice, rajma, beans poriyal, curd', 520, 22]],
    [['Pre-workout', '6:45 pm', '1 banana', 80, 1], ['Pre-workout', '6:45 pm', '2 dates + black coffee', 80, 1]],
    [['Dinner', '9:00 pm', '2 millet dosa, sambar, sprouts', 450, 22], ['Dinner', '9:00 pm', 'Pesarattu + tofu stir-fry', 450, 26]],
  ],
  non_veg: [
    [['Breakfast', '7:30 am', '2 dosa + 3-egg omelette', 380, 24], ['Breakfast', '7:30 am', 'Vegetable oats + 2 boiled eggs', 380, 22]],
    [['Mid-morning', '10:30 am', 'Curd with roasted chana', 220, 14], ['Mid-morning', '10:30 am', 'Buttermilk + boiled egg', 220, 12]],
    [['Lunch', '1:30 pm', 'Rice, chicken curry, poriyal, salad', 520, 36], ['Lunch', '1:30 pm', '2 chapati, fish curry, salad', 520, 34]],
    [['Pre-workout', '6:45 pm', '1 banana', 80, 1], ['Pre-workout', '6:45 pm', '2 dates + black coffee', 80, 1]],
    [['Dinner', '9:00 pm', 'Grilled chicken, 2 chapati, salad', 450, 36], ['Dinner', '9:00 pm', '2 millet dosa, sambar, egg bhurji', 450, 28]],
  ],
  vegan: [
    [['Breakfast', '7:30 am', 'Vegetable oats with peanuts', 380, 14], ['Breakfast', '7:30 am', '3 idli, sambar + peanut chutney', 380, 13]],
    [['Mid-morning', '10:30 am', 'Roasted chana + an orange', 220, 11], ['Mid-morning', '10:30 am', 'Sundal (chickpea salad)', 220, 12]],
    [['Lunch', '1:30 pm', 'Rice, rajma, beans poriyal', 520, 20], ['Lunch', '1:30 pm', '2 phulka, dal, soya chunk curry', 520, 30]],
    [['Pre-workout', '6:45 pm', '1 banana', 80, 1], ['Pre-workout', '6:45 pm', '2 dates + black coffee', 80, 1]],
    [['Dinner', '9:00 pm', 'Pesarattu + tofu stir-fry', 450, 26], ['Dinner', '9:00 pm', '2 millet dosa, sambar, sprouts', 450, 18]],
  ],
};

function diet(c, t, week = 1) {
  const sets = MEALS[c.diet] || MEALS.veg;
  const factor = t.kcal / 1650;
  return DAY.map((d, i) => {
    const meals = sets.map((opts) => {
      // Rotate the menu each week so clients don't eat the same day twice in a row.
      const [meal, time, food, kcal, protein] = opts[(i + week - 1) % opts.length];
      return { meal, time, food, kcal: round(kcal * factor, 5), protein: round(protein * factor) };
    });
    // Put any rounding difference on dinner so each day hits the calorie target exactly.
    const sum = meals.reduce((a, m) => a + m.kcal, 0);
    meals[meals.length - 1].kcal += t.kcal - sum;
    return { day: d, kcal: t.kcal, protein: meals.reduce((a, m) => a + m.protein, 0), meals };
  });
}

function buildClientPlan(c, { week = 1 } = {}) {
  const t = targets(c);
  const w = workouts(c, week);
  return {
    version: 2,
    weekNumber: week,
    phase: PHASES[phaseOf(week)].label,
    block: blockOf(week),
    targets: t,
    week: w.days,
    diet: diet(c, t, week),
    notes: w.notes,
    workoutsPerWeek: w.days.filter((d) => d.type === 'workout').length,
  };
}

module.exports = { buildClientPlan, targets, progress };
