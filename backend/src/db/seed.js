require('dotenv').config();
const { pool } = require('./index');
const { exercises, foods } = require('./seed-data');

(async () => {
  for (const [slug, name, muscles, equipment, category, instructions] of exercises) {
    await pool.query(
      `INSERT INTO exercises (slug, name, muscles, equipment, category, instructions)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, muscles=EXCLUDED.muscles,
         equipment=EXCLUDED.equipment, category=EXCLUDED.category, instructions=EXCLUDED.instructions`,
      [slug, name, muscles, equipment, category, instructions]
    );
  }
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM foods');
  if (rows[0].n === 0) {
    for (const f of foods) {
      await pool.query(
        `INSERT INTO foods (name, serving, grams, kcal, protein_g, carbs_g, fat_g, cuisine, veg)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        f
      );
    }
  }
  // A public monthly steps challenge anyone can join
  const now = new Date();
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
  const month = now.toLocaleString('en', { month: 'long', timeZone: 'UTC' });
  const days = Number(end.slice(8));
  await pool.query(
    `INSERT INTO challenges (title, metric, target, start_date, end_date, join_code, is_public)
     VALUES ($1,'steps',$2,$3,$4,$5,true) ON CONFLICT (join_code) DO NOTHING`,
    [`10K Steps ${month}`, days * 10000, start, end, `STEPS${y}${String(m + 1).padStart(2, '0')}`]
  );
  console.log(`Seeded ${exercises.length} exercises and ${foods.length} foods`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
