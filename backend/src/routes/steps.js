const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, localDate, dateSchema } = require('../lib/http');

// Phone sends its running total for the day; we keep the highest value seen.
router.put('/', ah(async (req, res) => {
  const b = parse(z.object({
    date: dateSchema.optional(),
    steps: z.number().int().min(0).max(150000),
    source: z.enum(['phone', 'watch', 'manual']).default('phone'),
  }), req.body);
  const date = localDate(b.date);
  const { rows } = await query(
    `INSERT INTO daily_steps (user_id, step_date, steps, source) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id, step_date) DO UPDATE
       SET steps = CASE WHEN EXCLUDED.source='manual' THEN EXCLUDED.steps ELSE GREATEST(daily_steps.steps, EXCLUDED.steps) END,
           source = EXCLUDED.source, updated_at = now()
     RETURNING steps`,
    [req.userId, date, b.steps, b.source]
  );
  res.json({ date, steps: rows[0].steps });
}));

// Range summary for charts and streaks.
router.get('/', ah(async (req, res) => {
  const days = Math.min(Number(req.query.days) || 7, 90);
  const end = localDate(req.query.date);
  const [list, goal] = await Promise.all([
    query(
      `SELECT g.d::text date, COALESCE(s.steps,0) steps
         FROM generate_series($2::date - ($3::int - 1), $2::date, '1 day') g(d)
         LEFT JOIN daily_steps s ON s.user_id=$1 AND s.step_date=g.d
        ORDER BY g.d`,
      [req.userId, end, days]
    ),
    query('SELECT step_goal FROM plans WHERE user_id=$1 AND active', [req.userId]),
  ]);
  const stepGoal = goal.rows[0]?.step_goal || 10000;
  const rows = list.rows;
  const total = rows.reduce((a, r) => a + r.steps, 0);
  let streak = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].steps >= stepGoal) streak++;
    else if (i === rows.length - 1) continue; // today may still be in progress
    else break;
  }
  res.json({
    stepGoal,
    days: rows,
    total,
    average: Math.round(total / rows.length),
    goalDays: rows.filter((r) => r.steps >= stepGoal).length,
    streak,
    // ~0.75 m per step, ~0.04 kcal per step
    distanceKm: Math.round(total * 0.00075 * 10) / 10,
    kcal: Math.round(total * 0.04),
  });
}));

module.exports = router;
