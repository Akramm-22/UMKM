import { app } from './app.js';
import { migrate, pool } from './db.js';

if (!process.env.DATABASE_URL || (process.env.JWT_SECRET?.length ?? 0) < 32) {
  console.error('Atur DATABASE_URL dan JWT_SECRET dengan minimal 32 karakter.');
  process.exitCode = 1;
} else {
  try {
    await migrate();
    const port = Number(process.env.PORT ?? 5000);
    app.listen(port, () => console.log(`PesanLokal API siap di port ${port}`));
  } catch (error) {
    console.error('Database gagal disiapkan:', error.message);
    process.exitCode = 1;
    await pool.end();
  }
}
