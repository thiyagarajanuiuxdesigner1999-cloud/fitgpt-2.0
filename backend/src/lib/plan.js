// Pure functions that turn an onboarding profile into daily targets and a
// training split. No database access here, so it is easy to unit test.

const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 };

// Safe weekly weight-change rates (kg/week).
const RATE = {
  build_muscle: { beginner: 0.35, intermediate: 0.25, advanced: 0.15 },
  lose_fat: 0.5,
  get_fit: 0,
  endurance: 0,
};

const round = (n, step = 1) => Math.round(n / step) * step;

function ageFrom(birthYear, now = new Date()) {
  return now.getFullYear() - birthYear;
}

// Mifflin-St Jeor resting metabolic rate.
function bmr({ sex, weight_kg, height_cm, age }) {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  if (sex === 'male') return base + 5;
  if (sex === 'female') return base - 161;
  return base - 78; // midpoint for 'other' / not stated
}

function tdee(profile) {
  return bmr(profile) * (ACTIVITY[profile.activity_level] || ACTIVITY.light);
}

function weeklyRate(profile) {
  const r = RATE[profile.goal];
  if (typeof r === 'object') return r[profile.experience] ?? r.intermediate;
  return r ?? 0;
}

function calorieTarget(profile) {
  const rate = weeklyRate(profile);
  // ~7,700 kcal per kg of body weight change
  const daily = (rate * 7700) / 7;
  const sign = profile.goal === 'lose_fat' ? -1 : 1;
  let kcal = tdee(profile) + sign * daily;
  // Never go below a safe floor
  const floor = profile.sex === 'female' ? 1200 : 1500;
  return Math.max(floor, round(kcal, 50));
}

function macros(kcal, profile) {
  const w = Number(profile.weight_kg);
  const proteinPerKg = profile.goal === 'build_muscle' || profile.goal === 'lose_fat' ? 1.9 : 1.6;
  const protein = round(w * proteinPerKg, 5);
  const fat = round((kcal * 0.25) / 9, 5);
  const carbs = Math.max(0, round((kcal - protein * 4 - fat * 9) / 4, 5));
  return { protein_g: protein, carbs_g: carbs, fat_g: fat };
}

function waterTarget(profile) {
  // 35 ml/kg + 500 ml on training days, rounded to 250 ml
  return round(Number(profile.weight_kg) * 35 + 500, 250);
}

function stepGoal(profile) {
  return { sedentary: 7000, light: 8000, moderate: 10000, very: 12000 }[profile.activity_level] || 8000;
}

function weeksToGoal(profile) {
  const rate = weeklyRate(profile);
  if (!rate || !profile.target_weight_kg) return 12;
  const diff = Math.abs(Number(profile.target_weight_kg) - Number(profile.weight_kg));
  return Math.min(52, Math.max(4, Math.ceil(diff / rate)));
}

const TEMPLATES = {
  2: [
    { name: 'Full body A', focus: 'Squat, push, pull', exercises: ['back-squat', 'bench-press', 'lat-pulldown', 'plank'] },
    { name: 'Full body B', focus: 'Hinge, press, row', exercises: ['romanian-deadlift', 'push-up', 'dumbbell-row', 'walking-lunge'] },
  ],
  3: [
    { name: 'Push', focus: 'Chest, shoulders, triceps', exercises: ['bench-press', 'incline-dumbbell-press', 'shoulder-press', 'triceps-pushdown'] },
    { name: 'Pull', focus: 'Back, biceps', exercises: ['lat-pulldown', 'dumbbell-row', 'romanian-deadlift', 'biceps-curl'] },
    { name: 'Legs', focus: 'Quads, hamstrings, glutes', exercises: ['back-squat', 'leg-press', 'lying-leg-curl', 'standing-calf-raise'] },
  ],
  4: [
    { name: 'Push', focus: 'Chest, shoulders, triceps', exercises: ['bench-press', 'incline-dumbbell-press', 'shoulder-press', 'lateral-raise', 'triceps-pushdown'] },
    { name: 'Pull', focus: 'Back, biceps', exercises: ['lat-pulldown', 'dumbbell-row', 'seated-cable-row', 'biceps-curl'] },
    { name: 'Legs', focus: 'Quads, hamstrings, glutes', exercises: ['back-squat', 'romanian-deadlift', 'leg-press', 'walking-lunge', 'lying-leg-curl', 'standing-calf-raise'] },
    { name: 'Upper', focus: 'Strength focus', exercises: ['bench-press', 'dumbbell-row', 'shoulder-press', 'lat-pulldown', 'plank'] },
  ],
};

function setsReps(goal, experience) {
  if (goal === 'endurance') return { sets: 3, reps: 15 };
  if (goal === 'build_muscle') return { sets: experience === 'beginner' ? 3 : 4, reps: 8 };
  return { sets: 3, reps: 10 };
}

function trainingSplit(profile) {
  const days = [...(profile.training_days || [1, 2, 4, 5])].sort((a, b) => a - b);
  const n = Math.min(4, Math.max(2, days.length));
  const tpl = TEMPLATES[n];
  const sr = setsReps(profile.goal, profile.experience);
  return days.map((day, i) => {
    const t = tpl[i % tpl.length];
    return { day, name: t.name, focus: t.focus, exercises: t.exercises.map((slug) => ({ slug, ...sr })) };
  });
}

function buildPlan(rawProfile, now = new Date()) {
  const profile = { ...rawProfile, age: rawProfile.age ?? ageFrom(rawProfile.birth_year, now) };
  const calories = calorieTarget(profile);
  return {
    calories,
    ...macros(calories, profile),
    water_ml: waterTarget(profile),
    step_goal: stepGoal(profile),
    weekly_rate_kg: weeklyRate(profile),
    weeks: weeksToGoal(profile),
    split: trainingSplit(profile),
  };
}

// Flags goals that are faster than safe guidelines.
function checkGoalSafety({ change_kg, days }) {
  const perWeek = Math.abs(change_kg) / (days / 7);
  const losing = change_kg < 0;
  const limit = losing ? 1.0 : 0.5;
  if (perWeek > limit) {
    return {
      safe: false,
      perWeek: Math.round(perWeek * 10) / 10,
      limit,
      message: losing
        ? `That is about ${perWeek.toFixed(1)} kg a week. Safe fat loss is 0.5–1 kg a week; faster mostly costs muscle and energy.`
        : `That is about ${perWeek.toFixed(1)} kg a week. Lean gain above ~0.5 kg a week is mostly fat.`,
    };
  }
  return { safe: true, perWeek: Math.round(perWeek * 10) / 10, limit };
}

module.exports = { bmr, tdee, calorieTarget, macros, buildPlan, trainingSplit, checkGoalSafety, weeklyRate, ageFrom };
