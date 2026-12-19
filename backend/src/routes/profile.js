const { forgetPasswordChange } = require('../middleware/auth');
const router = require('express').Router();
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse } = require('../lib/http');
const { buildPlan } = require('../lib/plan');
const { getProfile, getActivePlan } = require('../lib/queries');
const { isAdmin } = require('./admin');

router.get('/', ah(async (req, res) => {
  const [profile, plan, admin] = await Promise.all([getProfile(req.userId), getActivePlan(req.userId), isAdmin(req.userId)]);
  res.json({ profile: profile && { ...profile, isAdmin: admin }, plan });
}));

// Everything stored about the user, as one JSON file (the "copy of your data" in the Privacy Policy).
const EXPORT_TABLES = [
  ['plans', 'SELECT * FROM plans WHERE user_id=$1 ORDER BY id'],
  ['workouts', 'SELECT * FROM workouts WHERE user_id=$1 ORDER BY started_at'],
  ['workoutSets', 'SELECT s.* FROM workout_sets s JOIN workouts w ON w.id=s.workout_id WHERE w.user_id=$1 ORDER BY s.id'],
  ['meals', 'SELECT * FROM meal_logs WHERE user_id=$1 ORDER BY log_date, id'],
  ['water', 'SELECT * FROM water_logs WHERE user_id=$1 ORDER BY log_date, id'],
  ['steps', 'SELECT * FROM daily_steps WHERE user_id=$1 ORDER BY step_date'],
  ['weight', 'SELECT * FROM weight_logs WHERE user_id=$1 ORDER BY log_date'],
  ['sleep', 'SELECT * FROM sleep_logs WHERE user_id=$1 ORDER BY wake_date'],
  ['coachMessages', 'SELECT role, content, created_at FROM coach_messages WHERE user_id=$1 ORDER BY created_at'],
  ['groceryList', 'SELECT * FROM grocery_items WHERE user_id=$1 ORDER BY id'],
  ['challenges', 'SELECT c.title, c.metric, c.target, m.* FROM challenge_members m JOIN challenges c ON c.id=m.challenge_id WHERE m.user_id=$1'],
  ['trainerClients', 'SELECT * FROM trainer_clients WHERE trainer_id=$1 ORDER BY created_at'],
  ['trainerClientWeeks', 'SELECT w.* FROM trainer_client_weeks w JOIN trainer_clients c ON c.id=w.client_id WHERE c.trainer_id=$1 ORDER BY w.client_id, w.week'],
  ['feedback', 'SELECT rating, message, screen, created_at FROM feedback WHERE user_id=$1 ORDER BY created_at'],
  ['subscription', 'SELECT plan, active_until FROM subscriptions WHERE user_id=$1'],
  ['payments', 'SELECT order_id, payment_id, plan, amount_paise, status, created_at, paid_at FROM payments WHERE user_id=$1 ORDER BY created_at'],
];

router.get('/export', ah(async (req, res) => {
  const { rows: acct } = await query('SELECT id, email, full_name, created_at FROM users WHERE id=$1', [req.userId]);
  const out = { exportedAt: new Date().toISOString(), account: acct[0], profile: await getProfile(req.userId) };
  for (const [key, sql] of EXPORT_TABLES) {
    out[key] = (await query(sql, [req.userId])).rows;
  }
  res.set('Content-Disposition', 'attachment; filename="fitgpt-my-data.json"');
  res.json(out);
}));

const year = new Date().getFullYear();
const onboardingSchema = z.object({
  sex: z.enum(['male', 'female', 'other']),
  birthYear: z.number().int().min(year - 90).max(year - 13),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(30).max(250),
  goal: z.enum(['build_muscle', 'lose_fat', 'get_fit', 'endurance']),
  targetWeightKg: z.number().min(30).max(250).optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'very']),
  experience: z.enum(['beginner', 'intermediate', 'advanced']),
  dietType: z.enum(['non_veg', 'eggetarian', 'veg', 'vegan']).default('non_veg'),
  cuisines: z.array(z.string().max(30)).max(10).default([]),
  allergies: z.array(z.string().max(30)).max(10).default([]),
  mealsPerDay: z.number().int().min(2).max(6).default(4),
  trainingDays: z.array(z.number().int().min(0).max(6)).min(2).max(6),
  sessionMinutes: z.number().int().min(20).max(120).default(60),
});

// Saves onboarding answers and (re)generates the plan.
router.put('/profile', ah(async (req, res) => {
  const b = parse(onboardingSchema, req.body);
  const plan = buildPlan({
    sex: b.sex, birth_year: b.birthYear, height_cm: b.heightCm, weight_kg: b.weightKg,
    goal: b.goal, target_weight_kg: b.targetWeightKg, activity_level: b.activityLevel,
    experience: b.experience, training_days: b.trainingDays,
  });
  await tx(async (c) => {
    await c.query(
      `UPDATE profiles SET sex=$2, birth_year=$3, height_cm=$4, weight_kg=$5, goal=$6, target_weight_kg=$7,
         activity_level=$8, experience=$9, diet_type=$10, cuisines=$11, allergies=$12, meals_per_day=$13,
         training_days=$14, session_minutes=$15, onboarded=true, updated_at=now()
       WHERE user_id=$1`,
      [req.userId, b.sex, b.birthYear, b.heightCm, b.weightKg, b.goal, b.targetWeightKg ?? null,
        b.activityLevel, b.experience, b.dietType, b.cuisines, b.allergies, b.mealsPerDay, b.trainingDays, b.sessionMinutes]
    );
    await c.query('UPDATE plans SET active=false WHERE user_id=$1 AND active', [req.userId]);
    await c.query(
      `INSERT INTO plans (user_id, calories, protein_g, carbs_g, fat_g, water_ml, step_goal, weekly_rate_kg, weeks, split)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [req.userId, plan.calories, plan.protein_g, plan.carbs_g, plan.fat_g, plan.water_ml, plan.step_goal,
        plan.weekly_rate_kg, plan.weeks, JSON.stringify(plan.split)]
    );
    await c.query(
      `INSERT INTO weight_logs (user_id, log_date, weight_kg) VALUES ($1, CURRENT_DATE, $2)
       ON CONFLICT (user_id, log_date) DO UPDATE SET weight_kg=EXCLUDED.weight_kg`,
      [req.userId, b.weightKg]
    );
  });
  const [profile, active] = await Promise.all([getProfile(req.userId), getActivePlan(req.userId)]);
  res.json({ profile, plan: active });
}));

router.patch('/step-goal', ah(async (req, res) => {
  const { stepGoal } = parse(z.object({ stepGoal: z.number().int().min(1000).max(50000) }), req.body);
  await query('UPDATE plans SET step_goal=$2 WHERE user_id=$1 AND active', [req.userId, stepGoal]);
  res.json({ stepGoal });
}));

router.delete('/', ah(async (req, res) => {
  await query('DELETE FROM users WHERE id=$1', [req.userId]);
  forgetPasswordChange(req.userId);
  res.status(204).end();
}));

module.exports = router;
