const { Pool } = require('pg');

// DB_SCHEMA lets FitGPT 2.0 share a database with other apps (e.g. FitGPT 1.0 on Render's single free
// database) while keeping its own tables apart. Unset = the default "public" schema, as before.
const schema = process.env.DB_SCHEMA;
if (schema && !/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('DB_SCHEMA must be a simple lowercase name');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  // Set the schema when each connection opens, so no query can run before it.
  options: schema ? `-c search_path=${schema},public` : undefined,
});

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
