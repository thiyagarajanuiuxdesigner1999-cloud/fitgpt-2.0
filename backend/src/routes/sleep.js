const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, localDate, dateSchema, HttpError } = require('../lib/http');

const hours = (a, b) => (new Date(b) - new Date(a)) / 3600000;

router.put('/', ah(async (req, res) => {
  const b = parse(z.object({
    wakeDate: dateSchema.optional(),
    bedTime: z.string().datetime({ offset: true }),
    wakeTime: z.string().datetime({ offset: true }),
    quality: z.number().int().min(1).max(5).optional(),
  }), req.body);
  const h = hours(b.bedTime, b.wakeTime);
  if (h <= 0 || h > 16) throw new HttpError(400, 'Wake time must be after bedtime, and sleep under 16 hours');
  const wakeDate = localDate(b.wakeDate);
  await query(
    `INSERT INTO sleep_logs (user_id, wake_date, bed_time, wake_time, quality) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (user_id, wake_date) DO UPDATE SET bed_time=EXCLUDED.bed_time, wake_time=EXCLUDED.wake_time, quality=EXCLUDED.quality`,
    [req.userId, wakeDate, b.bedTime, b.wakeTime, b.quality ?? null]
  );
  res.json({ wakeDate, hours: Math.round(h * 10) / 10 });
}));

router.get('/', ah(async (req, res) => {
  const days = Math.min(Number(req.query.days) || 7, 90);
  const end = localDate(req.query.date);
  const { rows } = await query(
    `SELECT g.d::text date, s.bed_time, s.wake_time, s.quality
       FROM generate_series($2::date - ($3::int - 1), $2::date, '1 day') g(d)
       LEFT JOIN sleep_logs s ON s.user_id=$1 AND s.wake_date=g.d ORDER BY g.d`,
    [req.userId, end, days]
  );
  const list = rows.map((r) => ({
    date: r.date,
    hours: r.bed_time ? Math.round(hours(r.bed_time, r.wake_time) * 10) / 10 : null,
    bedTime: r.bed_time, wakeTime: r.wake_time, quality: r.quality,
  }));
  const logged = list.filter((l) => l.hours != null);
  const avg = logged.length ? logged.reduce((a, l) => a + l.hours, 0) / logged.length : null;
  // Consistency: spread of bedtimes (minutes past 6 PM) — lower is better
  const mins = logged.map((l) => { const d = new Date(l.bedTime); return ((d.getUTCHours() * 60 + d.getUTCMinutes()) - 18 * 60 + 1440) % 1440; });
  const spread = mins.length > 1 ? Math.max(...mins) - Math.min(...mins) : null;
  res.json({
    days: list,
    averageHours: avg != null ? Math.round(avg * 10) / 10 : null,
    nightsOver7: logged.filter((l) => l.hours >= 7).length,
    bedtimeSpreadMin: spread,
    targetHours: 7.5,
  });
}));

module.exports = router;
