import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { SMTPServer } from 'smtp-server';

test('email OTP uses SMTP, expires, limits guesses, consumes once, and revokes sessions', { timeout: 40_000 }, async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database');
  const schema = `auth_${randomUUID().replaceAll('-', '')}`;
  const fixture = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  await fixture.query(`CREATE SCHEMA ${schema}`);
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', `-csearch_path=${schema}`);
  process.env.DATABASE_URL = databaseUrl.href;
  process.env.JWT_SECRET = randomUUID() + randomUUID();
  process.env.OTP_SECRET = randomUUID() + randomUUID();
  process.env.OTP_TTL_SECONDS = '600';
  process.env.OTP_RESEND_SECONDS = '60';
  process.env.OTP_MAX_ATTEMPTS = '5';
  process.env.NODE_ENV = 'test';
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_SECURE = 'false';
  process.env.SMTP_FROM = 'PesanLokal <noreply@example.test>';
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  const inbox = [];
  let rejectEmail = '';
  const smtp = new SMTPServer({
    secure: false, authOptional: true, disabledCommands: ['STARTTLS', 'AUTH'], logger: false,
    onRcptTo(address, _session, callback) {
      if (address.address === rejectEmail) return callback(new Error('Test recipient rejected'));
      callback();
    },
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
  const { checkEmailTransport } = await import('../src/services/email.js');
  let server;
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => smtp.close(resolve));
    await pool.end();
    await fixture.query(`DROP SCHEMA ${schema} CASCADE`);
    await fixture.end();
  });
  await migrateDatabase(pool, schema);
  assert.equal(await checkEmailTransport(), true);
  assert.equal(inbox.length, 0, 'SMTP verification does not send a message');
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = `http://127.0.0.1:${server.address().port}/api`;
  async function api(path, expected, { method = 'POST', token, body } = {}) {
    const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(root + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }
  function codeFor(email) {
    const mail = inbox.findLast(item => item.to === email);
    assert.ok(mail, `Actual SMTP delivery missing for ${email}`);
    const code = mail.raw.match(/Kode verifikasi PesanLokal: (\d{6})/)?.[1];
    assert.ok(code, 'Received message contains a six-digit OTP');
    return code;
  }
  const email = 'owner@example.test';
  const phone = '081234000001';
  const password = 'test-password-913';
  const pending = await api('/auth/register', 201, { body: { name: 'Owner', phone, email: ' OWNER@EXAMPLE.TEST ', password, account_type: 'pelaku', role: 'admin' } });
  assert.equal(pending.verification_required, true);
  assert.equal(pending.email, email);
  assert.equal(pending.token, undefined);
  const originalCode = codeFor(email);
  const { rows: [user] } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
  assert.equal(user.role, 'user', 'Self registration cannot choose an admin role');
  assert.equal(user.email_verified_at, null);
  assert.notEqual(user.password, password);
  const { rows: [challenge] } = await pool.query('SELECT * FROM email_verifications WHERE user_id=$1', [user.id]);
  assert.match(challenge.code_hash, /^[0-9a-f]{64}$/);
  assert.notEqual(challenge.code_hash, originalCode);
  const unverified = await api('/auth/login', 403, { body: { phone, password } });
  assert.equal(unverified.code, 'EMAIL_NOT_VERIFIED');
  assert.equal(unverified.email, email);
  assert.equal((await api('/auth/login', 401, { body: { phone, password: 'wrong-password' } })).email, undefined);
  const forgedSession = jwt.sign({ id: user.id, role: 'admin' }, process.env.JWT_SECRET);
  await api('/favorites', 403, { method: 'GET', token: forgedSession });
  const cooldown = await api('/auth/resend-otp', 429, { body: { email } });
  assert.equal(cooldown.code, 'OTP_COOLDOWN');
  assert.ok(cooldown.retry_after > 0);
  assert.equal(inbox.length, 1);

  const wrongCode = originalCode === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) {
    const response = await api('/auth/verify-otp', i === 4 ? 429 : 400, { body: { email, otp: wrongCode } });
    assert.equal(response.code, i === 4 ? 'OTP_ATTEMPTS_EXCEEDED' : 'OTP_INVALID');
  }
  await api('/auth/verify-otp', 429, { body: { email, otp: originalCode } });
  await pool.query("UPDATE email_verifications SET resend_available_at = NOW() - INTERVAL '1 second' WHERE user_id=$1", [user.id]);
  await api('/auth/resend-otp', 202, { body: { email } });
  const resentCode = codeFor(email);
  const { rows: [resent] } = await pool.query('SELECT * FROM email_verifications WHERE user_id=$1', [user.id]);
  assert.equal(resent.attempts, 0);
  assert.notEqual(resentCode, originalCode, 'Resending rotates the code');
  await api('/auth/verify-otp', 400, { body: { email, otp: originalCode } });
  await pool.query("UPDATE email_verifications SET expires_at = NOW() - INTERVAL '1 second' WHERE user_id=$1", [user.id]);
  assert.equal((await api('/auth/verify-otp', 400, { body: { email, otp: resentCode } })).code, 'OTP_EXPIRED');
  await pool.query("UPDATE email_verifications SET expires_at = NOW() + INTERVAL '10 minutes' WHERE user_id=$1", [user.id]);

  const concurrent = await Promise.all([1, 2].map(() => fetch(root + '/auth/verify-otp', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, otp: resentCode }),
  })));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [200, 400], 'Concurrent OTP submissions consume the code once');
  const session = await concurrent.find(r => r.status === 200).json();
  assert.ok(session.token);
  assert.equal(session.user.email_verified, true);
  assert.equal(session.user.landing, '/usaha');
  assert.equal(session.user.password, undefined);
  await api('/auth/verify-otp', 400, { body: { email, otp: resentCode } });
  await api('/auth/me', 200, { method: 'GET', token: session.token });
  await api('/admin/users', 403, { method: 'GET', token: session.token });
  await api('/auth/login', 200, { body: { email: email.toUpperCase(), password } });
  await api('/auth/register', 409, { body: { name: 'Duplicate', phone, email, password } });

  const failedEmail = 'retry@example.test';
  rejectEmail = failedEmail;
  const failed = await api('/auth/register', 503, { body: { name: 'Retry', phone: '081234000003', email: failedEmail, password } });
  assert.equal(failed.code, 'EMAIL_DELIVERY_FAILED');
  assert.equal(failed.token, undefined);
  assert.equal(failed.verification_required, true);
  assert.equal((await pool.query('SELECT COUNT(*)::int AS count FROM email_verifications WHERE email=$1', [failedEmail])).rows[0].count, 0);
  rejectEmail = '';
  await api('/auth/resend-otp', 202, { body: { email: failedEmail } });
  const retryCode = codeFor(failedEmail);
  await pool.query("UPDATE email_verifications SET resend_available_at=NOW()-INTERVAL '1 second' WHERE email=$1", [failedEmail]);
  rejectEmail = failedEmail;
  await api('/auth/resend-otp', 503, { body: { email: failedEmail } });
  rejectEmail = '';
  await api('/auth/verify-otp', 200, { body: { email: failedEmail, otp: retryCode } });

  const changedEmail = 'new-owner@example.test';
  await api('/auth/change-email', 401, { token: session.token, body: { email: changedEmail, current_password: 'incorrect' } });
  rejectEmail = changedEmail;
  const changeFailed = await api('/auth/change-email', 503, { token: session.token, body: { email: changedEmail, current_password: password } });
  assert.equal(changeFailed.verification_required, false, 'A rolled-back email change must not claim a pending new address');
  assert.equal(changeFailed.retry_action, 'change-email');
  rejectEmail = '';
  await api('/auth/change-email', 202, { token: session.token, body: { email: changedEmail, current_password: password } });
  await api('/auth/register', 409, { body: { name: 'Reservation conflict', phone: '081234000005', email: changedEmail, password } });
  assert.equal((await pool.query('SELECT COUNT(*)::int AS count FROM users WHERE email=$1', [changedEmail])).rows[0].count, 0,
    'Signup cannot steal a pending email-change reservation');
  assert.equal((await api('/auth/me', 200, { method: 'GET', token: session.token })).email, email, 'Original address remains until verified');
  const changed = await api('/auth/verify-otp', 200, { body: { email: changedEmail, otp: codeFor(changedEmail) } });
  assert.equal(changed.user.email, changedEmail);
  await api('/auth/me', 401, { method: 'GET', token: session.token });
  await api('/auth/me', 200, { method: 'GET', token: changed.token });

  const nextPassword = 'next-password-884';
  await api('/auth/password', 401, { method: 'PATCH', token: changed.token, body: { current_password: 'wrong-password', password: nextPassword } });
  const updated = await api('/auth/password', 200, { method: 'PATCH', token: changed.token, body: { current_password: password, password: nextPassword } });
  await api('/auth/me', 401, { method: 'GET', token: changed.token });
  await api('/auth/login', 401, { body: { phone, password } });
  await api('/auth/login', 200, { body: { phone, password: nextPassword } });
  const logouts = await Promise.all([1, 2].map(() => fetch(root + '/auth/logout', {
    method: 'POST', headers: { Authorization: `Bearer ${updated.token}` },
  })));
  assert.deepEqual(logouts.map(response => response.status).sort(), [204, 401], 'Only one concurrent logout can consume the current session version');
  await api('/auth/me', 401, { method: 'GET', token: updated.token });

  const legacyPassword = await bcrypt.hash(password, 10);
  await pool.query('INSERT INTO users (name,phone,password) VALUES ($1,$2,$3)', ['Legacy user', '081234000004', legacyPassword]);
  const legacy = await api('/auth/login', 200, { body: { phone: '081234000004', password } });
  assert.equal(legacy.user.email, null);
  await api('/auth/change-email', 202, { token: legacy.token, body: { email: 'legacy@example.test', current_password: password } });
  const enrolled = await api('/auth/verify-otp', 200, { body: { email: 'legacy@example.test', otp: codeFor('legacy@example.test') } });
  assert.equal(enrolled.user.email_verified, true);
  await api('/auth/me', 401, { method: 'GET', token: legacy.token });

  const typoPhone = '081234000006';
  const typoEmail = 'typo@example.test';
  const correctEmail = 'corrected@example.test';
  await api('/auth/register', 201, { body: { name: 'Original pending name', phone: typoPhone, email: typoEmail, password } });
  const typoCode = codeFor(typoEmail);
  const { rows: [beforeRecovery] } = await pool.query('SELECT * FROM users WHERE phone=$1', [typoPhone]);
  await api('/auth/register', 409, { body: { name: 'Attacker', phone: typoPhone, email: correctEmail, password: 'different-password' } });
  assert.equal((await pool.query('SELECT email FROM users WHERE id=$1', [beforeRecovery.id])).rows[0].email, typoEmail);
  await api('/auth/register', 429, { body: { name: 'New form name', phone: typoPhone, email: correctEmail, password } });
  await pool.query("UPDATE email_verifications SET resend_available_at=NOW()-INTERVAL '1 second' WHERE user_id=$1", [beforeRecovery.id]);
  const recovery = await api('/auth/register', 201, { body: { name: 'New form name', phone: typoPhone, email: correctEmail, password, account_type: 'pelaku' } });
  assert.equal(recovery.verification_required, true);
  assert.equal(recovery.token, undefined);
  const { rows: [afterRecovery] } = await pool.query('SELECT * FROM users WHERE id=$1', [beforeRecovery.id]);
  assert.equal(afterRecovery.email, correctEmail);
  assert.equal(afterRecovery.password, beforeRecovery.password, 'Pending recovery never replaces credentials');
  assert.equal(afterRecovery.name, beforeRecovery.name);
  assert.equal(afterRecovery.account_type, beforeRecovery.account_type);
  await api('/auth/verify-otp', 400, { body: { email: typoEmail, otp: typoCode } });
  const corrected = await api('/auth/verify-otp', 200, { body: { email: correctEmail, otp: codeFor(correctEmail) } });
  assert.equal(corrected.user.id, beforeRecovery.id);
});
