const test = require('node:test');
const assert = require('node:assert');
const { buildPlan, bmr, checkGoalSafety } = require('../src/lib/plan');
const { preflight, parseWeightGoal } = require('../src/lib/coach');

const arjun = {
  sex: 'male', age: 27, height_cm: 174, weight_kg: 80, goal: 'build_muscle', target_weight_kg: 85,
  activity_level: 'moderate', experience: 'intermediate', training_days: [1, 2, 4, 5],
};

test('BMR uses Mifflin-St Jeor', () => {
  assert.strictEqual(Math.round(bmr({ sex: 'male', weight_kg: 80, height_cm: 174, age: 27 })), 1758);
});

test('lean bulk plan has a modest surplus and sensible macros', () => {
  const p = buildPlan(arjun);
  assert.ok(p.calories >= 2850 && p.calories <= 3050, `calories ${p.calories}`);
  assert.strictEqual(p.protein_g, 150);
  const kcalFromMacros = p.protein_g * 4 + p.carbs_g * 4 + p.fat_g * 9;
  assert.ok(Math.abs(kcalFromMacros - p.calories) <= 30, `macros add up (${kcalFromMacros} vs ${p.calories})`);
  assert.strictEqual(p.weekly_rate_kg, 0.25);
  assert.strictEqual(p.weeks, 20);
  assert.deepStrictEqual(p.split.map((d) => d.name), ['Push', 'Pull', 'Legs', 'Upper']);
  assert.strictEqual(p.step_goal, 10000);
});

test('fat loss never goes below the safe floor', () => {
  const p = buildPlan({ ...arjun, sex: 'female', weight_kg: 45, height_cm: 150, age: 60, goal: 'lose_fat', activity_level: 'sedentary' });
  assert.ok(p.calories >= 1200);
});

test('7 kg in 30 days is flagged as unsafe', () => {
  const r = checkGoalSafety({ change_kg: -7, days: 30 });
  assert.strictEqual(r.safe, false);
  assert.strictEqual(r.perWeek, 1.6);
});

test('coach preflight parses goals and catches crises', () => {
  assert.deepStrictEqual(parseWeightGoal('I want to lose 7 kg in 30 days'), { change_kg: -7, days: 30 });
  assert.strictEqual(preflight('lose 7 kg in 30 days please').safety.safe, false);
  assert.strictEqual(preflight('gain 2 kg in 2 months').safety.safe, true);
  assert.strictEqual(preflight('I feel like I want to end my life').kind, 'crisis');
  assert.strictEqual(preflight('I have chest pain during squats').kind, 'medical');
  assert.strictEqual(preflight('what should I eat for dinner?'), null);
});

test('AI JSON extraction tolerates code fences', () => {
  const { extractJson } = require('../src/lib/json');
  assert.deepStrictEqual(extractJson('```json\n{"isFood":true,"items":[]}\n```'), { isFood: true, items: [] });
  assert.throws(() => extractJson('no json here'));
});

test('offline grocery list respects diet', () => {
  const { staticGrocery } = require('../src/lib/grocery-static');
  const names = (d) => staticGrocery({ diet: d, calories: 2900 }).map((i) => i.name).join('|');
  assert.match(names('non_veg'), /Chicken/);
  assert.doesNotMatch(names('veg'), /Chicken|Eggs/);
  assert.doesNotMatch(names('vegan'), /Milk|Curd|Paneer|Eggs/);
  assert.doesNotMatch(names('jain'), /Onion|garlic/i);
  assert.match(staticGrocery({ diet: 'veg', calories: 2900 }).find((i) => i.name === 'Paneer').qty, /0\.8 kg/);
});
