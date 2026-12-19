const test = require('node:test');
const assert = require('node:assert');
const { startServer, uniqueEmail } = require('./helpers');

const ownerEmail = uniqueEmail('owner');
let srv;
test.before(async () => { srv = await startServer({ ADMIN_EMAILS: `someone@else.com, ${ownerEmail.toUpperCase()}` }); });
test.after(() => srv.stop());

const signup = async (email) => (await srv.call('POST', '/auth/signup', { fullName: 'Owner Test', email, password: 'owner1234' })).body.token;

test('error reports are stored, with or without sign-in, and size-limited', async () => {
  assert.equal((await srv.call('POST', '/errors', { message: 'Boom on web', stack: 'x'.repeat(10000), screen: '/nutrition', platform: 'web', appVersion: '1.0.0' })).status, 204);
  assert.equal((await srv.call('POST', '/errors', { message: '' })).status, 400);
  const t = await signup(uniqueEmail('err'));
  assert.equal((await srv.call('POST', '/errors', { message: 'Signed-in crash', screen: '/train' }, t)).status, 204);
});

test('owner dashboard: only ADMIN_EMAILS can see it', async () => {
  const userT = await signup(uniqueEmail('normal'));
  assert.equal((await srv.call('GET', '/admin/metrics', null, userT)).status, 403);
  assert.equal((await srv.call('GET', '/me', null, userT)).body.profile.isAdmin, false);
  const ownerT = await signup(ownerEmail);
  assert.equal((await srv.call('GET', '/me', null, ownerT)).body.profile.isAdmin, true);
  const m = await srv.call('GET', '/admin/metrics', null, ownerT);
  assert.equal(m.status, 200, JSON.stringify(m.body));
  assert.ok(m.body.users.total >= 2);
  assert.ok(m.body.users.active_today >= 1, 'signing in marks today as active');
  assert.equal(m.body.signupsByDay.length, 14);
  assert.ok('inr30d' in m.body.revenue);
  const e = await srv.call('GET', '/admin/errors', null, ownerT);
  assert.equal(e.status, 200);
  const boom = e.body.errors.find((x) => x.message === 'Boom on web');
  assert.ok(boom); assert.ok(boom.stack.length <= 1500);
});

test('download my data has everything and nothing secret', async () => {
  const email = uniqueEmail('export');
  const t = await signup(email);
  await srv.call('PUT', '/me/profile', { sex: 'female', birthYear: 1994, heightCm: 160, weightKg: 60, goal: 'get_fit', activityLevel: 'light', experience: 'beginner', trainingDays: [1, 3] }, t);
  const r = await srv.call('GET', '/me/export', null, t);
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300));
  assert.equal(r.body.account.email, email);
  assert.equal(r.body.profile.heightCm, 160);
  for (const k of ['plans', 'workouts', 'meals', 'weight', 'sleep', 'trainerClients', 'payments']) assert.ok(Array.isArray(r.body[k]), k);
  assert.equal(r.body.weight.length, 1);
  assert.ok(!JSON.stringify(r.body).includes('password'), 'no password hash in export');
});
