// Trainer Pro billing with Razorpay (https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/).
// Payments switch on only when RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set on the server.
// Each payment buys 30 days of Trainer Pro. Nothing renews automatically.
const crypto = require('crypto');
const { query, tx } = require('../db');

const PLAN = 'trainer_pro';
const PERIOD_DAYS = 30;
const priceInr = () => {
  const n = Number(process.env.TRAINER_PRO_PRICE_INR || 299);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 299;
};

const paymentsEnabled = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

async function subscriptionFor(userId) {
  const { rows } = await query('SELECT plan, active_until FROM subscriptions WHERE user_id=$1', [userId]);
  const s = rows[0];
  const active = !!s && new Date(s.active_until) > new Date();
  return { plan: active ? s.plan : 'free', activeUntil: s ? s.active_until : null, active };
}

async function createOrder(userId) {
  const amountPaise = priceInr() * 100;
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  // RAZORPAY_API_BASE exists only so tests can point at a stand-in server.
  const base = process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com';
  const res = await fetch(`${base}/v1/orders`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `u${userId}-${Date.now()}`.slice(0, 40),
      notes: { userId: String(userId), plan: PLAN },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    console.error('Razorpay order failed', res.status, JSON.stringify(data).slice(0, 300));
    throw Object.assign(new Error("Couldn't start the payment. Please try again."), { status: 502 });
  }
  await query('INSERT INTO payments (user_id, order_id, plan, amount_paise) VALUES ($1,$2,$3,$4)', [userId, data.id, PLAN, amountPaise]);
  return { orderId: data.id, amountPaise, currency: 'INR' };
}

const hmac = (secret, text) => crypto.createHmac('sha256', secret).update(text).digest('hex');
const safeEqualHex = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !/^[0-9a-f]+$/i.test(a)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
};

// Checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret).
const checkoutSignatureOk = (orderId, paymentId, signature) =>
  safeEqualHex(hmac(process.env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), signature);

// Webhook signature: HMAC_SHA256(raw body, webhook secret).
const webhookSignatureOk = (rawBody, signature) =>
  Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) && safeEqualHex(hmac(process.env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);

// Marks the order paid and adds 30 days, once. Safe to call again for the same order (checkout + webhook).
async function applyPaidOrder(orderId, paymentId, amountPaise) {
  return tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM payments WHERE order_id=$1 FOR UPDATE', [orderId]);
    const p = rows[0];
    if (!p) return { ok: false, reason: 'unknown_order' };
    if (p.status === 'paid') return { ok: true, already: true, userId: p.user_id };
    if (amountPaise != null && Number(amountPaise) !== p.amount_paise) return { ok: false, reason: 'amount_mismatch' };
    await c.query("UPDATE payments SET status='paid', payment_id=$2, paid_at=now() WHERE id=$1", [p.id, paymentId]);
    await c.query(
      `INSERT INTO subscriptions (user_id, plan, active_until, updated_at)
       VALUES ($1, $2, now() + ($3 || ' days')::interval, now())
       ON CONFLICT (user_id) DO UPDATE
         SET plan=EXCLUDED.plan,
             active_until=GREATEST(subscriptions.active_until, now()) + ($3 || ' days')::interval,
             updated_at=now()`,
      [p.user_id, p.plan, String(PERIOD_DAYS)]
    );
    return { ok: true, userId: p.user_id };
  });
}

module.exports = {
  PLAN, PERIOD_DAYS, priceInr, paymentsEnabled, subscriptionFor, createOrder,
  checkoutSignatureOk, webhookSignatureOk, applyPaidOrder,
};
