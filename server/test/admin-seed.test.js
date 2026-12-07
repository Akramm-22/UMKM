import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import bcrypt from 'bcrypt';
import pg from 'pg';

test('admin seeder creates exactly one hashed, verified admin and is idempotent', { timeout: 30_000 }, async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database');
  const schema = `seed_${randomUUID().replaceAll('-', '')}`;
  const fixture = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await fixture.query(`CREATE SCHEMA ${schema}`);
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', `-csearch_path=${schema}`);
  process.env.DATABASE_URL = databaseUrl.href;
  process.env.JWT_SECRET ||= randomUUID() + randomUUID();
  const { pool } = await import('../src/db.js');
  const { migrateDatabase } = await import('../src/db/migrate.js');
  const { ensureAdmin } = await import('../src/services/adminAccount.js');
  t.after(async () => {
    await pool.end();
    await fixture.query(`DROP SCHEMA ${schema} CASCADE`);
    await fixture.end();
  });
  await migrateDatabase(pool, schema);

  const env = { ADMIN_NAME: 'Admin Uji', ADMIN_EMAIL: ' Admin@Example.TEST ', ADMIN_PHONE: '081299990000', ADMIN_PASSWORD: 'admin-password-2026' };
  await assert.rejects(ensureAdmin(pool, { ...env, ADMIN_PASSWORD: 'short1' }), { code: 'ADMIN_SEED_CONFIG' });
  await assert.rejects(ensureAdmin(pool, { ...env, ADMIN_EMAIL: '' }), { code: 'ADMIN_SEED_CONFIG' });

  const first = await ensureAdmin(pool, env);
  assert.equal(first.status, 'created');
  const repeated = await Promise.all([ensureAdmin(pool, env), ensureAdmin(pool, env)]);
  assert.deepEqual(repeated.map(r => r.status), ['exists', 'exists']);

  // .env is the source of truth: changed credentials update the single admin instead of adding one.
  const changed = await ensureAdmin(pool, { ...env, ADMIN_EMAIL: 'other@example.test', ADMIN_PASSWORD: 'admin-password-2027' });
  assert.equal(changed.status, 'updated');
  const { rows: [synced] } = await pool.query("SELECT email, password FROM users WHERE role = 'admin'");
  assert.equal(synced.email, 'other@example.test');
  assert.ok(await bcrypt.compare('admin-password-2027', synced.password));
  assert.equal((await ensureAdmin(pool, env)).status, 'updated');

  const { rows } = await pool.query("SELECT * FROM users WHERE role = 'admin'");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'admin@example.test');
  assert.ok(rows[0].email_verified_at);
  assert.notEqual(rows[0].password, env.ADMIN_PASSWORD);
  assert.ok(await bcrypt.compare(env.ADMIN_PASSWORD, rows[0].password));

  // A second admin is refused by the database even outside the seeder.
  await pool.query("INSERT INTO users (name, phone, password) VALUES ('Biasa', '081299990002', 'x')");
  await assert.rejects(pool.query("UPDATE users SET role = 'admin' WHERE phone = '081299990002'"), { code: '23505' });
});
