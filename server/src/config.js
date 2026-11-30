import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

export const envPath = fileURLToPath(new URL('../.env', import.meta.url));
config({ path: envPath, quiet: true });

export function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if ((secret?.length ?? 0) < 32) throw new Error('Atur JWT_SECRET dengan minimal 32 karakter.');
  return secret;
}
