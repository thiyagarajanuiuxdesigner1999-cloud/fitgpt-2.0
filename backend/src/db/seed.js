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
  console.log(`Seeded ${exercises.length} exercises and ${foods.length} foods`);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
