const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse, HttpError } = require('../lib/http');
const { sign, requireAuth, forgetPasswordChange } = require('../middleware/auth');
const { sendEmail } = require('../lib/mailer');

const passwordRule = z.string().min(8).max(100).regex(/\d/, 'Password needs a number');
const emailRule = z.string().trim().toLowerCase().email();

const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: emailRule,
  password: passwordRule,
});

router.post('/signup', ah(async (req, res) => {
  const { fullName, email, password } = parse(signupSchema, req.body);
  const exists = await query('SELECT 1 FROM users WHERE email=$1', [email]);
  if (exists.rowCount) throw new HttpError(409, 'An account with this email already exists');
  const hash = await bcrypt.hash(password, 12);
  const user = await tx(async (c) => {
    const { rows } = await c.query(
      'INSERT INTO users (email, password_hash, full_name) VALUES ($1,$2,$3) RETURNING id, email, full_name',
      [email, hash, fullName]
    );
    await c.query('INSERT INTO profiles (user_id) VALUES ($1)', [rows[0].id]);
    return rows[0];
  });
  res.status(201).json({ token: sign(user), user: { id: user.id, email: user.email, fullName: user.full_name, onboarded: false } });
}));

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

router.post('/login', ah(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const { rows } = await query(
    `SELECT u.id, u.email, u.full_name, u.password_hash, p.onboarded
       FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.email=$1`,
    [email]
  );
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new HttpError(401, 'Wrong email or password');
  res.json({ token: sign(u), user: { id: u.id, email: u.email, fullName: u.full_name, onboarded: !!u.onboarded } });
}));

// ---------- Forgot password ----------
// 1. POST /auth/forgot {email}: emails a 6-digit code valid for 15 minutes. The reply is the same whether
//    or not the email has an account, so nobody can use this to find out who is registered.
// 2. POST /auth/reset {email, code, password}: sets the new password and signs out every other session.

const RESET_MINUTES = 15;
const nowSeconds = () => Math.floor(Date.now() / 1000);
const MAX_ATTEMPTS = 5;
const hashCode = (userId, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${userId}:${code}`).digest('hex');

router.post('/forgot', ah(async (req, res) => {
  const { email } = parse(z.object({ email: emailRule }), req.body);
  const { rows } = await query('SELECT id, full_name FROM users WHERE email=$1', [email]);
  const generic = { ok: true, message: `If an account exists for ${email}, we've sent a 6-digit code. It expires in ${RESET_MINUTES} minutes.` };
  if (!rows[0]) return res.json(generic);
  const user = rows[0];
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await query(
    `INSERT INTO password_resets (user_id, code_hash, expires_at, attempts, created_at)
     VALUES ($1, $2, now() + ($3 || ' minutes')::interval, 0, now())
     ON CONFLICT (user_id) DO UPDATE SET code_hash=EXCLUDED.code_hash, expires_at=EXCLUDED.expires_at, attempts=0, created_at=now()`,
    [user.id, hashCode(user.id, code), String(RESET_MINUTES)]
  );
  const first = (user.full_name || '').split(' ')[0] || 'there';
  await sendEmail({
    to: email,
    subject: `${code} is your FitGPT reset code`,
    text: `Hi ${first},\n\nYour FitGPT password reset code is ${code}. It expires in ${RESET_MINUTES} minutes.\n\nIf you didn't ask to reset your password, you can ignore this email. Your password won't change.\n\nFitGPT`,
    html: `<p>Hi ${first.replace(/[<>&]/g, '')},</p><p>Your FitGPT password reset code is</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It expires in ${RESET_MINUTES} minutes.</p><p>If you didn't ask to reset your password, you can ignore this email. Your password won't change.</p><p>FitGPT</p>`,
  });
  res.json(generic);
}));

const resetSchema = z.object({
  email: emailRule,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  password: passwordRule,
});

router.post('/reset', ah(async (req, res) => {
  const { email, code, password } = parse(resetSchema, req.body);
  const bad = () => new HttpError(400, 'That code is wrong or has expired. Ask for a new one.');
  const { rows } = await query(
    `SELECT u.id, u.email, u.full_name, p.onboarded, r.code_hash, r.expires_at, r.attempts
       FROM users u JOIN password_resets r ON r.user_id=u.id LEFT JOIN profiles p ON p.user_id=u.id
      WHERE u.email=$1`,
    [email]
  );
  const r = rows[0];
  if (!r || new Date(r.expires_at) < new Date() || r.attempts >= MAX_ATTEMPTS) throw bad();
  const expected = Buffer.from(r.code_hash, 'hex');
  const given = Buffer.from(hashCode(r.id, code), 'hex');
  if (!crypto.timingSafeEqual(expected, given)) {
    await query('UPDATE password_resets SET attempts=attempts+1 WHERE user_id=$1', [r.id]);
    throw bad();
  }
  const hash = await bcrypt.hash(password, 12);
  await tx(async (c) => {
    // Use this server's clock in whole seconds, matching the iat of the token signed below.
    await c.query('UPDATE users SET password_hash=$2, password_changed_at=to_timestamp($3) WHERE id=$1', [r.id, hash, nowSeconds()]);
    await c.query('DELETE FROM password_resets WHERE user_id=$1', [r.id]);
  });
  forgetPasswordChange(r.id);
  res.json({ token: sign(r), user: { id: r.id, email: r.email, fullName: r.full_name, onboarded: !!r.onboarded } });
}));

// ---------- Change password (signed in) ----------
router.post('/change-password', requireAuth, ah(async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string().min(1), newPassword: passwordRule }), req.body);
  const { rows } = await query('SELECT id, password_hash FROM users WHERE id=$1', [req.userId]);
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw new HttpError(400, 'Your current password is wrong');
  }
  const hash = await bcrypt.hash(newPassword, 12);
  await query('UPDATE users SET password_hash=$2, password_changed_at=to_timestamp($3) WHERE id=$1', [req.userId, hash, nowSeconds()]);
  forgetPasswordChange(req.userId);
  res.json({ token: sign({ id: req.userId }) });
}));

module.exports = router;
