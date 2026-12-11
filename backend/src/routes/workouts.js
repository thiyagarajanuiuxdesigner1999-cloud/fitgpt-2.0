const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, HttpError, num } = require('../lib/http');
const ai = require('../lib/ai');

async function ownWorkout(userId, id) {
  const { rows } = await query('SELECT * FROM workouts WHERE id=$1 AND user_id=$2', [id, userId]);
  if (!rows[0]) throw new HttpError(404, 'Workout not found');
  return rows[0];
}

// History list with totals.
router.get('/', ah(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const { rows } = await query(
    `SELECT w.id, w.name, w.started_at, w.finished_at, w.effort, w.calories,
            count(s.id)::int sets, COALESCE(sum(s.reps),0)::int reps,
            COALESCE(sum(s.reps*s.weight_kg),0)::float volume
       FROM workouts w LEFT JOIN workout_sets s ON s.workout_id=w.id
      WHERE w.user_id=$1 GROUP BY w.id ORDER BY w.started_at DESC LIMIT $2`,
    [req.userId, limit]
  );
  res.json(rows.map((r) => ({ ...r, volume: Math.round(r.volume) })));
}));

// What the user lifted last time, for the "previous" column.
router.get('/previous', ah(async (req, res) => {
  const exerciseId = Number(req.query.exerciseId);
  const { rows } = await query(
    `SELECT s.set_number, s.weight_kg, s.reps FROM workout_sets s
      WHERE s.workout_id = (
        SELECT w.id FROM workouts w JOIN workout_sets s2 ON s2.workout_id=w.id
         WHERE w.user_id=$1 AND s2.exercise_id=$2 AND w.finished_at IS NOT NULL
         ORDER BY w.started_at DESC LIMIT 1)
        AND s.exercise_id=$2 ORDER BY s.set_number`,
    [req.userId, exerciseId]
  );
  res.json(rows.map((r) => ({ setNumber: r.set_number, weightKg: num(r.weight_kg), reps: r.reps })));
}));

router.post('/', ah(async (req, res) => {
  const { name } = parse(z.object({ name: z.string().trim().min(1).max(60) }), req.body);
  const { rows } = await query('INSERT INTO workouts (user_id, name) VALUES ($1,$2) RETURNING *', [req.userId, name]);
  res.status(201).json(rows[0]);
}));

// One photo of a lift -> coaching feedback. Must come before '/:id' routes.
router.post('/form-check', ah(async (req, res) => {
  const b = parse(z.object({
    exercise: z.string().trim().min(2).max(60),
    imageBase64: z.string().min(100).max(8_000_000),
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  }), req.body);
  res.json(await ai.formCheck(b));
}));

router.get('/:id', ah(async (req, res) => {
  const w = await ownWorkout(req.userId, Number(req.params.id));
  const { rows } = await query(
    `SELECT s.id, s.exercise_id, e.name, s.set_number, s.weight_kg, s.reps
       FROM workout_sets s JOIN exercises e ON e.id=s.exercise_id
      WHERE s.workout_id=$1 ORDER BY s.completed_at`,
    [w.id]
  );
  const sets = rows.map((r) => ({ id: r.id, exerciseId: r.exercise_id, name: r.name, setNumber: r.set_number, weightKg: num(r.weight_kg), reps: r.reps }));
  const volume = sets.reduce((a, s) => a + s.weightKg * s.reps, 0);
  res.json({ ...w, sets, totals: { sets: sets.length, reps: sets.reduce((a, s) => a + s.reps, 0), volume: Math.round(volume) } });
}));

const setSchema = z.object({
  exerciseId: z.number().int().positive(),
  setNumber: z.number().int().min(1).max(20),
  weightKg: z.number().min(0).max(500),
  reps: z.number().int().min(1).max(100),
});

router.post('/:id/sets', ah(async (req, res) => {
  const w = await ownWorkout(req.userId, Number(req.params.id));
  if (w.finished_at) throw new HttpError(409, 'Workout already finished');
  const b = parse(setSchema, req.body);
  const { rows } = await query(
    `INSERT INTO workout_sets (workout_id, exercise_id, set_number, weight_kg, reps)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [w.id, b.exerciseId, b.setNumber, b.weightKg, b.reps]
  );
  // Personal best check
  const pb = await query(
    `SELECT max(s.weight_kg)::float m FROM workout_sets s JOIN workouts x ON x.id=s.workout_id
      WHERE x.user_id=$1 AND s.exercise_id=$2 AND s.id<>$3 AND s.reps>=$4`,
    [req.userId, b.exerciseId, rows[0].id, b.reps]
  );
  const prev = pb.rows[0].m;
  res.status(201).json({ id: rows[0].id, personalBest: prev != null && b.weightKg > prev });
}));

router.delete('/:id/sets/:setId', ah(async (req, res) => {
  const w = await ownWorkout(req.userId, Number(req.params.id));
  await query('DELETE FROM workout_sets WHERE id=$1 AND workout_id=$2', [Number(req.params.setId), w.id]);
  res.status(204).end();
}));

router.post('/:id/finish', ah(async (req, res) => {
  const w = await ownWorkout(req.userId, Number(req.params.id));
  const { effort } = parse(z.object({ effort: z.enum(['easy', 'good', 'hard', 'max']).default('good') }), req.body);
  const prof = await query('SELECT weight_kg FROM profiles WHERE user_id=$1', [req.userId]);
  const weight = Number(prof.rows[0]?.weight_kg || 70);
  const minutes = Math.max(1, (Date.now() - new Date(w.started_at).getTime()) / 60000);
  const met = { easy: 3.5, good: 5, hard: 6, max: 7 }[effort];
  const calories = Math.round((met * 3.5 * weight / 200) * Math.min(minutes, 180));
  const { rows } = await query(
    'UPDATE workouts SET finished_at=now(), effort=$2, calories=$3 WHERE id=$1 RETURNING *',
    [w.id, effort, calories]
  );
  res.json(rows[0]);
}));

router.delete('/:id', ah(async (req, res) => {
  await query('DELETE FROM workouts WHERE id=$1 AND user_id=$2', [Number(req.params.id), req.userId]);
  res.status(204).end();
}));

module.exports = router;
