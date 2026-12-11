const router = require('express').Router();
const { query } = require('../db');
const { ah, HttpError } = require('../lib/http');

router.get('/', ah(async (req, res) => {
  const q = (req.query.q || '').toString().trim().toLowerCase();
  const muscle = (req.query.muscle || '').toString().trim().toLowerCase();
  const { rows } = await query(
    `SELECT id, slug, name, muscles, equipment, category FROM exercises
      WHERE ($1='' OR lower(name) LIKE '%'||$1||'%')
        AND ($2='' OR $2 = ANY(muscles))
      ORDER BY name LIMIT 100`,
    [q, muscle]
  );
  res.json(rows);
}));

router.get('/:id', ah(async (req, res) => {
  const { rows } = await query('SELECT * FROM exercises WHERE id=$1', [Number(req.params.id)]);
  if (!rows[0]) throw new HttpError(404, 'Exercise not found');
  const best = await query(
    `SELECT s.weight_kg, s.reps FROM workout_sets s JOIN workouts w ON w.id=s.workout_id
      WHERE w.user_id=$1 AND s.exercise_id=$2 ORDER BY s.weight_kg DESC, s.reps DESC LIMIT 1`,
    [req.userId, rows[0].id]
  );
  const b = best.rows[0];
  res.json({
    ...rows[0],
    best: b ? { weightKg: Number(b.weight_kg), reps: b.reps, est1rm: Math.round(Number(b.weight_kg) * (1 + b.reps / 30)) } : null,
  });
}));

module.exports = router;
