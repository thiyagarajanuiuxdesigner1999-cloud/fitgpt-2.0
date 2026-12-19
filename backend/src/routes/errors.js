// The app reports its own crashes here (no paid crash service needed). Signed-in users are linked,
// signed-out reports are kept without a user. Old reports are cleaned up after 30 days.
const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse } = require('../lib/http');

const cut = (n) => z.string().max(20000).transform((v) => v.slice(0, n));
const schema = z.object({
  message: cut(500).pipe(z.string().min(1)),
  stack: cut(4000).default(''),
  screen: cut(120).default(''),
  platform: cut(20).default(''),
  appVersion: cut(20).default(''),
});

let lastCleanup = 0;
router.post('/', ah(async (req, res) => {
  const e = parse(schema, req.body);
  await query(
    'INSERT INTO client_errors (user_id, message, stack, screen, platform, app_version) VALUES ($1,$2,$3,$4,$5,$6)',
    [req.userId || null, e.message, e.stack, e.screen, e.platform, e.appVersion]
  );
  if (Date.now() - lastCleanup > 6 * 3600 * 1000) {
    lastCleanup = Date.now();
    query("DELETE FROM client_errors WHERE created_at < now() - interval '30 days'").catch(() => {});
  }
  res.status(204).end();
}));

module.exports = router;
