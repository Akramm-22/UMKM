import { createPool } from '../src/db/connection.js';
import { ensureAdmin } from '../src/services/adminAccount.js';

let pool;
try {
  pool = createPool(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL, 1);
  const result = await ensureAdmin(pool);
  console.log(result.status === 'created'
    ? `Akun admin dibuat (id ${result.id}, ${result.email}). Hapus ADMIN_PASSWORD dari .env bila tidak diperlukan lagi.`
    : `Akun admin sudah ada (id ${result.id}); tidak ada akun baru yang dibuat.`);
} catch (error) {
  console.error('Seeder admin gagal:', error.code === 'ADMIN_SEED_CONFIG' || error.code === 'ADMIN_SEED_CONFLICT'
    ? error.message
    : error.cause?.code ?? error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
