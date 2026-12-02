import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { count, eq } from 'drizzle-orm';
import { db } from '../db.js';
import { jwtSecret } from '../config.js';
import { businesses, users } from '../db/schema.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const ACCOUNT_TYPES = ['konsumen', 'pelaku'];

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, jwtSecret(), { expiresIn: '7d' });

// halaman tujuan setelah login ditentukan dari data DB (jenis akun + jumlah usaha), bukan dari sesi klien
async function profileOf(user) {
  const { id, name, phone, role, created_at } = user;
  const safe = { id, name, phone, role, created_at };
  const [{ businessCount }] = await db.select({ businessCount: count() }).from(businesses).where(eq(businesses.owner_id, user.id));
  let accountType = ACCOUNT_TYPES.includes(user.account_type) ? user.account_type : 'konsumen';
  if (businessCount > 0 && accountType !== 'pelaku') {
    accountType = 'pelaku';
    await db.update(users).set({ account_type: 'pelaku' }).where(eq(users.id, user.id));
  }
  const landing = user.role === 'admin' ? '/admin' : businessCount > 0 ? '/dashboard' : accountType === 'pelaku' ? '/usaha' : '/explore';
  return { ...safe, account_type: accountType, business_count: businessCount, landing };
}

router.post('/register', authLimiter, async (req, res) => {
  const { password } = req.body ?? {};
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const accountType = ACCOUNT_TYPES.includes(req.body?.account_type) ? req.body?.account_type : 'konsumen';
  if (!name || name.length > 100 || !/^(?:\+?62|0)8\d{8,11}$/.test(phone) || typeof password !== 'string') {
    return res.status(400).json({ message: 'Nama, nomor HP, dan password wajib diisi' });
  }
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Password minimal 8 karakter dan maksimal 72 byte' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(users)
      .values({ name, phone, password: hash, account_type: accountType }).returning();
    res.status(201).json({ token: signToken(user), user: await profileOf(user) });
  } catch (err) {
    if (err.cause?.code === '23505') return res.status(409).json({ message: 'Nomor HP sudah terdaftar' });
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  const { password } = req.body ?? {};
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (!phone || phone.length > 20 || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Nomor HP dan password wajib diisi' });
  }
  try {
    const [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    const valid = user && (await bcrypt.compare(password, user.password));
    if (!valid) return res.status(401).json({ message: 'Nomor HP atau password salah' });
    if (user.suspended_at) return res.status(403).json({ message: 'Akun ditangguhkan' });
    res.json({ token: signToken(user), user: await profileOf(user) });
  } catch {
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

// status terbaru akun (jenis akun, jumlah usaha, halaman tujuan) langsung dari DB
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan' });
    res.json(await profileOf(user));
  } catch {
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

export default router;
