import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const migrationsFolder = fileURLToPath(new URL('../../drizzle/', import.meta.url));

export async function migrateDatabase(pool, migrationsSchema = 'drizzle') {
  const client = await pool.connect();
  try {
    // Use a session pooler or direct connection so the lock and migrations share one session.
    await client.query('SELECT pg_advisory_lock(84977210)');
    try {
      await migrate(drizzle(client), { migrationsFolder, migrationsSchema });
    } finally {
      await client.query('SELECT pg_advisory_unlock(84977210)');
    }
  } finally {
    client.release();
  }
}
