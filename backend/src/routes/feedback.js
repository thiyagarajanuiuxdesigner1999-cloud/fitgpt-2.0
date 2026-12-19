// Beta testers send feedback from inside the app; it shows on the Owner dashboard.
const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse } = require('../lib/http');

const schema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(3, 'Tell us a little more').max(2000),
  screen: z.string().max(120).default(''),
  platform: z.string().max(20).default(''),
});

router.post('/', ah(async (req, res) => {
  const f = parse(schema, req.body);
  await query('INSERT INTO feedback (user_id, rating, message, screen, platform) VALUES ($1,$2,$3,$4,$5)',
    [req.userId, f.rating ?? null, f.message, f.screen, f.platform]);
  res.status(201).json({ ok: true });
}));

module.exports = router;
