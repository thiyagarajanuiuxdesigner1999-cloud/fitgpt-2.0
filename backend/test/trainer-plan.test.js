const test = require('node:test');
const assert = require('node:assert');
const { buildClientPlan } = require('../src/lib/trainer-plan');

const base = { sex: 'female', age: 27, height_cm: 162, weight_kg: 68, goal: 'lose_fat', level: 'beginner', days: 4, session_min: 45, location: 'gym', diet: 'egg', injuries: [] };

test('targets for a 68 kg beginner losing fat', () => {
  const p = buildClientPlan(base);
  assert.deepStrictEqual(p.targets, { kcal: 1650, protein: 95, carbs: 205, fat: 50, steps: 8000 });
});

test('workout days match the chosen days per week', () => {
  for (const days of [2, 3, 4, 5, 6]) assert.strictEqual(buildClientPlan({ ...base, days }).workoutsPerWeek, days);
});

test('every diet day adds up to the calorie target', () => {
  for (const diet of ['veg', 'egg', 'non_veg', 'vegan']) {
    const p = buildClientPlan({ ...base, diet, weight_kg: 82, sex: 'male', goal: 'build_muscle' });
    for (const d of p.diet) assert.strictEqual(d.meals.reduce((a, m) => a + m.kcal, 0), p.targets.kcal);
  }
});

test('knee pain swaps deep squats and lunges', () => {
  const p = buildClientPlan({ ...base, injuries: ['knee'] });
  const names = p.week.flatMap((d) => d.exercises.map((e) => e.name));
  assert.ok(!names.includes('Goblet squat'));
  assert.ok(names.includes('Box squat to a high bench'));
  assert.ok(p.notes.length === 1);
});

test('home clients get equipment-free exercises', () => {
  const p = buildClientPlan({ ...base, location: 'home' });
  assert.ok(p.week.flatMap((d) => d.exercises.map((e) => e.name)).includes('Push-up'));
});
