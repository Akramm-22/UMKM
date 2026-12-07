import { jwtSecret } from './config.js';
import { pool } from './db.js';
import { app } from './app.js';
import { startAdminDigestScheduler } from './services/admin-digest.js';
import { ensureAdmin } from './services/adminAccount.js';

try {
  jwtSecret();
  await pool.query('SELECT email, email_verified_at, token_version FROM users LIMIT 0');
  await pool.query('SELECT id FROM platform_settings LIMIT 0');
  // admin dari ADMIN_* dibuat otomatis saat server menyala agar bisa langsung masuk tanpa langkah seeder terpisah
  if (process.env.ADMIN_EMAIL) {
    const seeded = await ensureAdmin(pool);
    if (seeded.status !== 'exists') console.log(`Akun admin ${seeded.status === 'created' ? 'dibuat' : 'diperbarui'}: ${seeded.email}`);
  }
  const { rows: [admins] } = await pool.query("SELECT count(*)::int AS n FROM users WHERE role = 'admin'");
  if (admins.n === 0) console.warn('Belum ada akun admin. Isi ADMIN_* di server/.env lalu jalankan npm run db:seed-admin.');
  const port = Number(process.env.PORT ?? 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT harus 1–65535.');
  const stopDigest = startAdminDigestScheduler();
  const server = app.listen(port, () => console.log(`PesanLokal API siap di port ${port}`));
  server.on('close', stopDigest);
} catch (error) {
  console.error('PesanLokal API gagal dimulai:', ['42P01', '42703'].includes(error.code)
    ? 'Skema belum tersedia. Jalankan npm run db:push.'
    : error.code === '28P01' ? 'Password PostgreSQL di DATABASE_URL (server/.env) salah.'
    : String(error.code ?? '').startsWith('ADMIN_SEED') ? error.message : error.code ?? error.message);
  process.exitCode = 1;
  await pool.end();
}
