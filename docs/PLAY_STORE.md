# FitGPT – Play Store listing and launch checklist

Everything you need to fill in the Google Play Console. Copy each part into the matching field.

## App details

| Field | Value |
|---|---|
| App name (30 chars max) | FitGPT: AI Fitness Coach |
| Package name | `app.fitgpt.mobile` (set in `mobile/app.json`, can't change after the first upload) |
| Category | Health & Fitness |
| Contact email | thiyagarajanuiuxdesigner1999@gmail.com |
| Privacy Policy URL | https://fitgpt-2.onrender.com/privacy (or your own domain later) |
| App icon (512 × 512) | `mobile/assets/play-store-icon-512.png` |
| Feature graphic (1024 × 500) | `mobile/assets/play-feature-graphic.png` |
| Screenshots | 4 to 8 phone screenshots, 1080 × 1920 or larger: Home, Train, Nutrition, Scan meal, Coach, Steps, Trainer mode, Leaderboard |

### Short description (80 chars max)

> Your AI fitness coach: workouts, Indian meal plans, steps and a trainer mode.

### Full description (4,000 chars max)

> FitGPT is an AI fitness coach built around you, and around Indian food.
>
> Tell FitGPT your goal, your schedule and what you eat. In two minutes it builds your daily calorie, protein, water and step targets, and a weekly training split that fits the days you can train.
>
> TRAIN
> • Your workout for today, with sets, reps and rest timer
> • See what you lifted last time, and get personal best alerts
> • AI form check: take a photo mid-rep and get tips to fix your form
> • Workout music mixes, including Tamil and Bollywood gym hits
>
> EAT
> • Log idli, dosa, rice, sambar, chapati, paneer and more, with real portions
> • Snap your plate: AI estimates each food's calories and protein
> • Recipes that fit the calories and protein you have left today
> • A weekly grocery list sized to your plan, shareable on WhatsApp
>
> MOVE AND RECOVER
> • Live step counting, with week and month charts
> • Sleep log with weekly average and bedtime consistency
> • Weight trend and progress towards your goal
>
> AI COACH
> • Ask anything about training, food or recovery; the coach knows your plan
> • Unsafe goals, like crash diets, are flagged with safer options
>
> STAY MOTIVATED
> • Weekly steps and monthly workout and diet leaderboards
> • Challenges with friends using a 6-character join code
> • Reminders for workouts, water, bedtime and weigh-ins
>
> FOR TRAINERS
> • Add your clients and FitGPT drafts a weekly workout and South Indian diet plan for each, with injury-safe swaps
> • Share each plan on WhatsApp; clients open it from a link, no app needed
> • Your first 4 clients are free. Trainer Pro unlocks unlimited clients
>
> FitGPT gives general fitness guidance and is not medical advice. Talk to a doctor before starting a new exercise or diet plan.

## Data safety form (answers that match how the app works today)

Re-check these if you add features. All data is encrypted in transit (HTTPS). Users can delete their account and all data in the app (Profile → Delete account) and can download a copy (Profile → Download my data).

| Data type | Collected | Shared* | Required? | Why |
|---|---|---|---|---|
| Name, email address | Yes | No | Required | Account management |
| Health info (weight, height, goals, allergies) | Yes | No | Required | App functionality, personalisation |
| Fitness info (workouts, steps, sleep) | Yes | No | Optional | App functionality |
| Photos (meal and form photos) | Yes, processed ephemerally (not stored) | No | Optional | App functionality (AI analysis) |
| Other user-generated content (AI coach messages, trainer client details) | Yes | No | Optional | App functionality |
| Purchase history (Trainer Pro payments) | Yes | No | Optional | App functionality, account management |
| Crash logs | Yes | No | Required | Analytics (fixing crashes) |
| Phone number (trainer's clients, entered by the trainer) | Yes | No | Optional | App functionality |

\* Under Google's definitions, sending data to service providers that work for you (Render hosting, Anthropic AI, Resend email, Razorpay payments) is not "sharing".

No ads, no advertising ID, no location, no contacts.

## Content rating questionnaire

Health & Fitness app; no violence, sexual content, gambling or user-to-user chat. Users see other users' names and scores on leaderboards and challenges (choose "users can interact" only if the questionnaire counts leaderboards as interaction).

## Target audience

18 and over. (The Terms say under-18s need a parent's permission; choosing 18+ in the Play Console avoids the extra rules for children's apps.)

## Payments – important

Google Play requires its own billing for digital features bought inside an app downloaded from Play, with some alternative-billing options in India. Trainer Pro is a digital feature, so before releasing the Android app with Razorpay checkout, check the current Google Play Payments policy for India. Options:
1. Keep Trainer Pro purchase on the website only (the web app already supports it), and in the Android app just show the plan status.
2. Add Google Play Billing for the Android app.
3. Enrol in Google's user choice billing for India, if eligible.

## Release checklist

**Before the first build**
- [ ] Render: upgrade the web service so it doesn't sleep (free services show a 502 page while waking up)
- [ ] Render: give FitGPT 2.0 its own PostgreSQL database instead of sharing 1.0's free one, and turn on backups
- [ ] Render environment: `ANTHROPIC_API_KEY` (AI coach, meal scan, form check), `RESEND_API_KEY` and `MAIL_FROM` (reset emails), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (payments), `ADMIN_EMAILS` (owner dashboard)
- [ ] Razorpay: finish KYC, test a payment with test keys, then switch to live keys; add the webhook URL
- [ ] Sign in with your own account and check the Owner dashboard works

**Build and upload**
- [ ] Create a Google Play developer account (one-time US$25 fee)
- [ ] `cd mobile && npx eas build -p android --profile production` (needs a free Expo account) to make the `.aab` file
- [ ] Play Console: create the app, upload the `.aab` to **Internal testing** first
- [ ] Fill in the store listing, data safety, content rating and target audience using this page
- [ ] Run a **closed test**: new personal developer accounts must have at least 12 testers opted in for 14 days in a row before they can publish to Production (check the current rule in the Play Console). Invite 15–20 trainers and friends to be safe

**Launch**
- [ ] Fix what testers report (check Owner dashboard → Recent app errors)
- [ ] Promote to Production, then share the Play Store link on LinkedIn and Instagram
- [ ] Bump `version` and `android.versionCode` in `mobile/app.json` for every new upload
