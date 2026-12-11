const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, localDate, dateSchema, HttpError, num } = require('../lib/http');
const { getActivePlan, getProfile, nutritionTotals } = require('../lib/queries');
const ai = require('../lib/ai');

const MEALS = ['post_workout', 'breakfast', 'lunch', 'snack', 'dinner'];

router.get('/foods', ah(async (req, res) => {
  const q = (req.query.q || '').toString().trim().toLowerCase();
  const { rows } = await query(
    `SELECT * FROM foods WHERE $1='' OR lower(name) LIKE '%'||$1||'%'
      ORDER BY (lower(name) LIKE $1||'%') DESC, name LIMIT 40`,
    [q]
  );
  res.json(rows.map((f) => ({
    id: f.id, name: f.name, serving: f.serving, kcal: num(f.kcal), proteinG: num(f.protein_g),
    carbsG: num(f.carbs_g), fatG: num(f.fat_g), veg: f.veg,
  })));
}));

// Day view: targets, totals, meals grouped by slot, water.
router.get('/day', ah(async (req, res) => {
  const date = localDate(req.query.date);
  const [plan, totals, logs] = await Promise.all([
    getActivePlan(req.userId),
    nutritionTotals(req.userId, date),
    query('SELECT * FROM meal_logs WHERE user_id=$1 AND log_date=$2 ORDER BY created_at', [req.userId, date]),
  ]);
  const meals = MEALS.map((m) => {
    const items = logs.rows.filter((l) => l.meal === m).map((l) => ({
      id: l.id, name: l.name, servings: num(l.servings), kcal: Math.round(l.kcal),
      proteinG: num(l.protein_g), carbsG: num(l.carbs_g), fatG: num(l.fat_g),
    }));
    return { meal: m, items, kcal: items.reduce((a, i) => a + i.kcal, 0) };
  });
  res.json({
    date,
    targets: plan && { kcal: plan.calories, proteinG: plan.proteinG, carbsG: plan.carbsG, fatG: plan.fatG, waterMl: plan.waterMl },
    totals,
    meals,
  });
}));

const logSchema = z.object({
  date: dateSchema.optional(),
  meal: z.enum(MEALS),
  foodId: z.number().int().positive().optional(),
  servings: z.number().min(0.25).max(10).default(1),
  // custom entry when foodId is missing
  name: z.string().trim().min(1).max(80).optional(),
  kcal: z.number().min(0).max(5000).optional(),
  proteinG: z.number().min(0).max(500).optional(),
  carbsG: z.number().min(0).max(1000).optional(),
  fatG: z.number().min(0).max(500).optional(),
});

router.post('/logs', ah(async (req, res) => {
  const b = parse(logSchema, req.body);
  let item;
  if (b.foodId) {
    const { rows } = await query('SELECT * FROM foods WHERE id=$1', [b.foodId]);
    if (!rows[0]) throw new HttpError(404, 'Food not found');
    const f = rows[0];
    item = { name: f.name, kcal: f.kcal * b.servings, p: f.protein_g * b.servings, c: f.carbs_g * b.servings, f: f.fat_g * b.servings };
  } else {
    if (!b.name || b.kcal == null) throw new HttpError(400, 'Custom food needs a name and calories');
    item = { name: b.name, kcal: b.kcal * b.servings, p: (b.proteinG || 0) * b.servings, c: (b.carbsG || 0) * b.servings, f: (b.fatG || 0) * b.servings };
  }
  const { rows } = await query(
    `INSERT INTO meal_logs (user_id, log_date, meal, food_id, name, servings, kcal, protein_g, carbs_g, fat_g)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [req.userId, localDate(b.date), b.meal, b.foodId || null, item.name, b.servings, item.kcal, item.p, item.c, item.f]
  );
  res.status(201).json({ id: rows[0].id });
}));

router.delete('/logs/:id', ah(async (req, res) => {
  await query('DELETE FROM meal_logs WHERE id=$1 AND user_id=$2', [Number(req.params.id), req.userId]);
  res.status(204).end();
}));

router.post('/water', ah(async (req, res) => {
  const b = parse(z.object({ ml: z.number().int().min(50).max(2000), date: dateSchema.optional() }), req.body);
  const date = localDate(b.date);
  await query('INSERT INTO water_logs (user_id, log_date, ml) VALUES ($1,$2,$3)', [req.userId, date, b.ml]);
  const t = await nutritionTotals(req.userId, date);
  res.status(201).json({ waterMl: t.waterMl });
}));

router.get('/history', ah(async (req, res) => {
  const days = Math.min(Number(req.query.days) || 14, 90);
  const { rows } = await query(
    `SELECT log_date::text d, round(sum(kcal))::int kcal, round(sum(protein_g))::int p
       FROM meal_logs WHERE user_id=$1 AND log_date >= CURRENT_DATE - $2::int
      GROUP BY log_date ORDER BY log_date`,
    [req.userId, days]
  );
  res.json(rows.map((r) => ({ date: r.d, kcal: r.kcal, proteinG: r.p })));
}));

// Photo -> list of foods with estimated macros (not saved until the user confirms).
router.post('/scan', ah(async (req, res) => {
  const b = parse(z.object({
    imageBase64: z.string().min(100).max(8_000_000),
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  }), req.body);
  res.json(await ai.scanMeal(b));
}));

// Log several items at once (e.g. confirmed scan results).
router.post('/logs/batch', ah(async (req, res) => {
  const b = parse(z.object({
    date: dateSchema.optional(),
    meal: z.enum(MEALS),
    items: z.array(z.object({
      name: z.string().trim().min(1).max(80),
      kcal: z.number().min(0).max(3000),
      proteinG: z.number().min(0).max(300),
      carbsG: z.number().min(0).max(500),
      fatG: z.number().min(0).max(300),
    })).min(1).max(12),
  }), req.body);
  const date = localDate(b.date);
  for (const it of b.items) {
    await query(
      `INSERT INTO meal_logs (user_id, log_date, meal, name, servings, kcal, protein_g, carbs_g, fat_g)
       VALUES ($1,$2,$3,$4,1,$5,$6,$7,$8)`,
      [req.userId, date, b.meal, it.name, it.kcal, it.proteinG, it.carbsG, it.fatG]
    );
  }
  res.status(201).json({ logged: b.items.length });
}));

// AI recipes sized to what the user has left today.
router.post('/recipes', ah(async (req, res) => {
  const b = parse(z.object({
    ingredients: z.array(z.string().trim().min(1).max(40)).min(1).max(15),
    maxMinutes: z.number().int().min(5).max(120).default(30),
    date: dateSchema.optional(),
  }), req.body);
  const date = localDate(b.date);
  const [profile, plan, totals] = await Promise.all([getProfile(req.userId), getActivePlan(req.userId), nutritionTotals(req.userId, date)]);
  const kcalLeft = plan ? Math.max(300, plan.calories - totals.kcal) : 600;
  res.json(await ai.recipes({
    ingredients: b.ingredients,
    maxMinutes: b.maxMinutes,
    kcalBudget: Math.min(900, kcalLeft),
    proteinGap: plan ? Math.max(0, plan.proteinG - totals.proteinG) : 30,
    diet: profile?.dietType || 'non_veg',
    cuisines: profile?.cuisines || [],
    allergies: profile?.allergies || [],
  }));
}));

module.exports = router;
