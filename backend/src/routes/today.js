const router = require('express').Router();
const { query } = require('../db');
const { ah, localDate } = require('../lib/http');
const { getProfile, getActivePlan, nutritionTotals } = require('../lib/queries');

// Everything the Home screen needs in one call.
router.get('/', ah(async (req, res) => {
  const date = localDate(req.query.date);
  const dow = new Date(date + 'T12:00:00Z').getUTCDay();
  const [profile, plan, eaten, steps, workout, streak] = await Promise.all([
    getProfile(req.userId),
    getActivePlan(req.userId),
    nutritionTotals(req.userId, date),
    query('SELECT steps FROM daily_steps WHERE user_id=$1 AND step_date=$2', [req.userId, date]),
    query(
      `SELECT w.id, w.name, w.started_at, w.finished_at, count(s.id)::int sets
         FROM workouts w LEFT JOIN workout_sets s ON s.workout_id=w.id
        WHERE w.user_id=$1 AND w.started_at::date=$2 GROUP BY w.id ORDER BY w.started_at DESC LIMIT 1`,
      [req.userId, date]
    ),
    query(
      // consecutive days (ending today or yesterday) with a workout or a meal log
      `WITH days AS (
         SELECT DISTINCT started_at::date d FROM workouts WHERE user_id=$1
         UNION SELECT DISTINCT log_date FROM meal_logs WHERE user_id=$1),
       g AS (SELECT d, d - (row_number() OVER (ORDER BY d))::int grp FROM days)
       SELECT count(*)::int n FROM g WHERE grp = (SELECT grp FROM g WHERE d=(SELECT max(d) FROM days))
         AND (SELECT max(d) FROM days) >= $2::date - 1`,
      [req.userId, date]
    ),
  ]);
  const scheduled = plan?.split.find((d) => d.day === dow) || null;
  res.json({
    date,
    greetingName: profile?.fullName?.split(' ')[0] || '',
    plan,
    scheduled,
    workout: workout.rows[0] || null,
    eaten,
    steps: steps.rows[0]?.steps || 0,
    streak: streak.rows[0]?.n || 0,
  });
}));

module.exports = router;
