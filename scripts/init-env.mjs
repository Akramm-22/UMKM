import { createEnv } from './env-files.mjs';

for (const directory of ['server', 'client']) {
  const created = await createEnv(
    new URL(`../${directory}/.env.example`, import.meta.url),
    new URL(`../${directory}/.env`, import.meta.url),
    { jwt: directory === 'server' },
  );
  console.log(`${directory}/.env ${created ? 'dibuat.' : 'sudah ada; isinya dipertahankan.'}`);
}
console.log('Isi DATABASE_URL dan SMTP di server/.env. Lihat SETUP.md untuk langkah berikutnya.');
