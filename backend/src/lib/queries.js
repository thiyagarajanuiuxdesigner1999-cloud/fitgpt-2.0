const { query } = require('../db');
const { num } = require('./http');

async function getProfile(userId) {
  const { rows } = await query(
    `SELECT u.id, u.email, u.full_name, p.*
       FROM users u JOIN profiles p ON p.user_id=u.id WHERE u.id=$1`,
    [userId]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id, email: r.email, fullName: r.full_name, onboarded: r.onboarded,
    sex: r.sex, birthYear: r.birth_year, heightCm: num(r.height_cm), weightKg: num(r.weight_kg),
    goal: r.goal, targetWeightKg: num(r.target_weight_kg), activityLevel: r.activity_level,
    experience: r.experience, dietType: r.diet_type, cuisines: r.cuisines, allergies: r.allergies,
    mealsPerDay: r.meals_per_day, trainingDays: r.training_days, sessionMinutes: r.session_minutes,
  };
}

async function getActivePlan(userId) {
  const { rows } = await query('SELECT * FROM plans WHERE user_id=$1 AND active ORDER BY id DESC LIMIT 1', [userId]);
  const p = rows[0];
  if (!p) return null;
  const slugs = [...new Set(p.split.flatMap((d) => d.exercises.map((e) => e.slug)))];
  const ex = await query('SELECT id, slug, name, muscles FROM exercises WHERE slug = ANY($1)', [slugs]);
  const bySlug = Object.fromEntries(ex.rows.map((e) => [e.slug, e]));
  return {
    id: p.id, calories: p.calories, proteinG: p.protein_g, carbsG: p.carbs_g, fatG: p.fat_g,
    waterMl: p.water_ml, stepGoal: p.step_goal, weeklyRateKg: num(p.weekly_rate_kg), weeks: p.weeks,
    startDate: p.start_date,
    split: p.split.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({ ...e, id: bySlug[e.slug]?.id, name: bySlug[e.slug]?.name || e.slug, muscles: bySlug[e.slug]?.muscles || [] })),
    })),
  };
}

async function nutritionTotals(userId, date) {
  const { rows } = await query(
    `SELECT COALESCE(sum(kcal),0) kcal, COALESCE(sum(protein_g),0) p, COALESCE(sum(carbs_g),0) c, COALESCE(sum(fat_g),0) f
       FROM meal_logs WHERE user_id=$1 AND log_date=$2`,
    [userId, date]
  );
  const w = await query('SELECT COALESCE(sum(ml),0) ml FROM water_logs WHERE user_id=$1 AND log_date=$2', [userId, date]);
  const r = rows[0];
  return { kcal: Math.round(r.kcal), proteinG: Math.round(r.p), carbsG: Math.round(r.c), fatG: Math.round(r.f), waterMl: Number(w.rows[0].ml) };
}

module.exports = { getProfile, getActivePlan, nutritionTotals };
