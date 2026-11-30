import jwt from 'jsonwebtoken';
import { query } from '../db.js';

export async function requireAuth(req, res, next) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (!token) return res.status(401).json({ message: 'Login dibutuhkan' });

  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }));
    if (!Number.isInteger(id) || id <= 0) throw new Error('invalid subject');
  } catch {
    return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  }

  const { rows: [user] } = await query('SELECT id, role, suspended_at FROM users WHERE id = $1', [id]);
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  if (user.suspended_at) return res.status(403).json({ message: 'Akun ditangguhkan' });
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Hanya admin yang boleh mengakses' });
  }
  next();
}
