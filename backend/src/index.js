require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { HttpError } = require('./lib/http');
const { requireAuth } = require('./middleware/auth');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env first.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGINS || '').split(',').filter(Boolean) }));
// Meal photos are sent as base64; allow larger bodies on that route only.
app.use(['/nutrition/scan', '/workouts/form-check'], express.json({ limit: '6mb' }));
app.use(express.json({ limit: '200kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
app.use('/auth', authLimiter, require('./routes/auth'));

// AI endpoints: 6 calls per minute per user. Must be registered before the routers below.
const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 6, keyGenerator: (req) => `u${req.userId}` });
app.use(['/nutrition/scan', '/nutrition/recipes', '/grocery/generate', '/workouts/form-check'], requireAuth, aiLimiter);

app.use('/me', requireAuth, require('./routes/profile'));
app.use('/today', requireAuth, require('./routes/today'));
app.use('/workouts', requireAuth, require('./routes/workouts'));
app.use('/exercises', requireAuth, require('./routes/exercises'));
app.use('/nutrition', requireAuth, require('./routes/nutrition'));
app.use('/steps', requireAuth, require('./routes/steps'));
app.use('/progress', requireAuth, require('./routes/progress'));
app.use('/sleep', requireAuth, require('./routes/sleep'));
app.use('/grocery', requireAuth, require('./routes/grocery'));
app.use('/challenges', requireAuth, require('./routes/challenges'));
const coachLimiter = rateLimit({ windowMs: 60 * 1000, limit: 12 });
app.use('/coach', requireAuth, coachLimiter, require('./routes/coach'));

app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : err.message, details: err.details });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`FitGPT API on :${port}`));
