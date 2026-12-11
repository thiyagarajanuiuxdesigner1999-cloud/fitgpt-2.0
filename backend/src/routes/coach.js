const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, localDate } = require('../lib/http');
const { getProfile, getActivePlan, nutritionTotals } = require('../lib/queries');
const { preflight, systemPrompt, callClaude, offlineReply } = require('../lib/coach');

router.get('/messages', ah(async (req, res) => {
  const { rows } = await query(
    'SELECT id, role, content, created_at FROM coach_messages WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',
    [req.userId]
  );
  res.json(rows.reverse());
}));

router.post('/messages', ah(async (req, res) => {
  const { text, date } = parse(z.object({ text: z.string().trim().min(1).max(2000), date: z.string().optional() }), req.body);
  await query('INSERT INTO coach_messages (user_id, role, content) VALUES ($1,$2,$3)', [req.userId, 'user', text]);

  const pre = preflight(text);
  let reply;
  if (pre && (pre.kind === 'crisis' || pre.kind === 'medical')) {
    reply = pre.reply;
  } else {
    const d = localDate(date);
    const [profile, plan, eaten, steps] = await Promise.all([
      getProfile(req.userId),
      getActivePlan(req.userId),
      nutritionTotals(req.userId, d),
      query('SELECT steps FROM daily_steps WHERE user_id=$1 AND step_date=$2', [req.userId, d]),
    ]);
    const ctx = { profile, plan, today: { eaten, steps: steps.rows[0]?.steps || 0 } };
    if (pre?.kind === 'goal' && !pre.safety.safe) {
      ctx.flag = `The user asked for an unsafe rate (${pre.safety.perWeek} kg/week). Flag it kindly, explain why, and offer two safer alternatives.`;
    }
    if (process.env.ANTHROPIC_API_KEY) {
      const hist = await query(
        'SELECT role, content FROM coach_messages WHERE user_id=$1 ORDER BY created_at DESC LIMIT 12',
        [req.userId]
      );
      const messages = hist.rows.reverse().map((m) => ({ role: m.role, content: m.content }));
      try {
        reply = await callClaude(systemPrompt(ctx), messages);
      } catch (e) {
        console.error(e.message);
        reply = offlineReply(text, ctx, pre);
      }
    } else {
      reply = offlineReply(text, ctx, pre);
    }
  }

  const { rows } = await query(
    'INSERT INTO coach_messages (user_id, role, content) VALUES ($1,$2,$3) RETURNING id, role, content, created_at',
    [req.userId, 'assistant', reply]
  );
  res.status(201).json({ message: rows[0], safety: pre?.safety || null });
}));

router.delete('/messages', ah(async (req, res) => {
  await query('DELETE FROM coach_messages WHERE user_id=$1', [req.userId]);
  res.status(204).end();
}));

module.exports = router;
