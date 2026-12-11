const router = require('express').Router();
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse, HttpError } = require('../lib/http');
const { getProfile, getActivePlan } = require('../lib/queries');
const ai = require('../lib/ai');

const ORDER = ['Protein', 'Vegetables', 'Fruit', 'Dairy', 'Grains', 'Nuts & seeds', 'Pantry', 'Other'];
const rank = (c) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
const shape = (r) => ({ id: r.id, name: r.name, qty: r.qty, category: r.category, checked: r.checked });

async function list(userId) {
  const { rows } = await query('SELECT * FROM grocery_items WHERE user_id=$1 ORDER BY checked, created_at, id', [userId]);
  const groups = {};
  for (const r of rows) (groups[r.category] ||= []).push(shape(r));
  return {
    total: rows.length,
    done: rows.filter((r) => r.checked).length,
    groups: Object.keys(groups).sort((a, b) => rank(a) - rank(b)).map((c) => ({ category: c, items: groups[c] })),
  };
}

router.get('/', ah(async (req, res) => res.json(await list(req.userId))));

// Replace the list with a fresh week generated from the user's plan.
router.post('/generate', ah(async (req, res) => {
  const [profile, plan] = await Promise.all([getProfile(req.userId), getActivePlan(req.userId)]);
  if (!profile || !plan) throw new HttpError(400, 'Finish setup first so we know your diet and targets');
  const r = await ai.grocery({ diet: profile.dietType || 'non_veg', cuisines: profile.cuisines || [], allergies: profile.allergies || [], calories: plan.calories, proteinG: plan.proteinG });
  const cat = (c) => (ORDER.includes(c) ? c : 'Other');
  await tx(async (cl) => {
    await cl.query('DELETE FROM grocery_items WHERE user_id=$1', [req.userId]);
    for (const it of r.items) {
      await cl.query('INSERT INTO grocery_items (user_id, name, qty, category) VALUES ($1,$2,$3,$4)', [req.userId, it.name, it.qty, cat(it.category)]);
    }
  });
  res.json({ ...(await list(req.userId)), offline: !!r.offline });
}));

router.post('/', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(1).max(60), qty: z.string().trim().max(40).default(''), category: z.enum(ORDER).default('Other') }), req.body);
  const { rows } = await query('INSERT INTO grocery_items (user_id, name, qty, category) VALUES ($1,$2,$3,$4) RETURNING *', [req.userId, b.name, b.qty, b.category]);
  res.status(201).json(shape(rows[0]));
}));

router.patch('/:id', ah(async (req, res) => {
  const b = parse(z.object({ checked: z.boolean() }), req.body);
  const { rows } = await query('UPDATE grocery_items SET checked=$3 WHERE id=$1 AND user_id=$2 RETURNING *', [Number(req.params.id), req.userId, b.checked]);
  if (!rows[0]) throw new HttpError(404, 'Item not found');
  res.json(shape(rows[0]));
}));

router.delete('/checked', ah(async (req, res) => {
  await query('DELETE FROM grocery_items WHERE user_id=$1 AND checked', [req.userId]);
  res.status(204).end();
}));

router.delete('/:id', ah(async (req, res) => {
  await query('DELETE FROM grocery_items WHERE id=$1 AND user_id=$2', [Number(req.params.id), req.userId]);
  res.status(204).end();
}));

module.exports = router;
