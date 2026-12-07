import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db.js';
import { jwtSecret } from '../config.js';
import { users } from '../db/schema.js';

export async function requireAuth(req, res, next) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (!token) return res.status(401).json({ message: 'Login dibutuhkan' });

  let id;
  let version;
  try {
    ({ id, version = 0 } = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] }));
    if (!Number.isInteger(id) || id <= 0) throw new Error('invalid subject');
    if (!Number.isInteger(version) || version < 0) throw new Error('invalid version');
  } catch {
    return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  }

  const [user] = await db.select({ id: users.id, role: users.role, suspended_at: users.suspended_at,
    token_version: users.token_version, email: users.email, email_verified_at: users.email_verified_at })
    .from(users).where(eq(users.id, id));
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  if (user.suspended_at) return res.status(403).json({ message: 'Akun ditangguhkan' });
  if (user.token_version !== version) return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  if (user.email && !user.email_verified_at) {
    return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Verifikasi email terlebih dahulu.', verification_required: true, email: user.email });
  }
  req.user = user;
  next();
}

// akun lama tanpa email lolos requireAuth, tetapi pendaftaran usaha wajib email yang sudah diverifikasi
export function requireVerifiedEmail(req, res, next) {
  if (!req.user?.email || !req.user.email_verified_at) {
    return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Verifikasi email akunmu sebelum mendaftarkan usaha.', verification_required: true, email: req.user?.email ?? null });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Hanya admin yang boleh mengakses' });
  }
  next();
}
