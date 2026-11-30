import pg from 'pg';
import 'dotenv/config';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export const query = (text, params) => pool.query(text, params);

export async function transaction(run) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function migrate() {
  const { readFile } = await import('node:fs/promises');
  const schema = await readFile(new URL('./sql/schema.sql', import.meta.url), 'utf8');
  await transaction(async client => {
    await client.query("SELECT pg_advisory_xact_lock(84977210)");
    await client.query(schema);
  });
}
