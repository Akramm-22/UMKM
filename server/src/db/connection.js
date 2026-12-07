import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import '../config.js';

export function createPool(connectionString = process.env.DATABASE_URL, max = 5) {
  if (!connectionString) throw new Error('Isi DATABASE_URL di server/.env.');

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL harus berupa URL PostgreSQL yang valid.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('DATABASE_URL harus berupa URL PostgreSQL yang valid.');
  }

  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const sslMode = url.searchParams.get('sslmode');
  // node-postgres otherwise lets SSL URL options override the explicit certificate settings.
  for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']) {
    url.searchParams.delete(key);
  }
  const tls = !local || (sslMode && sslMode !== 'disable');
  const ca = process.env.DATABASE_SSL_CA_FILE
    ? resolve(fileURLToPath(new URL('../..', import.meta.url)), process.env.DATABASE_SSL_CA_FILE)
    : null;
  const ssl = tls ? { rejectUnauthorized: true, ...(ca ? { ca: readFileSync(ca, 'utf8') } : {}) } : false;
  return new pg.Pool({ connectionString: url.href, ssl, max, connectionTimeoutMillis: 8_000 });
}
