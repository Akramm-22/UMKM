import { createEnv } from '../../scripts/env-files.mjs';

const created = await createEnv(new URL('../.env.example', import.meta.url), new URL('../.env', import.meta.url), { jwt: true });
console.log(created ? 'server/.env dibuat. Isi DATABASE_URL dan SMTP sesuai README.' : 'server/.env sudah ada; isinya dipertahankan.');
