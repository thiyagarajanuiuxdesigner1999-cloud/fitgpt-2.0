const test = require('node:test');
const assert = require('node:assert');
const { startServer, uniqueEmail } = require('./helpers');

const ownerEmail = uniqueEmail('fbowner');
let srv;
test.before(async () => { srv = await startServer({ ADMIN_EMAILS: ownerEmail }); });
test.after(() => srv.stop());
const signup = async (email = uniqueEmail('tr')) => (await srv.call('POST', '/auth/signup', { fullName: 'Coach Test', email, password: 'coach1234' })).body.token;
const client = { name: 'Kavya R', phone: '+91 98765 43210', age: 29, sex: 'female', heightCm: 158, weightKg: 66, goal: 'lose_fat', level: 'beginner', days: 4, sessionMin: 45, location: 'gym', diet: 'veg', injuries: ['knee'], notes: 'Prefers mornings' };

test('next week: progression, new weight, history, shared link shows the new week', async () => {
  const t = await signup();
  const c = (await srv.call('POST', '/trainer/clients', client, t)).body;
  const w1 = (await srv.call('GET', `/trainer/clients/${c.id}`, null, t)).body;
  assert.equal(w1.week, 1); assert.deepEqual(w1.history, []);
  const firstSets = w1.plan.week.find((d) => d.type === 'workout').exercises[0].sets;

  const w2 = await srv.call('POST', `/trainer/clients/${c.id}/next-week`, { weightKg: 64.5 }, t);
  assert.equal(w2.status, 201, JSON.stringify(w2.body));
  assert.equal(w2.body.week, 2);
  assert.equal(w2.body.weightKg, 64.5);
  assert.equal(w2.body.plan.phase, 'More reps');
  assert.notEqual(w2.body.plan.week.find((d) => d.type === 'workout').exercises[0].sets, firstSets);
  assert.ok(w2.body.plan.targets.kcal <= w1.plan.targets.kcal, 'lighter client, same or fewer calories');
  assert.deepEqual(w2.body.history.map((h) => [h.week, h.weightKg]), [[1, 66]]);

  const shared = await srv.call('GET', `/shared-plan/${w2.body.shareToken}`);
  assert.equal(shared.body.week, 2);
  assert.equal(shared.body.clientFirstName, 'Kavya');

  // Other trainers can't touch this client.
  const other = await signup();
  assert.equal((await srv.call('POST', `/trainer/clients/${c.id}/next-week`, { weightKg: 60 }, other)).status, 404);
  assert.equal((await srv.call('PATCH', `/trainer/clients/${c.id}`, { name: 'Hacked' }, other)).status, 404);
});

test('edit client keeps fields that are not sent and redrafts the plan', async () => {
  const t = await signup();
  const c = (await srv.call('POST', '/trainer/clients', client, t)).body;
  const e = await srv.call('PATCH', `/trainer/clients/${c.id}`, { location: 'home', days: 3 }, t);
  assert.equal(e.status, 200, JSON.stringify(e.body));
  assert.equal(e.body.phone, client.phone);
  assert.equal(e.body.notes, client.notes);
  assert.deepEqual(e.body.injuries, ['knee']);
  assert.equal(e.body.plan.workoutsPerWeek, 3);
  assert.equal(e.body.week, 1);
  assert.equal((await srv.call('PATCH', `/trainer/clients/${c.id}`, { age: 5 }, t)).status, 400);
});

test('feedback is saved and only the owner can read it', async () => {
  const t = await signup();
  assert.equal((await srv.call('POST', '/feedback', { rating: 4, message: 'Love the diet plans, add Kerala food', screen: '/trainer', platform: 'web' }, t)).status, 201);
  assert.equal((await srv.call('POST', '/feedback', { message: 'x' }, t)).status, 400);
  assert.equal((await srv.call('POST', '/feedback', { message: 'no login' })).status, 401);
  assert.equal((await srv.call('GET', '/admin/feedback', null, t)).status, 403);
  const owner = await signup(ownerEmail);
  const f = await srv.call('GET', '/admin/feedback', null, owner);
  assert.equal(f.status, 200);
  assert.ok(f.body.items.some((i) => i.message.includes('Kerala') && i.rating === 4));
});
