const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, localDate, dateSchema, num } = require('../lib/http');

router.get('/', ah(async (req, res) => {
  const [weights, profile, workouts, lifts] = await Promise.all([
    query('SELECT log_date::text date, weight_kg FROM weight_logs WHERE user_id=$1 ORDER BY log_date', [req.userId]),
    query('SELECT weight_kg, target_weight_kg, goal FROM profiles WHERE user_id=$1', [req.userId]),
    query(
      `SELECT count(*)::int n, COALESCE(avg(extract(epoch FROM finished_at-started_at)/60),0)::int avg_min
         FROM workouts WHERE user_id=$1 AND finished_at IS NOT NULL`,
      [req.userId]
    ),
    query(
      `SELECT e.name, max(s.weight_kg)::float best FROM workout_sets s
         JOIN workouts w ON w.id=s.workout_id JOIN exercises e ON e.id=s.exercise_id
        WHERE w.user_id=$1 AND e.category='compound'
        GROUP BY e.name ORDER BY best DESC LIMIT 5`,
      [req.userId]
    ),
  ]);
  const series = weights.rows.map((r) => ({ date: r.date, weightKg: num(r.weight_kg) }));
  const start = series[0]?.weightKg ?? null;
  const current = series.at(-1)?.weightKg ?? num(profile.rows[0]?.weight_kg);
  const target = num(profile.rows[0]?.target_weight_kg);
  const pct = start != null && target != null && target !== start
    ? Math.max(0, Math.min(1, (current - start) / (target - start))) : null;
  res.json({
    weight: { series, start, current, target, progress: pct },
    workouts: { count: workouts.rows[0].n, avgMinutes: workouts.rows[0].avg_min },
    bestLifts: lifts.rows,
  });
}));

router.post('/weight', ah(async (req, res) => {
  const b = parse(z.object({ weightKg: z.number().min(30).max(250), date: dateSchema.optional() }), req.body);
  const date = localDate(b.date);
  await query(
    `INSERT INTO weight_logs (user_id, log_date, weight_kg) VALUES ($1,$2,$3)
     ON CONFLICT (user_id, log_date) DO UPDATE SET weight_kg=EXCLUDED.weight_kg`,
    [req.userId, date, b.weightKg]
  );
  await query('UPDATE profiles SET weight_kg=$2, updated_at=now() WHERE user_id=$1', [req.userId, b.weightKg]);
  res.status(201).json({ date, weightKg: b.weightKg });
}));

module.exports = router;
