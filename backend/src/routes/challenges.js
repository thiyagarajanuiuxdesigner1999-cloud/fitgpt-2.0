const router = require('express').Router();
const crypto = require('crypto');
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse, dateSchema, HttpError } = require('../lib/http');

const code = () => crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);

// Score per member: total steps or finished workouts between the challenge dates.
const LEADERBOARD = `
  SELECT u.id, u.full_name,
         CASE WHEN c.metric='steps'
              THEN COALESCE((SELECT sum(steps) FROM daily_steps d WHERE d.user_id=u.id AND d.step_date BETWEEN c.start_date AND c.end_date),0)
              ELSE (SELECT count(*) FROM workouts w WHERE w.user_id=u.id AND w.finished_at IS NOT NULL AND w.started_at::date BETWEEN c.start_date AND c.end_date)
         END::int AS score
    FROM challenges c JOIN challenge_members m ON m.challenge_id=c.id JOIN users u ON u.id=m.user_id
   WHERE c.id=$1 ORDER BY score DESC, m.joined_at`;

const shape = (c) => ({
  id: c.id, title: c.title, metric: c.metric, target: c.target, startDate: c.start_date, endDate: c.end_date,
  joinCode: c.join_code, isPublic: c.is_public, members: c.members, joined: c.joined,
});

router.get('/', ah(async (req, res) => {
  const { rows } = await query(
    `SELECT c.*, c.start_date::text start_date, c.end_date::text end_date,
            (SELECT count(*)::int FROM challenge_members x WHERE x.challenge_id=c.id) members,
            EXISTS (SELECT 1 FROM challenge_members x WHERE x.challenge_id=c.id AND x.user_id=$1) joined
       FROM challenges c
      WHERE c.end_date >= CURRENT_DATE - 7
        AND (c.is_public OR EXISTS (SELECT 1 FROM challenge_members x WHERE x.challenge_id=c.id AND x.user_id=$1))
      ORDER BY joined DESC, c.end_date`,
    [req.userId]
  );
  res.json(rows.map(shape));
}));

router.post('/', ah(async (req, res) => {
  const b = parse(z.object({
    title: z.string().trim().min(3).max(60),
    metric: z.enum(['steps', 'workouts']),
    target: z.number().int().min(1).max(10000000),
    startDate: dateSchema,
    endDate: dateSchema,
  }), req.body);
  if (b.endDate < b.startDate) throw new HttpError(400, 'End date must be after the start date');
  const c = await tx(async (cl) => {
    const { rows } = await cl.query(
      `INSERT INTO challenges (title, metric, target, start_date, end_date, join_code, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, join_code`,
      [b.title, b.metric, b.target, b.startDate, b.endDate, code(), req.userId]
    );
    await cl.query('INSERT INTO challenge_members (challenge_id, user_id) VALUES ($1,$2)', [rows[0].id, req.userId]);
    return rows[0];
  });
  res.status(201).json({ id: c.id, joinCode: c.join_code });
}));

async function join(userId, where, param) {
  const { rows } = await query(`SELECT id FROM challenges WHERE ${where} AND end_date >= CURRENT_DATE`, [param]);
  if (!rows[0]) throw new HttpError(404, 'Challenge not found or already ended');
  await query('INSERT INTO challenge_members (challenge_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [rows[0].id, userId]);
  return rows[0].id;
}

router.post('/join', ah(async (req, res) => {
  const { joinCode } = parse(z.object({ joinCode: z.string().trim().toUpperCase().min(4).max(20) }), req.body);
  res.json({ id: await join(req.userId, 'join_code=$1', joinCode) });
}));

router.post('/:id/join', ah(async (req, res) => {
  res.json({ id: await join(req.userId, 'id=$1 AND is_public', Number(req.params.id)) });
}));

router.delete('/:id/membership', ah(async (req, res) => {
  await query('DELETE FROM challenge_members WHERE challenge_id=$1 AND user_id=$2', [Number(req.params.id), req.userId]);
  res.status(204).end();
}));

router.get('/:id', ah(async (req, res) => {
  const id = Number(req.params.id);
  const { rows } = await query(
    `SELECT c.*, c.start_date::text start_date, c.end_date::text end_date,
            (SELECT count(*)::int FROM challenge_members x WHERE x.challenge_id=c.id) members,
            EXISTS (SELECT 1 FROM challenge_members x WHERE x.challenge_id=c.id AND x.user_id=$2) joined
       FROM challenges c WHERE c.id=$1`,
    [id, req.userId]
  );
  const c = rows[0];
  if (!c || (!c.is_public && !c.joined)) throw new HttpError(404, 'Challenge not found');
  const lb = await query(LEADERBOARD, [id]);
  const board = lb.rows.map((r, i) => ({
    rank: i + 1,
    name: r.id === req.userId ? 'You' : r.full_name.split(' ')[0] + ' ' + (r.full_name.split(' ')[1]?.[0] || '') + (r.full_name.split(' ')[1] ? '.' : ''),
    initials: r.full_name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase(),
    score: r.score,
    me: r.id === req.userId,
  }));
  res.json({ ...shape(c), leaderboard: board.slice(0, 50), me: board.find((b) => b.me) || null });
}));

module.exports = router;
