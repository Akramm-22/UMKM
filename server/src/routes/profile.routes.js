import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { profileOf } from './auth.routes.js';
import { PHONE_PATTERN } from '../validators/account.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
const fields = new Set(['name', 'phone', 'account_type', 'current_password']);

router.patch('/me', requireAuth, limiter, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some(key => !fields.has(key))
    || !['name', 'phone', 'account_type'].some(key => Object.hasOwn(body, key))) {
    return res.status(400).json({ message: 'Ubah nama, nomor HP, atau jenis akun. Email dan password memiliki endpoint tersendiri.' });
  }
  const values = {};
  if (Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100) {
      return res.status(400).json({ message: 'Nama wajib diisi, maksimal 100 karakter' });
    }
    values.name = body.name.trim();
  }
  if (Object.hasOwn(body, 'phone')) {
    if (typeof body.phone !== 'string' || !PHONE_PATTERN.test(body.phone.trim())) {
      return res.status(400).json({ message: 'Nomor HP Indonesia tidak valid' });
    }
    values.phone = body.phone.trim();
  }
  if (Object.hasOwn(body, 'account_type')) {
    // Akun lama "konsumen" hanya boleh naik menjadi pelaku usaha; tidak ada jalur ke role lain.
    if (body.account_type !== 'pelaku') {
      return res.status(400).json({ message: 'Jenis akun hanya dapat diubah menjadi pelaku usaha' });
    }
    values.account_type = body.account_type;
  }

  const client = await pool.connect();
  let saved;
  try {
    await client.query('BEGIN');
    const { rows: [current] } = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
    if (!current || current.suspended_at) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Akun tidak tersedia' });
    }
    if (current.token_version !== req.user.token_version) {
      await client.query('ROLLBACK');
      return res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
    }
    if (values.phone && values.phone !== current.phone) {
      const password = body.current_password;
      if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72
        || !await bcrypt.compare(password, current.password)) {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Password saat ini wajib benar untuk mengganti nomor HP' });
      }
    }
    const { rows } = await client.query(
      'UPDATE users SET name = $1, phone = $2, account_type = $3 WHERE id = $4 RETURNING *',
      [values.name ?? current.name, values.phone ?? current.phone, values.account_type ?? current.account_type, req.user.id]
    );
    saved = rows[0];
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return res.status(409).json({ message: 'Nomor HP sudah terdaftar' });
    throw error;
  } finally {
    client.release();
  }
  return res.json(await profileOf(saved));
});

export default router;
