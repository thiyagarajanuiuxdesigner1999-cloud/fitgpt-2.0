const router = require('express').Router();
const crypto = require('crypto');
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse, HttpError } = require('../lib/http');
const { buildClientPlan } = require('../lib/trainer-plan');
const { subscriptionFor } = require('../lib/billing');

// Trainers coach up to 4 clients on the free plan.
const FREE_CLIENTS = 4;

const clientSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().max(20).regex(/^[+\d\s-]*$/).default(''),
  age: z.number().int().min(14).max(90),
  sex: z.enum(['male', 'female', 'other']),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(30).max(250),
  goal: z.enum(['lose_fat', 'build_muscle', 'strength', 'get_fit']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  days: z.number().int().min(2).max(6),
  sessionMin: z.number().int().min(20).max(120),
  location: z.enum(['gym', 'home']),
  diet: z.enum(['veg', 'egg', 'non_veg', 'vegan']),
  injuries: z.array(z.enum(['knee', 'back', 'shoulder'])).max(3).default([]),
  notes: z.string().trim().max(400).default(''),
});

// For edits, fields are optional and have no defaults, so leaving a field out keeps its current value.
const editSchema = z.object(Object.fromEntries(Object.entries(clientSchema.shape)
  .map(([k, v]) => [k, v instanceof z.ZodDefault ? v.removeDefault() : v]))).partial();

const shapeSummary = (r) => ({
  id: r.id, name: r.name, goal: r.goal, level: r.level, days: r.days, diet: r.diet, week: r.week || 1,
  kcal: r.plan.targets.kcal, protein: r.plan.targets.protein, createdAt: r.created_at,
});
const shapeFull = (r) => ({
  ...shapeSummary(r), phone: r.phone, age: r.age, sex: r.sex, heightCm: Number(r.height_cm), weightKg: Number(r.weight_kg),
  sessionMin: r.session_min, location: r.location, injuries: r.injuries, notes: r.notes, plan: r.plan, shareToken: r.share_token,
});

router.get('/clients', ah(async (req, res) => {
  const [{ rows }, sub] = await Promise.all([
    query('SELECT * FROM trainer_clients WHERE trainer_id=$1 ORDER BY created_at DESC', [req.userId]),
    subscriptionFor(req.userId),
  ]);
  res.json({ freeLimit: FREE_CLIENTS, used: rows.length, plan: sub.plan, activeUntil: sub.activeUntil, unlimited: sub.active, clients: rows.map(shapeSummary) });
}));

