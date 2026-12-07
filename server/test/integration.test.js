import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import bcrypt from 'bcrypt';

test('PesanLokal core workflows use PostgreSQL across roles', { timeout: 25_000 }, async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database');
  const schema = `test_${randomUUID().replaceAll('-', '')}`;
  const fixture = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await fixture.query(`CREATE SCHEMA ${schema}`);
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', `-csearch_path=${schema}`);
  process.env.DATABASE_URL = databaseUrl.href;
  process.env.JWT_SECRET = randomUUID() + randomUUID();

  const { pool } = await import('../src/db.js');
  const { migrateDatabase } = await import('../src/db/migrate.js');
  const { app } = await import('../src/app.js');
  t.after(async () => {
    await pool.end();
    await fixture.query(`DROP SCHEMA ${schema} CASCADE`);
    await fixture.end();
  });
  // Upgrade an existing installation, then re-run the journalled migrations safely.
  const baseline = await readFile(new URL('../drizzle/0000_baseline.sql', import.meta.url), 'utf8');
  await pool.query(baseline);
  const password = 'test-password-913';
  const hash = await bcrypt.hash(password, 10);
  await pool.query('INSERT INTO users (name, phone, password) VALUES ($1, $2, $3)', ['Legacy owner', '081234000001', hash]);
  await migrateDatabase(pool, schema);
  await migrateDatabase(pool, schema);
  const { rows: securedTables } = await pool.query(
    `SELECT relname FROM pg_class WHERE relnamespace = current_schema()::regnamespace
      AND relrowsecurity ORDER BY relname`
  );
  assert.deepEqual(securedTables.map(row => row.relname), [
    'admin_activity', 'admin_digest_deliveries', 'admin_notification_reads', 'business_metrics', 'businesses',
    'email_verifications', 'favorites', 'platform_settings', 'reports', 'reviews', 'users',
  ]);
  const { rows: [journal] } = await pool.query('SELECT COUNT(*)::int AS count FROM __drizzle_migrations');
  assert.equal(journal.count, 3);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); });
  const root = `http://127.0.0.1:${server.address().port}/api`;

  async function api(path, expected, { method = 'GET', token, body } = {}) {
    const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(root + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }

  const fixtureAccount = async (name, phone) => {
    await pool.query('INSERT INTO users (name, phone, password) VALUES ($1, $2, $3)', [name, phone, hash]);
    return api('/auth/login', 200, { method: 'POST', body: { phone, password } });
  };
  await api('/health', 200);
  const owner = await api('/auth/login', 200, { method: 'POST', body: { phone: '081234000001', password } });
  assert.equal(owner.user.name, 'Legacy owner', 'Migration preserves existing account data and login');
  await api('/auth/register', 409, { method: 'POST', body: { name: 'Duplikat', phone: '081234000001', email: 'duplicate@example.test', password } });
  const buyer = await fixtureAccount('Buyer', '081234000002');
  const operator = await fixtureAccount('Operator', '081234000003');
  await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [operator.user.id]);

  const business = {
    name: 'Warung Rawon Lokal', category: 'kuliner', subcategory: 'Warung',
    description: 'Rawon lokal dengan pilihan lauk khas Jawa Timur.',
    latitude: -7.978, longitude: 112.631, phone: '081234987654',
    address_detail: { street: 'Jalan Lokal', kelurahan: 'Klojen', kecamatan: 'Klojen', kota: 'Malang' },
    open_hours: { mon: '08.00–17.00' }, payments: ['cash'],
    photos: { front: 'https://example.test/front.jpg', interior: 'https://example.test/interior.jpg' },
    owner_id_doc: 'data:image/png;base64,YQ==',
  };

  const unverified = await api('/businesses', 403, { method: 'POST', token: owner.token, body: business });
  assert.equal(unverified.code, 'EMAIL_NOT_VERIFIED', 'Business registration requires a verified email');
  await pool.query("UPDATE users SET email = 'legacy.owner@example.test', email_verified_at = NOW() WHERE id = $1", [owner.user.id]);
  const created = await api('/businesses', 201, { method: 'POST', token: owner.token, body: business });
  const path = `/businesses/${created.id}`;
  const statusPath = `/admin${path}/status`;
  assert.equal(created.status, 'pending');
  assert.equal((await api('/auth/me', 200, { token: owner.token })).landing, '/');
  await api(path, 404);
  await api(`${path}/reviews`, 404, { method: 'POST', token: buyer.token, body: { rating: 5 } });
  await api(`/favorites/${created.id}`, 404, { method: 'PUT', token: buyer.token });
  await api(statusPath, 403, { method: 'PATCH', token: owner.token, body: { status: 'approved' } });
  await api(statusPath, 200, { method: 'PATCH', token: operator.token, body: { status: 'approved' } });
  await api(statusPath, 409, { method: 'PATCH', token: operator.token, body: { status: 'approved' } });

  const detail = await api(path, 200);
  assert.equal(detail.name, business.name);
  assert.equal(Object.hasOwn(detail, 'owner_id_doc'), false);
  const near = await api('/businesses?lat=-7.978&lng=112.631&radius=3', 200);
  assert.deepEqual(near.map(b => b.id), [created.id]);
  await api('/businesses?lat=91&lng=0', 400);
  await api('/businesses/2147483648', 400);

  const favoritePath = `/favorites/${created.id}`;
  await api(favoritePath, 204, { method: 'PUT', token: buyer.token });
  await api(favoritePath, 204, { method: 'PUT', token: buyer.token });
  assert.equal((await api('/favorites', 200, { token: buyer.token })).length, 1);
  assert.deepEqual(await api('/favorites', 200, { token: owner.token }), []);
  await api(favoritePath, 204, { method: 'DELETE', token: buyer.token });

  await api(`${path}/reviews`, 201, { method: 'POST', token: buyer.token, body: { rating: 4 } });
  await api(`${path}/reviews`, 201, { method: 'POST', token: buyer.token, body: { rating: 5 } });
  assert.deepEqual((await api(`${path}/reviews`, 200)).map(r => r.rating), [5]);

  await api(`${path}/metrics`, 204, { method: 'POST', body: { kind: 'view' } });
  await api(`${path}/metrics`, 204, { method: 'POST', body: { kind: 'contact' } });
  const matches = await api('/businesses/search?q=Warung+Rawon&lat=-7.978&lng=112.631', 200);
  assert.deepEqual(matches.results.map(r => r.id), [created.id]);
  await api(`${path}/ops`, 404, { method: 'PATCH', token: buyer.token, body: { promo: 'Salah' } });
  await api(`${path}/ops`, 200, { method: 'PATCH', token: owner.token, body: {
    promo: 'Diskon akhir pekan', promo_until: new Date(Date.now() + 86_400_000).toISOString(),
  } });
  await api(`${path}/ops`, 200, { method: 'PATCH', token: owner.token, body: { is_open: false } });
  const [own] = await api('/businesses/mine', 200, { token: owner.token });
  assert.deepEqual(own.metrics, { views: 1, search: 1, contacts: 1 });
  assert.equal(own.promo, 'Diskon akhir pekan');
  assert.deepEqual(own.photos, { front: business.photos.front, interior: business.photos.interior, products: [] });
  assert.equal(own.is_open, false);
  await pool.query('UPDATE businesses SET promo_until = NOW() - INTERVAL \'1 day\' WHERE id = $1', [created.id]);
  assert.equal((await api(path, 200)).promo, null);

  const report = await api(`${path}/reports`, 201, { method: 'POST', token: buyer.token, body: { reason: 'wrong_info' } });
  const command = await api('/admin/businesses', 200, { token: operator.token });
  assert.equal(command[0].status, 'reported');
  assert.equal(Object.hasOwn(command[0], 'owner_id_doc'), false);
  assert.equal((await api('/admin/overview', 200, { token: operator.token })).source, 'database');
  assert.equal((await api('/admin/reviews', 200, { token: operator.token }))[0].rating, 5);
  await api(`/admin/reports/${report.id}`, 200, { method: 'PATCH', token: operator.token, body: { status: 'resolved', suspend: true } });
  await api(path, 404);
  assert.equal((await api('/admin/reports?status=all', 200, { token: operator.token }))[0].status, 'resolved');
  await api(`/admin${path}/visibility`, 200, { method: 'PATCH', token: operator.token, body: { suspended: false } });
  await api(path, 200);

  await api(`/admin/users/${buyer.user.id}/status`, 200, { method: 'PATCH', token: operator.token, body: { suspended: true } });
  await api('/favorites', 403, { token: buyer.token });
  await api('/auth/login', 403, { method: 'POST', body: { phone: buyer.user.phone, password } });
  await api(`/admin/users/${buyer.user.id}/status`, 200, { method: 'PATCH', token: operator.token, body: { suspended: false } });
  await api('/favorites', 401, { token: buyer.token });
  const restored = await api('/auth/login', 200, { method: 'POST', body: { phone: buyer.user.phone, password } });
  await api('/favorites', 200, { token: restored.token });
});
