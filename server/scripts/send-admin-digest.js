import { sendDailyAdminDigests } from '../src/services/admin-digest.js';
import { pool } from '../src/db.js';

try {
  const result = await sendDailyAdminDigests();
  console.log(JSON.stringify(result));
  if (result.failed) process.exitCode = 1;
} catch (error) {
  console.error('Ringkasan admin gagal:', error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
