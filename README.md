# FitGPT

AI fitness coach for Android and iOS. Personalised training and nutrition plans, workout logging with rest timer and personal bests, Indian food logging with macros, live step counting, weight progress and an AI coach that knows your plan and flags unsafe goals.

| Part | Stack |
|---|---|
| `mobile/` | Expo (React Native) + Expo Router, SecureStore, Pedometer |
| `backend/` | Node 20+, Express, PostgreSQL, JWT auth, Zod validation |
| AI coach | Anthropic Messages API (optional; offline fallback built in) |
| Design | Figma: *FitGPT 2.0 Redesign* (tokens in `mobile/src/theme.js` match it) |

## Features

- **Auth:** sign up, log in, secure token storage, delete account.
- **Onboarding (6 steps):** sex and age, height and weight, goal, activity and experience, diet and cuisines, training days. It generates calorie, macro, water and step targets and a weekly split.
- **Plan engine:** Mifflin-St Jeor TDEE with safe weekly rates (lean bulk at most 0.35 kg/week, cut 0.5 kg/week) and calorie floors.
- **Home:** today's 4 goals, streak, quick actions, protein tip, workout, nutrition and steps rings.
- **Train:** weekly split, live workout with sets, previous numbers, rest timer, PB detection, effort rating and summary, plus history and exercise detail.
- **Nutrition:** daily rings and macros, meals by slot, search and log 38 Indian staples, servings, water tracker.
- **Steps:** live phone pedometer synced to the API, week and month charts, goal, streak.
- **Progress:** weight log and trend chart, goal progress, best lifts.
- **AI meal scan:** snap your plate; Claude vision lists each food with portion, calories and macros. Untick or resize items (0.5–2×), then log them in one tap.
- **AI recipes:** pick what's in your kitchen and a time limit; get up to 3 recipes sized to the calories and protein you have left today, matching your diet and allergies. Works offline with sample recipes when no AI key is set.
- **Sleep:** log bedtime, wake time and quality; weekly chart, average hours, 7h+ nights and bedtime consistency.
- **Grocery list:** one week of groceries sized to your calories, protein, diet and allergies, grouped by aisle. Tick items off in the shop, add your own, share the list on WhatsApp.
- **AI form check:** take a photo mid-rep from any exercise; get a 1–10 score, what you're doing well, what to fix next set and any safety flags.
- **Workout music:** six tempo-matched mixes (heavy lifting, Tamil gym hits, Bollywood, cardio, HIIT, cool-down) that open in Spotify, YouTube Music or JioSaavn. Music button in the live workout.
- **Reminders:** on-device notifications for workouts on your training days, water every 2 hours, bedtime and a Monday weigh-in. Times are editable in Profile; tapping one opens the right screen.
- **Challenges:** steps or workouts challenges with 6-character join codes, a public monthly 10K-steps challenge, live leaderboard and share-to-invite.
- **AI coach:**
  - Chat that knows the user's targets and today's intake.
  - Unsafe goals (for example "lose 7 kg in 30 days") get flagged, with safer options.
  - Crisis messages get helpline numbers, and medical red flags get an emergency referral.

## Run it locally

You need Node 20+, Docker (or a local PostgreSQL), and the **Expo Go** app on your phone.

### 1. Backend

```bash
cd backend
cp .env.example .env        # set JWT_SECRET; ANTHROPIC_API_KEY is optional
docker compose -f ../docker-compose.yml up -d db
npm install
npm run migrate
npm run seed
npm run dev                 # API on http://localhost:4000
npm test                    # plan + safety unit tests
```

Or run everything in Docker: `docker compose up --build` from the repo root.

### 2. Mobile

```bash
cd mobile
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://<your PC's Wi-Fi IP>:4000
npm install
npx expo install --fix      # aligns native package versions with your Expo SDK
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). Your phone and PC must be on the same Wi-Fi. On Windows, find your IP with `ipconfig` (IPv4 Address).

## Deploy

### Live web app (one click on Render)

`render.yaml` sets up a free PostgreSQL database and one free web service that serves both the API and the Expo web build from the same URL.

1. In Render, choose **New → Blueprint** and select this repository.
2. Approve the two resources (`fitgpt-db`, `fitgpt-2`). `JWT_SECRET` is generated for you.
3. Optional: add `ANTHROPIC_API_KEY` to turn on the AI coach, meal scan and form check.

Run the web build locally with `cd mobile && npm run build:web`; the API serves `mobile/dist` automatically when it exists.

### Separate services

- **API + database:**
  1. On Render, create a PostgreSQL instance and a Web Service from `backend/`.
  2. Use the build command `npm install` and the start command `npm run migrate && npm run seed && npm start`.
  3. Set `DATABASE_URL`, `DATABASE_SSL=true`, `JWT_SECRET` and (optionally) `ANTHROPIC_API_KEY`.

  Railway works the same way.
- **App:** set `EXPO_PUBLIC_API_URL` to the deployed URL, then run `npx eas build -p android --profile preview` to get an installable APK. You need a free Expo account.

## API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup`, `/auth/login` | Account and JWT |
| GET / PUT / DELETE | `/me`, `/me/profile` | Profile and plan (PUT regenerates the plan) |
| PATCH | `/me/step-goal` | Change the daily step goal |
| GET | `/today?date=` | Home dashboard in one call |
| GET / POST | `/workouts`, `/workouts/:id/sets`, `/workouts/:id/finish` | Workout logging |
| GET | `/workouts/previous?exerciseId=` | Last session's sets |
| GET | `/exercises`, `/exercises/:id` | Library, instructions, best set |
| GET / POST / DELETE | `/nutrition/foods`, `/nutrition/day`, `/nutrition/logs`, `/nutrition/water` | Food search and logging |
| GET / PUT | `/steps` | Step sync and range summary |
| GET / POST | `/progress`, `/progress/weight` | Weight trend and best lifts |
| GET / POST / DELETE | `/coach/messages` | AI coach chat |
| POST | `/nutrition/scan` | Meal photo to foods and macros (Claude vision, 6 MB limit) |
| POST | `/nutrition/logs/batch` | Log several foods at once |
| POST | `/nutrition/recipes` | Recipes fitted to today's remaining calories |
| GET / PUT | `/sleep` | Log a night; weekly summary |
| GET / POST / PATCH / DELETE | `/grocery`, `/grocery/generate`, `/grocery/:id`, `/grocery/checked` | Weekly grocery list |
| POST | `/workouts/form-check` | Photo of a lift to form feedback (Claude vision) |
| GET / POST | `/challenges`, `/challenges/join`, `/challenges/:id` | Create, join by code, leaderboard |

AI endpoints (scan, recipes, grocery, form check) are limited to 6 calls a minute per user.

All dates are the phone's local calendar date (`YYYY-MM-DD`), so "today" matches the user's timezone.

## Roadmap

These are designed in Figma but not built yet:

- **Tracking:** body scan, Apple Health and Google Fit sync.
- **Extras:** paywall and subscriptions, and the trainer app.
