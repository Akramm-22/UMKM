import bcrypt from 'bcrypt';
import { PHONE_PATTERN, normalizeEmail, validEmail } from '../validators/account.js';

const SEED_LOCK = 84977211;

export function adminSeedConfig(env = process.env) {
  const name = env.ADMIN_NAME?.trim() || 'Administrator PesanLokal';
  const email = normalizeEmail(env.ADMIN_EMAIL);
  const phone = env.ADMIN_PHONE?.trim() || '081299990000';
  const password = env.ADMIN_PASSWORD ?? '';
  const problems = [];
  if (!validEmail(email)) problems.push('ADMIN_EMAIL harus email yang valid');
  if (!PHONE_PATTERN.test(phone)) problems.push('ADMIN_PHONE harus nomor HP Indonesia (08…/628…)');
  if (name.length > 100) problems.push('ADMIN_NAME maksimal 100 karakter');
  // Admin memegang seluruh moderasi, jadi standarnya lebih ketat dari password pengguna biasa.
  if (password.length < 12 || Buffer.byteLength(password) > 72 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
    problems.push('ADMIN_PASSWORD minimal 12 karakter, memuat huruf dan angka, maksimal 72 byte');
  }
  if (problems.length) throw Object.assign(new Error(problems.join('; ')), { code: 'ADMIN_SEED_CONFIG' });
  return { name, email, phone, password };
}

// Idempoten: ADMIN_* di .env adalah sumber kebenaran; admin yang sudah ada diselaraskan email & password-nya.
export async function ensureAdmin(pool, env = process.env) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SEED_LOCK]);
    const { rows: [existing] } = await client.query("SELECT id, email, password FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
    if (existing && !env.ADMIN_PASSWORD) {
      await client.query('COMMIT');
      return { status: 'exists', id: existing.id, email: existing.email };
    }
    const config = adminSeedConfig(env);
    if (existing) {
      if (existing.email !== config.email) {
        const { rows: [taken] } = await client.query('SELECT id FROM users WHERE email = $1 AND id <> $2', [config.email, existing.id]);
        if (taken) throw Object.assign(new Error('ADMIN_EMAIL sudah dipakai akun lain. Gunakan email khusus admin.'), { code: 'ADMIN_SEED_CONFLICT' });
      }
      const same = await bcrypt.compare(config.password, existing.password);
      const hash = same ? existing.password : await bcrypt.hash(config.password, 12);
      await client.query(
        `UPDATE users SET email = $2, password = $3, email_verified_at = COALESCE(email_verified_at, NOW()), suspended_at = NULL,
           token_version = token_version + CASE WHEN $4 THEN 0 ELSE 1 END
         WHERE id = $1`,
        [existing.id, config.email, hash, same && existing.email === config.email],
      );
      await client.query('COMMIT');
      return { status: same && existing.email === config.email ? 'exists' : 'updated', id: existing.id, email: config.email };
    }
    const { rows: [taken] } = await client.query('SELECT id FROM users WHERE email = $1 OR phone = $2', [config.email, config.phone]);
    if (taken) {
      throw Object.assign(new Error('ADMIN_EMAIL atau ADMIN_PHONE sudah dipakai akun lain. Gunakan identitas khusus admin.'), { code: 'ADMIN_SEED_CONFLICT' });
    }
    const hash = await bcrypt.hash(config.password, 12);
    // Email admin berasal dari konfigurasi operator yang tepercaya, sehingga ditandai terverifikasi saat dibuat.
    const { rows: [created] } = await client.query(
      `INSERT INTO users (name, phone, email, password, role, email_verified_at)
       VALUES ($1, $2, $3, $4, 'admin', NOW()) RETURNING id, email`,
      [config.name, config.phone, config.email, hash],
    );
    await client.query('COMMIT');
    return { status: 'created', id: created.id, email: created.email };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
