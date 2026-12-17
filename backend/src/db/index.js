const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

// DB_SCHEMA lets FitGPT 2.0 share a database with other apps (e.g. FitGPT 1.0 on Render's single free
// database) while keeping its own tables apart. Unset = the default "public" schema, as before.
const schema = process.env.DB_SCHEMA;
if (schema) {
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('DB_SCHEMA must be a simple lowercase name');
  pool.on('connect', (client) => client.query(`SET search_path TO ${schema}, public`));
}

const query = (text, params) => pool.query(text, params);

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx, schema };
