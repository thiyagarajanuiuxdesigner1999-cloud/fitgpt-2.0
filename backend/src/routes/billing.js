// Trainer Pro payments.
//   GET  /billing/status            signed in: current plan, price, whether payments are on
//   POST /billing/order             signed in: creates a Razorpay order, returns the checkout page URL
//   GET  /pay/:orderId              public: hosted Razorpay checkout page (works the same on web and phones)
//   POST /billing/verify            public: checks Razorpay's signature, then activates Trainer Pro
//   POST /billing/webhook           Razorpay webhook (raw body), backup in case the page was closed early
const express = require('express');
const { z } = require('zod');
const { query } = require('../db');
const { ah, parse, HttpError } = require('../lib/http');
const { requireAuth } = require('../middleware/auth');
const b = require('../lib/billing');

const api = express.Router();

api.get('/status', requireAuth, ah(async (req, res) => {
  const sub = await b.subscriptionFor(req.userId);
  res.json({ ...sub, priceInr: b.priceInr(), periodDays: b.PERIOD_DAYS, paymentsEnabled: b.paymentsEnabled() });
}));

api.post('/order', requireAuth, ah(async (req, res) => {
  if (!b.paymentsEnabled()) {
    throw new HttpError(503, "Payments aren't switched on yet. Trainer Pro will be available soon.", { code: 'payments_off' });
  }
  const order = await b.createOrder(req.userId);
  const origin = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  res.status(201).json({ ...order, checkoutUrl: `${origin.replace(/\/$/, '')}/pay/${order.orderId}` });
}));

const verifySchema = z.object({
  orderId: z.string().regex(/^order_[A-Za-z0-9]+$/),
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  signature: z.string().regex(/^[0-9a-f]{64}$/i),
});

api.post('/verify', ah(async (req, res) => {
  if (!b.paymentsEnabled()) throw new HttpError(503, "Payments aren't switched on yet.");
  const { orderId, paymentId, signature } = parse(verifySchema, req.body);
  if (!b.checkoutSignatureOk(orderId, paymentId, signature)) throw new HttpError(400, "We couldn't confirm this payment. If money was taken, contact support.");
  const r = await b.applyPaidOrder(orderId, paymentId);
  if (!r.ok) throw new HttpError(400, "We couldn't match this payment to an order. If money was taken, contact support.");
  const sub = await b.subscriptionFor(r.userId);
  res.json({ ok: true, plan: sub.plan, activeUntil: sub.activeUntil });
}));

// Registered before express.json in index.js, because the signature is over the exact raw body.
const webhook = express.Router();
webhook.post('/', express.raw({ type: 'application/json', limit: '100kb' }), ah(async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!b.webhookSignatureOk(raw, req.get('x-razorpay-signature'))) throw new HttpError(400, 'Bad signature');
  let event; try { event = JSON.parse(raw); } catch { throw new HttpError(400, 'Bad body'); }
  const pay = event?.payload?.payment?.entity;
  if ((event.event === 'payment.captured' || event.event === 'order.paid') && pay?.order_id && pay?.id) {
    const r = await b.applyPaidOrder(pay.order_id, pay.id, pay.amount);
    if (!r.ok) console.error('Webhook could not apply payment', pay.order_id, r.reason);
  }
  res.json({ ok: true }); // Always 200 for valid signatures so Razorpay doesn't retry forever.
}));

// Hosted checkout page. The order id is the only input; the page shows the amount from our database.
const page = express.Router();
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

