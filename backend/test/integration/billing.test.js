const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');
const { startServer, uniqueEmail } = require('./helpers');

const KEY_SECRET = 'test_key_secret_123';
const WEBHOOK_SECRET = 'test_webhook_secret_456';
const RUN = Date.now();
const sig = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex');

// Stand-in for Razorpay's Orders API.
let mock; let mockPort; let orderSeq = 0;
const orders = [];

const client = (i) => ({
  name: `Client ${i}`, phone: '', age: 28, sex: 'male', heightCm: 172, weightKg: 74, goal: 'lose_fat',
  level: 'beginner', days: 4, sessionMin: 60, location: 'gym', diet: 'veg', injuries: [], notes: '',
});

let off; let on;
test.before(async () => {
  mock = http.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const ok = req.headers.authorization === `Basic ${Buffer.from(`rzp_test_key:${KEY_SECRET}`).toString('base64')}`;
      if (!ok) { res.writeHead(401); return res.end('{}'); }
      const b = JSON.parse(body); const id = `order_Test${Date.now()}x${++orderSeq}`;
      orders.push({ id, ...b });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id, amount: b.amount, currency: b.currency }));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  mockPort = mock.address().port;
  off = await startServer({ RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '' });
  on = await startServer({
    RAZORPAY_KEY_ID: 'rzp_test_key', RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RAZORPAY_API_BASE: `http://127.0.0.1:${mockPort}`, TRAINER_PRO_PRICE_INR: '299',
  });
});
test.after(() => { off.stop(); on.stop(); mock.close(); });

const signup = async (srv, tag) => (await srv.call('POST', '/auth/signup', { fullName: 'Trainer Test', email: uniqueEmail(tag), password: 'trainer123' })).body.token;

test('payments off: clear message, free limit still applies', async () => {
  const t = await signup(off, 'off');
  const st = await off.call('GET', '/billing/status', null, t);
  assert.equal(st.status, 200);
  assert.equal(st.body.paymentsEnabled, false);
  assert.equal(st.body.plan, 'free');
  const o = await off.call('POST', '/billing/order', null, t);
  assert.equal(o.status, 503);
  assert.equal(o.body.details.code, 'payments_off');
  for (let i = 1; i <= 4; i++) assert.equal((await off.call('POST', '/trainer/clients', client(i), t)).status, 201);
  const fifth = await off.call('POST', '/trainer/clients', client(5), t);
  assert.equal(fifth.status, 402);
  assert.equal(fifth.body.details.code, 'client_limit');
});

test('Trainer Pro: order, checkout page, verify, unlimited clients, no double count', async () => {
  const t = await signup(on, 'pro');
  for (let i = 1; i <= 4; i++) await on.call('POST', '/trainer/clients', client(i), t);
  assert.equal((await on.call('POST', '/trainer/clients', client(5), t)).status, 402);

  const o = await on.call('POST', '/billing/order', null, t);
  assert.equal(o.status, 201, JSON.stringify(o.body));
  assert.equal(o.body.amountPaise, 29900);
  assert.match(o.body.checkoutUrl, /\/pay\/order_Test\d+x\d+$/);
  assert.equal(orders.at(-1).amount, 29900);

  const pageRes = await fetch(on.base + new URL(o.body.checkoutUrl).pathname, { headers: { Accept: 'text/html' } });
  assert.equal(pageRes.status, 200);
  const html = await pageRes.text();
  assert.match(html, /₹299/);
  assert.ok(!html.includes(KEY_SECRET), 'secret never sent to the browser');
  assert.match(pageRes.headers.get('content-security-policy'), /checkout\.razorpay\.com/);

  const orderId = o.body.orderId; const paymentId = `pay_Test1x${RUN}`;
  const bad = await on.call('POST', '/billing/verify', { orderId, paymentId, signature: 'a'.repeat(64) });
  assert.equal(bad.status, 400);
  assert.equal((await on.call('GET', '/billing/status', null, t)).body.plan, 'free');

  const good = await on.call('POST', '/billing/verify', { orderId, paymentId, signature: sig(KEY_SECRET, `${orderId}|${paymentId}`) });
  assert.equal(good.status, 200, JSON.stringify(good.body));
  assert.equal(good.body.plan, 'trainer_pro');
  const until1 = new Date(good.body.activeUntil).getTime();
  const days = (until1 - Date.now()) / 86400000;
  assert.ok(days > 29.9 && days <= 30.01, `about 30 days, got ${days}`);

  // Same payment confirmed again (e.g. webhook after checkout) must not add more time.
  const again = await on.call('POST', '/billing/verify', { orderId, paymentId, signature: sig(KEY_SECRET, `${orderId}|${paymentId}`) });
  assert.equal(new Date(again.body.activeUntil).getTime(), until1);

  assert.equal((await on.call('POST', '/trainer/clients', client(5), t)).status, 201);
  assert.equal((await on.call('POST', '/trainer/clients', client(6), t)).status, 201);
  const list = await on.call('GET', '/trainer/clients', null, t);
  assert.equal(list.body.unlimited, true);
  assert.equal(list.body.used, 6);
});

test('webhook backup: valid signature activates, bad signature rejected, renewal stacks', async () => {
  const t = await signup(on, 'hook');
  const o = await on.call('POST', '/billing/order', null, t);
  const event = { event: 'payment.captured', payload: { payment: { entity: { id: `pay_Hook1x${RUN}`, order_id: o.body.orderId, amount: 29900 } } } };
  const raw = JSON.stringify(event);
  const post = (signature) => fetch(`${on.base}/billing/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': signature }, body: raw });
  assert.equal((await post('b'.repeat(64))).status, 400);
  assert.equal((await on.call('GET', '/billing/status', null, t)).body.plan, 'free');
  assert.equal((await post(sig(WEBHOOK_SECRET, raw))).status, 200);
  const s1 = (await on.call('GET', '/billing/status', null, t)).body;
  assert.equal(s1.plan, 'trainer_pro');

  // A second purchase adds 30 more days on top.
  const o2 = await on.call('POST', '/billing/order', null, t);
  const v = await on.call('POST', '/billing/verify', { orderId: o2.body.orderId, paymentId: `pay_Hook2x${RUN}`, signature: sig(KEY_SECRET, `${o2.body.orderId}|pay_Hook2x${RUN}`) });
  const gap = (new Date(v.body.activeUntil) - new Date(s1.activeUntil)) / 86400000;
  assert.ok(Math.abs(gap - 30) < 0.01, `stacked 30 days, got ${gap}`);

  // A webhook with the wrong amount is not applied.
  const o3 = await on.call('POST', '/billing/order', null, t);
  const raw3 = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: `pay_Cheapx${RUN}`, order_id: o3.body.orderId, amount: 100 } } } });
  await fetch(`${on.base}/billing/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': sig(WEBHOOK_SECRET, raw3) }, body: raw3 });
  const s3 = (await on.call('GET', '/billing/status', null, t)).body;
  assert.equal(new Date(s3.activeUntil).getTime(), new Date(v.body.activeUntil).getTime());
});

test('someone else cannot see the checkout page for a made-up order', async () => {
  const r = await fetch(`${on.base}/pay/order_DoesNotExist`, { headers: { Accept: 'text/html' } });
  assert.equal(r.status, 404);
});
