require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool, schema } = require('./index');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  if (schema) await pool.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
  await pool.query(sql);
  console.log('Schema applied');
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
