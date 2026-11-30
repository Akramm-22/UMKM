import { jwtSecret } from './config.js';
import { pool } from './db.js';
import { app } from './app.js';

try {
  jwtSecret();
  await pool.query('SELECT id FROM users LIMIT 0');
  const port = Number(process.env.PORT ?? 5000);
  app.listen(port, () => console.log(`PesanLokal API siap di port ${port}`));
} catch (error) {
  console.error('PesanLokal API gagal dimulai:', error.code === '42P01'
    ? 'Skema belum tersedia. Jalankan npm run db:push.'
    : error.code ?? error.message);
  process.exitCode = 1;
  await pool.end();
}
