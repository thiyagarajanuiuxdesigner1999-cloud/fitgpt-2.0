// Public Privacy Policy and Terms pages. The Play Store and App Store need a public privacy policy URL:
// use https://<your-domain>/privacy. The contact details come from env so they can change without code.
const router = require('express').Router();

const UPDATED = '19 December 2026';
const contact = () => process.env.CONTACT_EMAIL || 'thiyagarajanuiuxdesigner1999@gmail.com';
const owner = () => process.env.LEGAL_OWNER || 'Thiyagarajan P';

const page = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · FitGPT</title>
<style>
  body{margin:0;background:#0d0f12;color:#e7e9ee;font:16px/1.65 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
  main{max-width:760px;margin:0 auto;padding:40px 22px 80px}
  h1{font-size:32px;line-height:1.2;margin:0 0 6px} h2{font-size:20px;margin:34px 0 8px}
  .muted{color:#9aa1ad} a{color:#c6f432} ul{padding-left:22px} li{margin:4px 0}
  .brand{font-weight:800;letter-spacing:.5px;color:#c6f432;margin-bottom:28px;display:block;text-decoration:none}
  .note{background:#171a1f;border:1px solid #262a31;border-radius:12px;padding:14px 16px}
</style></head><body><main>
<a class="brand" href="/">FitGPT</a>
<h1>${title}</h1><p class="muted">Last updated: ${UPDATED}</p>
${body}
<p class="muted" style="margin-top:40px"><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a></p>
</main></body></html>`;

router.get('/privacy', (_req, res) => {
  res.type('html').send(page('Privacy Policy', `
<p>FitGPT is an AI fitness coach made by ${owner()} in India ("we", "us"). This policy explains what we collect when you use the FitGPT app and website, why, who we share it with, and the choices you have.</p>
<div class="note">Short version: we collect what the app needs to build and track your fitness plan. We don't sell your data, we don't show ads, and you can delete your account and all its data from the app at any time.</div>

<h2>What we collect</h2>
<ul>
  <li><b>Account:</b> your name, email address and password. Passwords are stored only as a secure hash, never in plain text.</li>
  <li><b>Fitness profile:</b> sex, birth year, height, weight, goal, target weight, activity level, training experience, diet type, cuisines, food allergies, meals per day and training days.</li>
  <li><b>What you log:</b> workouts and sets, meals and water, daily steps, body weight, sleep, grocery lists, challenges you join and messages you send to the AI coach.</li>
  <li><b>Photos you choose to scan:</b> meal photos and exercise form photos are sent to our AI provider to analyse, then discarded. We don't store these photos.</li>
  <li><b>Trainer mode:</b> if you are a trainer, the client details you enter (name, phone number, age, sex, height, weight, goals, injuries, diet and notes) and the plans FitGPT makes for them.</li>
  <li><b>Device data:</b> step counts from your phone's motion sensor (only with your permission), and reminder settings, which stay on your phone.</li>
  <li><b>Payments:</b> if you buy a paid plan, our payment provider handles your card or UPI details. We only receive the payment status, amount and a payment reference, never your card number or UPI PIN.</li>
</ul>

<h2>How we use it</h2>
<ul>
  <li>To create your calorie, macro, water and step targets and your weekly training plan, and to show your progress.</li>
  <li>To answer your questions in the AI coach, scan meals, check exercise form and suggest recipes and groceries.</li>
  <li>To run leaderboards and challenges you take part in. Other members of a challenge see your name and score.</li>
  <li>To send you service emails, such as password reset codes and payment receipts.</li>
  <li>To keep the service secure, for example limiting repeated login attempts.</li>
</ul>
<p>We don't use your data for advertising and we don't sell it.</p>

<h2>Who we share it with</h2>
<p>We share data only with the service providers we need to run FitGPT, and only for that purpose:</p>
<ul>
  <li><b>Render</b> (hosting and database) stores the app's data.</li>
  <li><b>Anthropic</b> (AI) processes your coach messages and the photos you scan when you use AI features, to generate a reply.</li>
  <li><b>Resend</b> (email) delivers service emails such as reset codes.</li>
  <li><b>Razorpay</b> (payments) processes payments for paid plans.</li>
</ul>
<p>Some of these providers process data outside India. We may also disclose data if the law requires it.</p>

<h2>Shared plan links</h2>
<p>When a trainer shares a client's plan link, anyone with that link can see the client's first name, the trainer's name and the plan. The link is long and random, and the trainer can delete the client at any time, which turns the link off.</p>

<h2>How long we keep it</h2>
<p>We keep your data while your account is open. When you delete your account (Profile → Delete account), your account and everything linked to it is deleted from our database straight away. Copies in backups, if any, are removed within 30 days.</p>

<h2>Your choices and rights</h2>
<ul>
  <li>See and edit your profile and logs in the app.</li>
  <li>Delete your account and all its data from the app at any time.</li>
  <li>Turn off step tracking or notifications in your phone's settings.</li>
  <li>Email us to ask for a copy of your data, to correct it, or with any privacy question or complaint: <a href="mailto:${contact()}">${contact()}</a>. We reply within 30 days.</li>
</ul>

<h2>Health information</h2>
<p>Fitness and food data can relate to your health. We use it only to provide FitGPT's features to you, and we treat it with the same care as the rest of your data. FitGPT is not a medical service: see our <a href="/terms">Terms</a>.</p>

<h2>Children</h2>
<p>FitGPT is meant for people aged 18 and over. Anyone under 18 may use it only with a parent's or guardian's permission. If you think a child has given us data without permission, email us and we'll delete it.</p>

<h2>Security</h2>
<p>Data travels over encrypted connections (HTTPS), passwords are hashed, and access to accounts needs a signed-in session. No system is perfectly secure, but we work to protect your data and will tell you if a breach affects you.</p>

<h2>Changes</h2>
<p>If we change this policy, we'll update the date above and, for important changes, tell you in the app.</p>

<h2>Contact</h2>
<p>${owner()}, Tamil Nadu, India · <a href="mailto:${contact()}">${contact()}</a></p>
`));
});

router.get('/terms', (_req, res) => {
  res.type('html').send(page('Terms of Service', `
<p>These terms are an agreement between you and ${owner()} ("we", "us"), who makes FitGPT. By creating an account or using FitGPT, you agree to them.</p>

<h2>Not medical advice</h2>
<div class="note">FitGPT gives general fitness and nutrition guidance, partly written by AI. It is not a doctor, dietitian or physiotherapist, and it can be wrong. Talk to a doctor before starting a new exercise or diet plan, especially if you are pregnant, have a medical condition, an injury or take medication. Stop exercising and get medical help if you feel pain, dizziness or chest discomfort.</div>

<h2>Your account</h2>
<ul>
  <li>You must be 18 or over, or have a parent's or guardian's permission.</li>
  <li>Give accurate details, keep your password private, and tell us if you think someone else is using your account.</li>
  <li>You're responsible for what happens in your account.</li>
</ul>

<h2>Using FitGPT fairly</h2>
<p>Don't misuse the service: no trying to break in, overload it, copy it at scale, send harmful content to the AI coach, or use someone else's data without their permission.</p>

<h2>Trainers</h2>
<ul>
  <li>Trainer mode lets you add clients and create plans for them. You must have each client's permission to enter their details and share plans with them.</li>
  <li>You remain responsible for the training and diet advice you give your clients. Review every plan FitGPT drafts before you share it.</li>
  <li>The free plan includes 4 clients. Trainer Pro, a paid plan, removes that limit.</li>
</ul>

<h2>Paid plans</h2>
<ul>
  <li>Prices are shown in the app before you pay and include any applicable taxes unless the app says otherwise.</li>
  <li>A paid plan runs for the period you bought (for example one month) and doesn't renew automatically unless the app clearly says so when you buy.</li>
  <li>If you were charged by mistake or the paid feature didn't work, email us within 7 days of payment and we'll refund you.</li>
  <li>Payments are processed by Razorpay. Their terms also apply to the payment itself.</li>
</ul>

<h2>Your content</h2>
<p>What you log and write stays yours. You let us store and process it only to run FitGPT for you, as described in our <a href="/privacy">Privacy Policy</a>.</p>

<h2>Changes and availability</h2>
<p>We're improving FitGPT all the time, so features may change. We try to keep the service running, but it may sometimes be unavailable. We may update these terms; if a change is important, we'll tell you in the app before it applies.</p>

<h2>Ending</h2>
<p>You can stop using FitGPT and delete your account at any time. We may suspend accounts that break these terms.</p>

<h2>Liability</h2>
<p>FitGPT is provided "as is". To the extent the law allows, we aren't liable for injury, loss or damage that comes from following fitness or diet suggestions, or for indirect losses. Nothing in these terms limits rights you have under Indian consumer law.</p>

<h2>Law</h2>
<p>These terms are governed by the laws of India. Courts in Tamil Nadu have jurisdiction over any dispute.</p>

<h2>Contact</h2>
<p><a href="mailto:${contact()}">${contact()}</a></p>
`));
});

module.exports = router;
