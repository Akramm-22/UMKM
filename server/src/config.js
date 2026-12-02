import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

export const envPath = fileURLToPath(new URL('../.env', import.meta.url));
config({ path: envPath, quiet: true });

export function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if ((secret?.length ?? 0) < 32) throw new Error('Atur JWT_SECRET dengan minimal 32 karakter.');
  return secret;
}

function integerSetting(name, fallback, minimum, maximum) {
  const value = process.env[name] === undefined || process.env[name] === '' ? fallback : Number(process.env[name]);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} harus bilangan bulat antara ${minimum} dan ${maximum}.`);
  }
  return value;
}

export function otpConfig() {
  const secret = process.env.OTP_SECRET || jwtSecret();
  if (secret.length < 32) throw new Error('OTP_SECRET harus minimal 32 karakter.');
  return {
    secret,
    ttlSeconds: integerSetting('OTP_TTL_SECONDS', 600, 60, 3600),
    resendSeconds: integerSetting('OTP_RESEND_SECONDS', 60, 30, 600),
    maxAttempts: integerSetting('OTP_MAX_ATTEMPTS', 5, 3, 10),
  };
}

export function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim();
  if (!host || !from || /[\r\n]/.test(from)) {
    throw new Error('Isi SMTP_HOST dan SMTP_FROM yang valid di server/.env.');
  }
  const port = integerSetting('SMTP_PORT', 587, 1, 65535);
  const secureSetting = process.env.SMTP_SECURE;
  if (secureSetting && !['true', 'false'].includes(secureSetting)) {
    throw new Error('SMTP_SECURE harus true atau false.');
  }
  const secure = secureSetting ? secureSetting === 'true' : port === 465;
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host.toLowerCase());
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (Boolean(user) !== Boolean(pass)) throw new Error('SMTP_USER dan SMTP_PASS harus diisi bersamaan.');
  return {
    from,
    transport: {
      host, port, secure,
      requireTLS: !secure && (!local || process.env.NODE_ENV === 'production'),
      ...(user ? { auth: { user, pass } } : {}),
      tls: { rejectUnauthorized: true },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      dnsTimeout: 8000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    },
  };
}
