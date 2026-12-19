require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { HttpError } = require('./lib/http');
const { requireAuth, optionalAuth } = require('./middleware/auth');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env first.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'script-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'connect-src': ["'self'"],
    },
  },
}));

// Public Privacy Policy and Terms (needed for the app stores). Before the web app so they aren't swallowed by it.
app.use(require('./routes/legal'));
const billing = require('./routes/billing');
app.use('/pay', billing.page);

// Web app: when the Expo web build exists (mobile/dist), serve it from this same origin.
// Browser page loads (Accept: text/html) get the single-page app; API calls (fetch, Accept: */*) fall through.
const webDist = process.env.WEB_DIST || path.resolve(__dirname, '../../mobile/dist');
if (fs.existsSync(path.join(webDist, 'index.html'))) {
  app.use(express.static(webDist, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (!(req.headers.accept || '').includes('text/html')) return next();
    res.sendFile(path.join(webDist, 'index.html'));
  });
  console.log(`Serving web app from ${webDist}`);
}
// CORS_ORIGINS: comma-separated web origins. Bare hosts (as Render's blueprint provides) get https:// added.
const corsOrigins = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
  .map((o) => (/^https?:\/\//.test(o) ? o : `https://${o}`));
app.use(cors({ origin: corsOrigins }));
// Razorpay webhook needs the raw body for its signature, so it goes before the JSON parser.
app.use('/billing/webhook', billing.webhook);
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
app.use('/leaderboard', requireAuth, require('./routes/leaderboard'));
app.use('/billing', billing.api);
app.use('/errors', rateLimit({ windowMs: 60 * 1000, limit: 20 }), optionalAuth, require('./routes/errors'));
app.use('/admin', requireAuth, require('./routes/admin').router);
app.use('/feedback', requireAuth, rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 }), require('./routes/feedback'));
const trainer = require('./routes/trainer');
app.use('/trainer', requireAuth, trainer.router);
// Public plan links that trainers share with clients (no login).
app.use('/shared-plan', rateLimit({ windowMs: 60 * 1000, limit: 30 }), trainer.shared);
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