page.get('/:orderId', ah(async (req, res) => {
  const orderId = String(req.params.orderId || '');
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !b.paymentsEnabled()) throw new HttpError(404, 'Payment link not found');
  const { rows } = await query('SELECT amount_paise, status FROM payments WHERE order_id=$1', [orderId]);
  if (!rows[0]) throw new HttpError(404, 'Payment link not found');
  const { amount_paise: amount, status } = rows[0];
  const rupees = (amount / 100).toLocaleString('en-IN');
  res.set('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com",
    "frame-src https://*.razorpay.com",
    "connect-src 'self' https://*.razorpay.com",
    "img-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline'",
  ].join('; '));
  res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Trainer Pro · FitGPT</title>
<style>
 body{margin:0;background:#0d0f12;color:#e7e9ee;font:16px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center}
 .card{max-width:420px;width:calc(100% - 40px);background:#171a1f;border:1px solid #262a31;border-radius:18px;padding:28px}
 h1{margin:0 0 4px;font-size:24px} .muted{color:#9aa1ad;font-size:14px} .price{font-size:34px;font-weight:800;margin:18px 0 4px}
 button,a.btn{display:block;width:100%;box-sizing:border-box;margin-top:18px;padding:14px;border:0;border-radius:12px;background:#ff6a00;color:#fff;font-size:16px;font-weight:700;text-align:center;text-decoration:none;cursor:pointer}
 a.alt{background:#262a31} ul{padding-left:20px;margin:14px 0} #msg{margin-top:14px;min-height:22px}
</style></head><body><div class="card">
<div class="muted">FitGPT</div><h1>Trainer Pro</h1>
<div class="price">₹${escapeHtml(rupees)} <span class="muted">for ${b.PERIOD_DAYS} days</span></div>
<ul><li>Unlimited clients</li><li>Weekly workout and diet plans for each client</li><li>Share plans on WhatsApp</li></ul>
<div class="muted">One payment. It doesn't renew automatically.</div>
<div id="msg" class="muted"></div>
<div id="actions">${status === 'paid'
    ? '<p>This payment is already done. Trainer Pro is active.</p><a class="btn" href="fitgpt://trainer">Back to FitGPT</a><a class="btn alt" href="/trainer">Open FitGPT on the web</a>'
    : '<button id="pay">Pay ₹' + escapeHtml(rupees) + '</button>'}</div>
<p class="muted" style="margin-top:18px">Secure payment by Razorpay: UPI, cards, net banking and wallets. <a style="color:#9aa1ad" href="/terms">Terms</a></p>
</div>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
 const ORDER=${JSON.stringify(orderId)}, KEY=${JSON.stringify(process.env.RAZORPAY_KEY_ID)}, AMOUNT=${Number(amount)};
 const msg=document.getElementById('msg'), actions=document.getElementById('actions');
 const done=()=>{actions.innerHTML='<p><b>Payment done. Trainer Pro is active.</b></p><a class="btn" href="fitgpt://trainer">Back to FitGPT</a><a class="btn alt" href="/trainer">Open FitGPT on the web</a>';msg.textContent='';};
 const btn=document.getElementById('pay');
 if(btn) btn.onclick=()=>{
   msg.textContent='';
   if(typeof Razorpay==='undefined'){msg.textContent="The payment window couldn't load. Check your internet connection and refresh this page.";return;}
   const rzp=new Razorpay({key:KEY,amount:AMOUNT,currency:'INR',name:'FitGPT',description:'Trainer Pro · ${b.PERIOD_DAYS} days',order_id:ORDER,theme:{color:'#ff6a00'},
     handler:async(r)=>{msg.textContent='Confirming your payment…';
       try{const x=await fetch('/billing/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:r.razorpay_order_id,paymentId:r.razorpay_payment_id,signature:r.razorpay_signature})});
         const j=await x.json().catch(()=>({})); if(x.ok) done(); else msg.textContent=j.error||'We could not confirm the payment. If money was taken, it will be activated automatically within a few minutes.';
       }catch(e){msg.textContent='Network problem while confirming. If money was taken, Trainer Pro will be activated automatically within a few minutes.';}},
     modal:{ondismiss:()=>{msg.textContent='Payment cancelled. You have not been charged.';}}});
   rzp.on('payment.failed',(r)=>{msg.textContent='Payment failed: '+((r.error&&r.error.description)||'please try again')+'. You have not been charged.';});
   rzp.open();
 };
</script></body></html>`);
}));

module.exports = { api, webhook, page };
