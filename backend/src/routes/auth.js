const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query, tx } = require('../db');
const { ah, parse, HttpError } = require('../lib/http');
const { sign } = require('../middleware/auth');

const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(100).regex(/\d/, 'Password needs a number'),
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

module.exports = router;