router.post('/clients', ah(async (req, res) => {
  const b = parse(clientSchema, req.body);
  const { rows: cnt } = await query('SELECT count(*)::int n FROM trainer_clients WHERE trainer_id=$1', [req.userId]);
  if (cnt[0].n >= FREE_CLIENTS && !(await subscriptionFor(req.userId)).active) {
    throw new HttpError(402, `The free plan includes ${FREE_CLIENTS} clients. Upgrade to Trainer Pro to coach more.`, { code: 'client_limit', freeLimit: FREE_CLIENTS });
  }
  const c = {
    sex: b.sex, age: b.age, height_cm: b.heightCm, weight_kg: b.weightKg, goal: b.goal, level: b.level,
    days: b.days, session_min: b.sessionMin, location: b.location, diet: b.diet, injuries: b.injuries,
  };
  const plan = buildClientPlan(c);
  const token = crypto.randomBytes(12).toString('base64url');
  const { rows } = await query(
    `INSERT INTO trainer_clients (trainer_id, name, phone, age, sex, height_cm, weight_kg, goal, level, days, session_min, location, diet, injuries, notes, plan, share_token)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
    [req.userId, b.name, b.phone, b.age, b.sex, b.heightCm, b.weightKg, b.goal, b.level, b.days, b.sessionMin, b.location, b.diet, b.injuries, b.notes, plan, token]
  );
  res.status(201).json(shapeFull(rows[0]));
}));

const idSchema = z.object({ id: z.coerce.number().int().positive() });

const getOwned = async (id, trainerId, db = { query }) => {
  const { rows } = await db.query('SELECT * FROM trainer_clients WHERE id=$1 AND trainer_id=$2', [id, trainerId]);
  if (!rows[0]) throw new HttpError(404, 'Client not found');
  return rows[0];
};
const planInput = (r) => ({
  sex: r.sex, age: r.age, height_cm: r.height_cm, weight_kg: r.weight_kg, goal: r.goal, level: r.level,
  days: r.days, session_min: r.session_min, location: r.location, diet: r.diet, injuries: r.injuries,
});
const withHistory = async (r) => {
  const { rows } = await query('SELECT week, weight_kg, created_at FROM trainer_client_weeks WHERE client_id=$1 ORDER BY week', [r.id]);
  return { ...shapeFull(r), history: rows.map((h) => ({ week: h.week, weightKg: Number(h.weight_kg), createdAt: h.created_at })) };
};

router.get('/clients/:id', ah(async (req, res) => {
  const { id } = parse(idSchema, req.params);
  res.json(await withHistory(await getOwned(id, req.userId)));
}));

// Edit a client's details. The current week's plan is redrafted with the new details (same week number).
router.patch('/clients/:id', ah(async (req, res) => {
  const { id } = parse(idSchema, req.params);
  const b = parse(editSchema, req.body);
  const cur = await getOwned(id, req.userId);
  const map = { name: 'name', phone: 'phone', age: 'age', sex: 'sex', heightCm: 'height_cm', weightKg: 'weight_kg', goal: 'goal', level: 'level', days: 'days', sessionMin: 'session_min', location: 'location', diet: 'diet', injuries: 'injuries', notes: 'notes' };
  const next = { ...cur };
  for (const [k, col] of Object.entries(map)) if (b[k] !== undefined) next[col] = b[k];
  const plan = buildClientPlan(planInput(next), { week: cur.week || 1 });
  const { rows } = await query(
    `UPDATE trainer_clients SET name=$3, phone=$4, age=$5, sex=$6, height_cm=$7, weight_kg=$8, goal=$9, level=$10, days=$11,
       session_min=$12, location=$13, diet=$14, injuries=$15, notes=$16, plan=$17, updated_at=now()
     WHERE id=$1 AND trainer_id=$2 RETURNING *`,
    [id, req.userId, next.name, next.phone, next.age, next.sex, next.height_cm, next.weight_kg, next.goal, next.level, next.days,
      next.session_min, next.location, next.diet, next.injuries, next.notes, plan]
  );
  res.json(await withHistory(rows[0]));
}));

// Start the next week: record this week's weight, then draft the next week with progression.
router.post('/clients/:id/next-week', ah(async (req, res) => {
  const { id } = parse(idSchema, req.params);
  const { weightKg } = parse(z.object({ weightKg: z.number().min(30).max(250) }), req.body);
  const row = await tx(async (c) => {
    const cur = await getOwned(id, req.userId, c);
    const week = cur.week || 1;
    await c.query(
      `INSERT INTO trainer_client_weeks (client_id, week, weight_kg, plan) VALUES ($1,$2,$3,$4)
       ON CONFLICT (client_id, week) DO NOTHING`,
      [id, week, cur.weight_kg, cur.plan]
    );
    const plan = buildClientPlan(planInput({ ...cur, weight_kg: weightKg }), { week: week + 1 });
    const { rows } = await c.query(
      'UPDATE trainer_clients SET week=$3, weight_kg=$4, plan=$5, updated_at=now() WHERE id=$1 AND trainer_id=$2 RETURNING *',
      [id, req.userId, week + 1, weightKg, plan]
    );
    return rows[0];
  });
  res.status(201).json(await withHistory(row));
}));

router.delete('/clients/:id', ah(async (req, res) => {
  const { id } = parse(idSchema, req.params);
  const { rowCount } = await query('DELETE FROM trainer_clients WHERE id=$1 AND trainer_id=$2', [id, req.userId]);
  if (!rowCount) throw new HttpError(404, 'Client not found');
  res.status(204).end();
}));

// Public: what a client sees when the trainer shares the plan link. No login needed,
// the long random token is the key. Only the first name and the plan are returned.
const shared = require('express').Router();
shared.get('/:token', ah(async (req, res) => {
  const token = String(req.params.token || '');
  if (!/^[A-Za-z0-9_-]{12,40}$/.test(token)) throw new HttpError(404, 'Plan not found');
  const { rows } = await query(
    `SELECT c.name, c.plan, c.week, c.updated_at created_at, u.full_name trainer
       FROM trainer_clients c JOIN users u ON u.id=c.trainer_id WHERE c.share_token=$1`, [token]
  );
  if (!rows[0]) throw new HttpError(404, 'Plan not found');
  const r = rows[0];
  res.json({ clientFirstName: r.name.split(' ')[0], trainerName: r.trainer, week: r.week || 1, createdAt: r.created_at, plan: r.plan });
}));

module.exports = { router, shared, FREE_CLIENTS };
