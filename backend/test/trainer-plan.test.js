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

test('weekly progression: more reps, extra set, recovery, then a new block', () => {
  const { progress } = require('../src/lib/trainer-plan');
  assert.deepStrictEqual([1, 2, 3, 4, 5].map((w) => progress('3 × 10', w)), ['3 × 10', '3 × 12', '4 × 10', '2 × 10', '3 × 10']);
  assert.strictEqual(progress('3 × 8 each side', 2), '3 × 10 each side');
  assert.strictEqual(progress('3 × 40 s', 2), '3 × 50 s');
  assert.strictEqual(progress('2 × 12 each', 4), '2 × 12 each');
  const w5 = buildClientPlan(base, { week: 5 });
  assert.strictEqual(w5.block, 2);
  assert.ok(w5.notes.some((n) => n.startsWith('New block 2')));
  assert.strictEqual(buildClientPlan(base, { week: 2 }).phase, 'More reps');
});

test('menu rotates each week but still adds up', () => {
  const w1 = buildClientPlan(base, { week: 1 }); const w2 = buildClientPlan(base, { week: 2 });
  assert.notStrictEqual(w1.diet[0].meals[0].food, w2.diet[0].meals[0].food);
  for (const d of w2.diet) assert.strictEqual(d.meals.reduce((a, m) => a + m.kcal, 0), w2.targets.kcal);
});
