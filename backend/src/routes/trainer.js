const router = require('express').Router();
const crypto = require('crypto');
const { z } = require('zod');
const { query } = require('../db');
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

const shapeSummary = (r) => ({
  id: r.id, name: r.name, goal: r.goal, level: r.level, days: r.days, diet: r.diet,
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

router.get('/clients/:id', ah(async (req, res) => {
  const { id } = parse(idSchema, req.params);
  const { rows } = await query('SELECT * FROM trainer_clients WHERE id=$1 AND trainer_id=$2', [id, req.userId]);
  if (!rows[0]) throw new HttpError(404, 'Client not found');
  res.json(shapeFull(rows[0]));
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
    `SELECT c.name, c.plan, c.created_at, u.full_name trainer
       FROM trainer_clients c JOIN users u ON u.id=c.trainer_id WHERE c.share_token=$1`, [token]
  );
  if (!rows[0]) throw new HttpError(404, 'Plan not found');
  const r = rows[0];
  res.json({ clientFirstName: r.name.split(' ')[0], trainerName: r.trainer, createdAt: r.created_at, plan: r.plan });
}));

module.exports = { router, shared, FREE_CLIENTS };
