const router = require('express').Router();
const { query } = require('../db');
const { ah, localDate } = require('../lib/http');

// Points: +50 per finished workout, +30 per diet day (3+ meals logged), +100 per 7-day active streak.
const POINTS = { workout: 50, dietDay: 30, streak: 100 };

const iso = (d) => d.toISOString().slice(0, 10);
function weekBounds(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const mon = new Date(d); mon.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const sun = new Date(mon); sun.setUTCDate(mon.getUTCDate() + 6);
  return [iso(mon), iso(sun)];
}
function monthBounds(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return [iso(first), iso(last)];
}

// Sample members keep the board meaningful while the community is small.
// Their scores grow with the days passed in the period, and the app labels them as samples.
const SAMPLE = [
  { name: 'Karthik S.', steps: 14060, workouts: 0.75, diet: 0.8 },
  { name: 'Priya M.', steps: 13010, workouts: 0.6, diet: 0.9 },
  { name: 'Dinesh R.', steps: 12400, workouts: 0.85, diet: 0.85 },
  { name: 'Arun K.', steps: 11330, workouts: 0.7, diet: 0.7 },
  { name: 'Ravi S.', steps: 10320, workouts: 0.45, diet: 0.8 },
  { name: 'Meena L.', steps: 9270, workouts: 0.5, diet: 0.75 },
  { name: 'Sathish V.', steps: 8450, workouts: 0.3, diet: 0.55 },
  { name: 'Divya P.', steps: 7490, workouts: 0.4, diet: 0.6 },
  { name: 'Gokul R.', steps: 6840, workouts: 0.35, diet: 0.5 },
];

function longestStreakBlocks(activeDates, from, to) {
  const set = new Set(activeDates);
  let run = 0, blocks = 0;
  for (let d = new Date(from + 'T12:00:00Z'); iso(d) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    if (set.has(iso(d))) { run++; if (run % 7 === 0) blocks++; } else run = 0;
  }
  return blocks;
}

router.get('/', ah(async (req, res) => {
  const type = req.query.type === 'points' ? 'points' : 'steps';
  const today = localDate(req.query.date);
  const [from, to] = type === 'steps' ? weekBounds(today) : monthBounds(today);
  const daysPassed = Math.max(1, Math.round((new Date(today + 'T12:00:00Z') - new Date(from + 'T12:00:00Z')) / 864e5) + 1);

  let real;
  if (type === 'steps') {
    const { rows } = await query(
      `SELECT u.id, u.full_name, COALESCE(sum(s.steps),0)::int score, COALESCE(max(s.steps),0)::int best
         FROM users u JOIN daily_steps s ON s.user_id=u.id AND s.step_date BETWEEN $1 AND $2
        GROUP BY u.id HAVING sum(s.steps) > 0
        UNION
       SELECT u.id, u.full_name, 0, 0 FROM users u WHERE u.id=$3 AND NOT EXISTS
             (SELECT 1 FROM daily_steps s WHERE s.user_id=u.id AND s.step_date BETWEEN $1 AND $2 AND s.steps>0)`,
      [from, to, req.userId]
    );
    real = rows.map((r) => ({ id: Number(r.id), name: r.full_name, score: r.score, detail: `Best day ${r.best.toLocaleString('en-IN')}` }));
  } else {
    const [w, m] = await Promise.all([
      query(`SELECT user_id, started_at::date::text d FROM workouts WHERE finished_at IS NOT NULL AND started_at::date BETWEEN $1 AND $2`, [from, to]),
      query(`SELECT user_id, log_date::text d FROM meal_logs WHERE log_date BETWEEN $1 AND $2 GROUP BY user_id, log_date HAVING count(DISTINCT meal) >= 3`, [from, to]),
    ]);
    const by = new Map();
    const get = (id) => { if (!by.has(id)) by.set(id, { workouts: 0, diet: 0, active: new Set() }); return by.get(id); };
    w.rows.forEach((r) => { const x = get(Number(r.user_id)); x.workouts++; x.active.add(r.d); });
    m.rows.forEach((r) => { const x = get(Number(r.user_id)); x.diet++; x.active.add(r.d); });
    get(Number(req.userId));
    const ids = [...by.keys()];
    const { rows: users } = await query('SELECT id, full_name FROM users WHERE id = ANY($1::bigint[])', [ids]);
    const names = new Map(users.map((u) => [Number(u.id), u.full_name]));
    real = ids.filter((id) => names.has(id)).map((id) => {
      const x = by.get(id);
      const streaks = longestStreakBlocks([...x.active], from, to);
      return { id, name: names.get(id), score: x.workouts * POINTS.workout + x.diet * POINTS.dietDay + streaks * POINTS.streak,
        detail: `${x.workouts} workout${x.workouts === 1 ? '' : 's'} · ${x.diet} diet day${x.diet === 1 ? '' : 's'}` };
    });
  }

  const sample = SAMPLE.map((p, i) => {
    if (type === 'steps') {
      const score = Math.round(p.steps * daysPassed);
      return { id: -(i + 1), name: p.name, score, detail: `Avg ${p.steps.toLocaleString('en-IN')} a day`, sample: true };
    }
    const workouts = Math.round(daysPassed * p.workouts * 0.6);
    const diet = Math.round(daysPassed * p.diet);
    return { id: -(i + 1), name: p.name, score: workouts * POINTS.workout + diet * POINTS.dietDay, detail: `${workouts} workouts · ${diet} diet days`, sample: true };
  });

  const all = [...real, ...sample].sort((a, b) => b.score - a.score || a.id - b.id)
    .map((r, i) => ({ ...r, rank: i + 1, you: r.id === Number(req.userId) }));
  const me = all.find((r) => r.you);
  const above = me && me.rank > 1 ? all[me.rank - 2] : null;
  res.json({
    type, from, to, points: POINTS, total: all.length,
    rows: all,
    you: me ? { rank: me.rank, score: me.score, gap: above ? above.score - me.score + 1 : 0, nextName: above?.name || null } : null,
  });
}));

module.exports = router;
