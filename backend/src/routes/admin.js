// Owner dashboard. Only accounts whose email is listed in ADMIN_EMAILS (comma-separated) can use it.
const router = require('express').Router();
const { query } = require('../db');
const { ah, HttpError } = require('../lib/http');

const adminEmails = () => (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

async function isAdmin(userId) {
  const list = adminEmails();
  if (!list.length || !userId) return false;
  const { rows } = await query('SELECT email FROM users WHERE id=$1', [userId]);
  return !!rows[0] && list.includes(rows[0].email.toLowerCase());
}

const requireAdmin = ah(async (req, _res, next) => {
  if (!(await isAdmin(req.userId))) throw new HttpError(403, 'Owner access only');
  next();
});

const one = async (sql, params) => (await query(sql, params)).rows[0];

router.get('/metrics', requireAdmin, ah(async (_req, res) => {
  const [users, trainers, pro, revenue, activity, daily] = await Promise.all([
    one(`SELECT count(*)::int total,
                count(*) FILTER (WHERE created_at > now() - interval '7 days')::int new_7d,
                count(*) FILTER (WHERE last_active_on = CURRENT_DATE)::int active_today,
                count(*) FILTER (WHERE last_active_on >= CURRENT_DATE - 6)::int active_7d,
                count(*) FILTER (WHERE last_active_on >= CURRENT_DATE - 29)::int active_30d
           FROM users`),
    one(`SELECT count(DISTINCT trainer_id)::int trainers, count(*)::int clients FROM trainer_clients`),
    one(`SELECT count(*)::int active FROM subscriptions WHERE active_until > now()`),
    one(`SELECT coalesce(sum(amount_paise) FILTER (WHERE paid_at > now() - interval '30 days'), 0)::bigint paise_30d,
                coalesce(sum(amount_paise), 0)::bigint paise_all, count(*)::int payments
           FROM payments WHERE status='paid'`),
    one(`SELECT (SELECT count(*) FROM workouts WHERE finished_at > now() - interval '7 days')::int workouts_7d,
                (SELECT count(*) FROM meal_logs WHERE log_date >= CURRENT_DATE - 6)::int meals_7d,
                (SELECT count(*) FROM coach_messages WHERE created_at > now() - interval '7 days' AND role='user')::int coach_7d,
                (SELECT count(*) FROM client_errors WHERE created_at > now() - interval '7 days')::int errors_7d`),
    query(`SELECT d::date AS day,
                  (SELECT count(*) FROM users u WHERE u.created_at::date = d::date)::int signups
             FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') d ORDER BY d`),
  ]);
  res.json({
    users, trainers, pro,
    revenue: { inr30d: Number(revenue.paise_30d) / 100, inrAll: Number(revenue.paise_all) / 100, payments: revenue.payments },
    activity,
    signupsByDay: daily.rows.map((r) => ({ day: r.day.toISOString().slice(0, 10), signups: r.signups })),
  });
}));

router.get('/errors', requireAdmin, ah(async (_req, res) => {
  const { rows } = await query(
    `SELECT message, screen, platform, app_version, count(*)::int n, max(created_at) last_seen, min(stack) stack
       FROM client_errors WHERE created_at > now() - interval '7 days'
      GROUP BY message, screen, platform, app_version ORDER BY last_seen DESC LIMIT 30`);
  res.json({ errors: rows.map((r) => ({ message: r.message, screen: r.screen, platform: r.platform, appVersion: r.app_version, count: r.n, lastSeen: r.last_seen, stack: r.stack.slice(0, 1500) })) });
}));

router.get('/feedback', requireAdmin, ah(async (_req, res) => {
  const { rows } = await query(
    `SELECT f.rating, f.message, f.screen, f.platform, f.created_at, u.full_name, u.email
       FROM feedback f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.created_at DESC LIMIT 50`);
  const avg = await one("SELECT round(avg(rating)::numeric, 1)::float avg, count(*)::int n FROM feedback WHERE created_at > now() - interval '30 days'");
  res.json({ averageRating30d: avg.avg, count30d: avg.n, items: rows.map((r) => ({ rating: r.rating, message: r.message, screen: r.screen, platform: r.platform, createdAt: r.created_at, name: r.full_name, email: r.email })) });
}));

module.exports = { router, isAdmin };
