-- FitGPT schema. Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per user, filled by onboarding.
CREATE TABLE IF NOT EXISTS profiles (
  user_id          BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  sex              TEXT CHECK (sex IN ('male','female','other')),
  birth_year       INT,
  height_cm        NUMERIC(5,1),
  weight_kg        NUMERIC(5,1),
  goal             TEXT CHECK (goal IN ('build_muscle','lose_fat','get_fit','endurance')),
  target_weight_kg NUMERIC(5,1),
  activity_level   TEXT CHECK (activity_level IN ('sedentary','light','moderate','very')),
  experience       TEXT CHECK (experience IN ('beginner','intermediate','advanced')),
  diet_type        TEXT DEFAULT 'non_veg',
  cuisines         TEXT[] DEFAULT '{}',
  allergies        TEXT[] DEFAULT '{}',
  meals_per_day    INT DEFAULT 4,
  training_days    INT[] DEFAULT '{1,2,4,5}',   -- 0=Sun ... 6=Sat
  session_minutes  INT DEFAULT 60,
  onboarded        BOOLEAN NOT NULL DEFAULT false,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Generated targets. A new row is added each time the plan changes.
CREATE TABLE IF NOT EXISTS plans (
  id             BIGSERIAL PRIMARY KEY,
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  calories       INT NOT NULL,
  protein_g      INT NOT NULL,
  carbs_g        INT NOT NULL,
  fat_g          INT NOT NULL,
  water_ml       INT NOT NULL,
  step_goal      INT NOT NULL,
  weekly_rate_kg NUMERIC(4,2) NOT NULL,
  weeks          INT NOT NULL,
  split          JSONB NOT NULL,       -- [{day:1,name:'Push',focus:'...',exercises:[...]}]
  start_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  active         BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS plans_user_active ON plans(user_id) WHERE active;

CREATE TABLE IF NOT EXISTS exercises (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  muscles     TEXT[] NOT NULL,
  equipment   TEXT NOT NULL,
  category    TEXT NOT NULL,          -- compound | isolation | bodyweight | cardio
  instructions TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS workouts (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ,
  effort       TEXT CHECK (effort IN ('easy','good','hard','max')),
  calories     INT,
  notes        TEXT
);
CREATE INDEX IF NOT EXISTS workouts_user_time ON workouts(user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS workout_sets (
  id          BIGSERIAL PRIMARY KEY,
  workout_id  BIGINT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id INT NOT NULL REFERENCES exercises(id),
  set_number  INT NOT NULL,
  weight_kg   NUMERIC(6,2) NOT NULL DEFAULT 0,
  reps        INT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sets_workout ON workout_sets(workout_id);

CREATE TABLE IF NOT EXISTS foods (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  serving    TEXT NOT NULL,           -- e.g. "1 dosa (70 g)"
  grams      NUMERIC(6,1) NOT NULL,
  kcal       NUMERIC(6,1) NOT NULL,
  protein_g  NUMERIC(5,1) NOT NULL,
  carbs_g    NUMERIC(5,1) NOT NULL,
  fat_g      NUMERIC(5,1) NOT NULL,
  cuisine    TEXT,
  veg        BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS foods_name ON foods(lower(name));

CREATE TABLE IF NOT EXISTS meal_logs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date   DATE NOT NULL,
  meal       TEXT NOT NULL CHECK (meal IN ('breakfast','lunch','snack','dinner','post_workout')),
  food_id    INT REFERENCES foods(id),
  name       TEXT NOT NULL,
  servings   NUMERIC(4,2) NOT NULL DEFAULT 1,
  kcal       NUMERIC(6,1) NOT NULL,
  protein_g  NUMERIC(5,1) NOT NULL,
  carbs_g    NUMERIC(5,1) NOT NULL,
  fat_g      NUMERIC(5,1) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS meals_user_date ON meal_logs(user_id, log_date);

CREATE TABLE IF NOT EXISTS water_logs (
  id        BIGSERIAL PRIMARY KEY,
  user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date  DATE NOT NULL,
  ml        INT NOT NULL CHECK (ml > 0 AND ml <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS water_user_date ON water_logs(user_id, log_date);

-- One row per user per day; the phone sends its latest pedometer total.
CREATE TABLE IF NOT EXISTS daily_steps (
  user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  step_date DATE NOT NULL,
  steps     INT NOT NULL CHECK (steps >= 0),
  source    TEXT NOT NULL DEFAULT 'phone',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, step_date)
);

CREATE TABLE IF NOT EXISTS weight_logs (
  id        BIGSERIAL PRIMARY KEY,
  user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date  DATE NOT NULL,
  weight_kg NUMERIC(5,1) NOT NULL,
  UNIQUE (user_id, log_date)
);

CREATE TABLE IF NOT EXISTS coach_messages (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS coach_user_time ON coach_messages(user_id, created_at);

CREATE TABLE IF NOT EXISTS sleep_logs (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wake_date  DATE NOT NULL,              -- the morning you woke up
  bed_time   TIMESTAMPTZ NOT NULL,
  wake_time  TIMESTAMPTZ NOT NULL,
  quality    INT CHECK (quality BETWEEN 1 AND 5),
  PRIMARY KEY (user_id, wake_date),
  CHECK (wake_time > bed_time)
);

CREATE TABLE IF NOT EXISTS challenges (
  id          BIGSERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  metric      TEXT NOT NULL CHECK (metric IN ('steps','workouts')),
  target      INT NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  join_code   TEXT NOT NULL UNIQUE,
  is_public   BOOLEAN NOT NULL DEFAULT false,
  created_by  BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS challenge_members (
  challenge_id BIGINT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS grocery_items (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  qty        TEXT NOT NULL DEFAULT '',
  category   TEXT NOT NULL DEFAULT 'Other',
  checked    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS grocery_user ON grocery_items(user_id, checked);

-- Trainer mode: a trainer's clients and the weekly plan FitGPT drafted for each.
CREATE TABLE IF NOT EXISTS trainer_clients (
  id          BIGSERIAL PRIMARY KEY,
  trainer_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  age         INT NOT NULL,
  sex         TEXT NOT NULL CHECK (sex IN ('male','female','other')),
  height_cm   NUMERIC(5,1) NOT NULL,
  weight_kg   NUMERIC(5,1) NOT NULL,
  goal        TEXT NOT NULL CHECK (goal IN ('lose_fat','build_muscle','strength','get_fit')),
  level       TEXT NOT NULL CHECK (level IN ('beginner','intermediate','advanced')),
  days        INT NOT NULL CHECK (days BETWEEN 2 AND 6),
  session_min INT NOT NULL CHECK (session_min BETWEEN 20 AND 120),
  location    TEXT NOT NULL CHECK (location IN ('gym','home')),
  diet        TEXT NOT NULL CHECK (diet IN ('veg','egg','non_veg','vegan')),
  injuries    TEXT[] NOT NULL DEFAULT '{}',
  notes       TEXT NOT NULL DEFAULT '',
  plan        JSONB NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trainer_clients_trainer ON trainer_clients(trainer_id, created_at);

-- Password changes sign out every older session (tokens issued before this time are rejected).
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

-- One active reset code per user. Only a hash of the code is stored.
CREATE TABLE IF NOT EXISTS password_resets (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts   INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trainer Pro: unlimited clients while active_until is in the future.
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id      BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan         TEXT NOT NULL DEFAULT 'trainer_pro',
  active_until TIMESTAMPTZ NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every payment attempt, so a payment is never applied twice.
CREATE TABLE IF NOT EXISTS payments (
  id                  BIGSERIAL PRIMARY KEY,
  user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider            TEXT NOT NULL DEFAULT 'razorpay',
  order_id            TEXT NOT NULL UNIQUE,
  payment_id          TEXT UNIQUE,
  plan                TEXT NOT NULL,
  amount_paise        INT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created','paid','failed')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at             TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id, created_at);

-- Last day each user opened the app, for daily and weekly active user counts.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_on DATE;
CREATE INDEX IF NOT EXISTS users_last_active ON users(last_active_on);

-- Errors reported by the app, so problems in the beta can be found and fixed. Kept 30 days.
CREATE TABLE IF NOT EXISTS client_errors (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT REFERENCES users(id) ON DELETE SET NULL,
  message     TEXT NOT NULL,
  stack       TEXT NOT NULL DEFAULT '',
  screen      TEXT NOT NULL DEFAULT '',
  platform    TEXT NOT NULL DEFAULT '',
  app_version TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS client_errors_created ON client_errors(created_at);

-- Trainer clients move week by week. Each finished week (its weight and plan) is kept as history.
ALTER TABLE trainer_clients ADD COLUMN IF NOT EXISTS week INT NOT NULL DEFAULT 1;
ALTER TABLE trainer_clients ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS trainer_client_weeks (
  client_id  BIGINT NOT NULL REFERENCES trainer_clients(id) ON DELETE CASCADE,
  week       INT NOT NULL,
  weight_kg  NUMERIC(5,1) NOT NULL,
  plan       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, week)
);

-- Feedback from beta testers, sent from inside the app.
CREATE TABLE IF NOT EXISTS feedback (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  rating     INT CHECK (rating BETWEEN 1 AND 5),
  message    TEXT NOT NULL,
  screen     TEXT NOT NULL DEFAULT '',
  platform   TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);
