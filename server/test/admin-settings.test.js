import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import pg from 'pg';

test('admin settings change real publication, moderation, reporting and visibility rules', { timeout: 30_000 }, async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database');
  const schema = `admin_test_${randomUUID().replaceAll('-', '')}`;
  const fixture = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await fixture.query(`CREATE SCHEMA ${schema}`);
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', `-csearch_path=${schema}`);
  process.env.DATABASE_URL = databaseUrl.href;
  process.env.JWT_SECRET = randomUUID() + randomUUID();

  const { pool } = await import('../src/db.js');
  const { migrateDatabase } = await import('../src/db/migrate.js');
  const { app } = await import('../src/app.js');
  let server;
  t.after(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
    await pool.end();
    await fixture.query(`DROP SCHEMA ${schema} CASCADE`);
    await fixture.end();
  });
  await migrateDatabase(pool, schema);
  const { rows: people } = await pool.query(
    `INSERT INTO users (name, phone, email, email_verified_at, password, role)
     SELECT 'Person ' || n, '08123400000' || n, 'person' || n || '@example.test', NOW(), 'not-used-in-this-test',
       CASE WHEN n = 1 THEN 'admin'::user_role ELSE 'user'::user_role END
     FROM generate_series(1, 6) AS n RETURNING id, role`
  );
  const tokens = people.map(person => jwt.sign({ id: person.id, role: person.role, version: 0 }, process.env.JWT_SECRET));
  const [admin, owner, buyer, reporter2, reporter3, newcomer] = tokens;
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, { method = 'GET', token, body } = {}) {
    const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(root + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }
  async function api(path, expected, options) {
    const result = await request(path, options);
    assert.equal(result.status, expected, `${options?.method ?? 'GET'} ${path}: ${JSON.stringify(result.data)}`);
    return result.data;
  }
  const settings = body => api('/admin/settings', 200, { method: 'PATCH', token: admin, body });
  const business = {
    name: 'Warung Uji Pengaturan', category: 'kuliner', subcategory: 'Warung',
    description: 'Warung lokal untuk memastikan aturan moderasi benar-benar diterapkan.',
    latitude: -7.978, longitude: 112.631,
    address_detail: { street: 'Jalan Uji Lokal', kelurahan: 'Klojen', kecamatan: 'Klojen', kota: 'Malang' },
    open_hours: { mon: '08.00–17.00' }, payments: ['cash'],
  };

  await api('/admin/settings', 401);
  await api('/admin/settings', 403, { token: owner });
  assert.equal((await api('/admin/settings', 200, { token: admin })).strict, true);
  await api('/admin/settings', 400, { method: 'PATCH', token: admin, body: { autoHide: 'true' } });
  await api('/admin/settings', 400, { method: 'PATCH', token: admin, body: { unknown: true } });
  await api('/admin/settings', 400, { method: 'PATCH', token: admin, body: { sla: 48 } });
  await api('/businesses', 400, { method: 'POST', token: owner, body: business });
  await settings({ strict: false, autoPub: true });
  await api('/businesses', 400, { method: 'POST', token: owner, body: { ...business, phone: 'invalid' } });
  const first = await api('/businesses', 201, { method: 'POST', token: owner, body: business });
  assert.equal(first.status, 'pending', 'Email verification alone cannot auto-publish a first business');
  await api(`/admin/businesses/${first.id}/status`, 200, {
    method: 'PATCH', token: admin, body: { status: 'approved', checks: { location: true }, reason_codes: [] },
  });
  const second = await api('/businesses', 201, { method: 'POST', token: owner, body: { ...business, name: 'Usaha Kedua Terpercaya' } });
  assert.equal(second.status, 'approved');
  const untrusted = await api('/businesses', 201, { method: 'POST', token: newcomer, body: { ...business, name: 'Usaha Pemilik Baru' } });
  assert.equal(untrusted.status, 'pending');
  const edited = await api(`/businesses/${second.id}`, 200, { method: 'PUT', token: owner, body: { ...business, name: 'Usaha Diperbarui' } });
  assert.equal(edited.status, 'pending', 'Editing a business still requires another review');

  const path = `/businesses/${first.id}`;
  await settings({ reviewMod: true });
  const review = await api(`${path}/reviews`, 201, { method: 'POST', token: buyer, body: { rating: 5, comment: 'Bagus' } });
  assert.equal(review.moderation_status, 'pending');
  assert.deepEqual(await api(`${path}/reviews`, 200), []);
  assert.equal((await api(path, 200)).rating, null);
  const pendingReview = (await api('/admin/reviews?status=pending', 200, { token: admin }))[0];
  assert.equal(pendingReview.id, review.id);
  await api(`/admin/reviews/${review.id}/status`, 403, { method: 'PATCH', token: buyer, body: { status: 'published' } });
  await api(`/admin/reviews/${review.id}/status`, 400, { method: 'PATCH', token: admin, body: { status: 'published' } });
  await api(`/admin/reviews/${review.id}/status`, 400, { method: 'PATCH', token: admin, body: { status: 'published', expected_created_at: '2026-02-30T12:00:00Z' } });
  await api(`/admin/reviews/${review.id}/status`, 200, {
    method: 'PATCH', token: admin, body: { status: 'published', expected_created_at: pendingReview.created_at },
  });
  assert.equal((await api(`${path}/reviews`, 200)).length, 1);
  assert.equal(Number((await api(path, 200)).rating), 5);
  const updatedReview = await api(`${path}/reviews`, 201, { method: 'POST', token: buyer, body: { rating: 1, comment: 'Diubah' } });
  assert.equal(updatedReview.id, review.id);
  assert.equal(updatedReview.moderation_status, 'pending', 'Editing a reviewed comment cannot bypass moderation');
  assert.equal((await api(path, 200)).reviews, 0);
  await api(`/admin/reviews/${review.id}/status`, 409, {
    method: 'PATCH', token: admin, body: { status: 'published', expected_created_at: pendingReview.created_at },
  });
  assert.equal((await api(path, 200)).reviews, 0, 'A stale admin decision cannot publish edited content');
  const currentReview = (await api('/admin/reviews?status=pending', 200, { token: admin }))[0];
  assert.notEqual(currentReview.created_at, pendingReview.created_at);
  await api(`/admin/reviews/${review.id}/status`, 200, {
    method: 'PATCH', token: admin, body: { status: 'published', expected_created_at: currentReview.created_at },
  });
  await api(`/admin/reviews/${review.id}/status`, 200, {
    method: 'PATCH', token: admin, body: { status: 'rejected', expected_created_at: currentReview.created_at, note: 'Konten melanggar' },
  });
  await settings({ reviewMod: false });
  assert.deepEqual(await api(`${path}/reviews`, 200), [], 'Disabling moderation does not publish rejected reviews');
  assert.equal((await api(`${path}/reviews`, 201, { method: 'POST', token: buyer, body: { rating: 4 } })).moderation_status, 'published');
  await api(`${path}/reviews/mine`, 204, { method: 'DELETE', token: buyer });

  await settings({ autoHide: true });
  await api(`/favorites/${first.id}`, 204, { method: 'PUT', token: buyer });
  const duplicateResults = await Promise.all([1, 2].map(() => request(`${path}/reports`, {
    method: 'POST', token: buyer, body: { reason: 'wrong_info' },
  })));
  assert.deepEqual(duplicateResults.map(item => item.status).sort(), [201, 409]);
  const report = duplicateResults.find(item => item.status === 201).data;
  await api(`${path}/reports`, 201, { method: 'POST', token: reporter2, body: { reason: 'wrong_location' } });
  await api(path, 200);
  await api(`${path}/reports`, 201, { method: 'POST', token: reporter3, body: { reason: 'not_found' } });
  await api(path, 404);
  assert.deepEqual(await api('/businesses?lat=-7.978&lng=112.631&radius=3', 200), []);
  assert.deepEqual(await api('/favorites', 200, { token: buyer }), []);
  assert.equal((await api('/businesses/mine', 200, { token: owner })).find(item => item.id === first.id).auto_hidden, true);
  await settings({ autoHide: false });
  await api(path, 200);
  await settings({ autoHide: true });
  await api(path, 404);
  await api(`/admin/reports/${report.id}`, 200, { method: 'PATCH', token: admin, body: { status: 'dismissed', note: 'Data diperiksa' } });
  await api(path, 200);
  await api(`/admin/businesses/${first.id}/visibility`, 200, { method: 'PATCH', token: admin, body: { suspended: true } });
  await settings({ autoHide: false });
  // Turning off automatic hiding never restores an admin suspension.
  await api(path, 404);
  await api(`/admin/businesses/${first.id}/visibility`, 200, { method: 'PATCH', token: admin, body: { suspended: false } });
  await api(path, 200);

  const participants = await api('/admin/users?q=person2@example.test', 200, { token: admin });
  assert.deepEqual(participants.map(item => item.id), [people[1].id]);
  assert.equal(Object.hasOwn(participants[0], 'password'), false);
  const activity = await api('/admin/activity', 200, { token: admin });
  assert.ok(activity.some(item => item.action === 'business.approved' && item.detail.checks.location === true));
  assert.ok(activity.some(item => item.action === 'review.published'));
  assert.ok(activity.some(item => item.action === 'report.dismissed'));
  assert.ok(activity.some(item => item.action === 'settings.updated'));
  assert.equal((await api('/admin/overview', 200, { token: admin })).source, 'database');
});
