import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import pg from 'pg';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { SMTPServer } from 'smtp-server';

test('profiles protect identity fields and admin notifications/digests are persisted and scoped', { timeout: 25_000 }, async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database');
  const schema = `profile_${randomUUID().replaceAll('-', '')}`;
  const fixture = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await fixture.query(`CREATE SCHEMA ${schema}`);
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', `-csearch_path=${schema}`);
  process.env.DATABASE_URL = databaseUrl.href;
  process.env.JWT_SECRET = randomUUID() + randomUUID();
  process.env.NODE_ENV = 'test';
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_SECURE = 'false';
  process.env.SMTP_FROM = 'PesanLokal <noreply@example.test>';
  process.env.ADMIN_DIGEST_ENABLED = 'false';
  process.env.ADMIN_DIGEST_TIMEZONE = 'Asia/Jakarta';
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  const inbox = [];
  const smtp = new SMTPServer({
    secure: false, authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'], logger: false,
    onData(stream, session, callback) {
      let raw = '';
      stream.on('data', chunk => { raw += chunk.toString(); });
      stream.on('end', () => { inbox.push({ to: session.envelope.rcptTo[0].address, raw }); callback(); });
    },
  });
  smtp.listen(0, '127.0.0.1');
  await once(smtp.server, 'listening');
  process.env.SMTP_PORT = String(smtp.server.address().port);
  const { pool } = await import('../src/db.js');
  const { migrateDatabase } = await import('../src/db/migrate.js');
  const { app } = await import('../src/app.js');
  const { sendDailyAdminDigests, startAdminDigestScheduler } = await import('../src/services/admin-digest.js');
  let server;
  t.after(async () => {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    await new Promise(resolve => smtp.close(resolve));
    await pool.end();
    await fixture.query(`DROP SCHEMA ${schema} CASCADE`);
    await fixture.end();
  });
  await migrateDatabase(pool, schema);
  const password = 'profile-test-password-152';
  const hash = await bcrypt.hash(password, 10);
  const { rows: people } = await pool.query(
    `INSERT INTO users (name, phone, password, email, email_verified_at, role)
     SELECT 'Person ' || n, '08123400000' || n, $1, 'person' || n || '@example.test',
       CASE WHEN n < 4 THEN NOW() ELSE NULL END,
       CASE WHEN n = 1 THEN 'admin'::user_role ELSE 'user'::user_role END
     FROM generate_series(1, 4) n RETURNING *`, [hash]
  );
  const [admin, other, user] = people.map(person => jwt.sign({ id: person.id, version: 0 }, process.env.JWT_SECRET));
  const { rows: [business] } = await pool.query(
    `INSERT INTO businesses (owner_id, name, category, latitude, longitude)
     VALUES ($1, 'Warung Uji', 'kuliner', -7.978, 112.631) RETURNING id`, [people[2].id]
  );
  await pool.query("INSERT INTO reports (business_id, user_id, reason) VALUES ($1, $2, 'wrong_info')", [business.id, people[2].id]);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = `http://127.0.0.1:${server.address().port}/api`;
  async function api(path, expected, { method = 'GET', token, body } = {}) {
    const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(root + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }

  await api('/auth/me', 401, { method: 'PATCH', body: { name: 'No session' } });
  await api('/auth/me', 400, { method: 'PATCH', token: user, body: { role: 'admin' } });
  await api('/auth/me', 400, { method: 'PATCH', token: user, body: { email: 'stolen@example.test' } });
  await api('/auth/me', 400, { method: 'PATCH', token: user, body: { name: '  ' } });
  const updated = await api('/auth/me', 200, { method: 'PATCH', token: user, body: { name: ' Nama Baru ', account_type: 'pelaku' } });
  assert.equal(updated.name, 'Nama Baru');
  assert.equal(updated.id, people[2].id);
  assert.equal(updated.role, 'user');
  assert.equal(updated.password, undefined);
  assert.equal(updated.token_version, undefined);
  assert.equal(updated.email_verified, true);
  await api('/auth/me', 400, { method: 'PATCH', token: user, body: { phone: '081234999999' } });
  await api('/auth/me', 409, { method: 'PATCH', token: user, body: { phone: people[0].phone, current_password: password } });
  await api('/auth/me', 200, { method: 'PATCH', token: user, body: { phone: '081234999999', current_password: password } });
  await api('/auth/login', 200, { method: 'POST', body: { phone: '081234999999', password } });
  assert.equal((await api('/auth/me', 200, { token: admin })).name, 'Person 1', 'Changing a profile never updates another account');

  await api('/admin/notifications', 401);
  await api('/admin/notifications', 403, { token: user });
  await api('/admin/notifications?limit=5000', 400, { token: admin });
  let notifications = await api('/admin/notifications?limit=1', 200, { token: admin });
  assert.equal(notifications.items.length, 1);
  assert.equal(notifications.items[0].type, 'report');
  assert.equal(notifications.total, 2);
  assert.equal(notifications.unread_count, 2, 'Unread count covers all events, not only the requested page');
  const key = notifications.items[0].key;
  await api(`/admin/notifications/${key}`, 204, { method: 'PATCH', token: admin, body: { read: true } });
  notifications = await api('/admin/notifications', 200, { token: admin });
  assert.equal(notifications.unread_count, 1);
  await api('/admin/notifications', 403, { token: other });
  await assert.rejects(
    pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [people[1].id]),
    error => error.code === '23505',
    'The database refuses a second administrator',
  );
  await api('/admin/notifications/report:99999', 404, { method: 'PATCH', token: admin, body: { read: true } });
  await api(`/admin/notifications/${key}`, 204, { method: 'PATCH', token: admin, body: { read: false } });
  assert.equal((await api('/admin/notifications', 200, { token: admin })).unread_count, 2);
  await api('/admin/settings', 200, { method: 'PATCH', token: admin, body: { notifNew: false } });
  assert.deepEqual((await api('/admin/notifications', 200, { token: admin })).items.map(item => item.type), ['report']);
  await api('/admin/settings', 200, { method: 'PATCH', token: admin, body: { notifReport: false } });
  assert.equal((await api('/admin/notifications', 200, { token: admin })).total, 0);

  const stop = startAdminDigestScheduler();
  stop();
  assert.equal(inbox.length, 0, 'Automatic email is opt-in');
  const now = new Date('2026-12-02T01:00:00Z');
  const sent = await sendDailyAdminDigests({ now });
  assert.equal(sent.sent, 1);
  assert.equal(sent.failed, 0);
  assert.deepEqual(inbox.map(item => item.to), ['person1@example.test']);
  assert.match(inbox[0].raw, /Usaha menunggu verifikasi: 1/);
  assert.equal((await sendDailyAdminDigests({ now })).sent, 0, 'Restart/repeated job does not duplicate a successful daily digest');
  assert.equal(inbox.length, 1);
  await api('/admin/settings', 200, { method: 'PATCH', token: admin, body: { email: false } });
  assert.equal((await sendDailyAdminDigests({ now: new Date('2026-12-03T01:00:00Z') })).reason, 'disabled_in_settings');
  assert.equal(inbox.length, 1);
});
