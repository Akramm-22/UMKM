import { Router } from 'express';
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { db, query } from '../db.js';
import { businesses, users } from '../db/schema.js';
import rateLimit from 'express-rate-limit';
import { validateId } from '../middlewares/id.middleware.js';
import { recordBusinessMetrics } from '../businessMetrics.js';
import { requireAuth, requireVerifiedEmail } from '../middlewares/auth.middleware.js';
import { parseBusiness, PUBLIC_COLUMNS } from '../validators/business.js';
import { parseQuery, searchBusinesses, describe } from '../../../shared/smartSearch.mjs';
import { getSettings, lockSettings, refreshAutoHidden } from '../services/settings.js';
import { transaction } from '../services/adminActivity.js';

const router = Router();
router.param('id', validateId);
const publicLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false });

const locationOf = ({ lat, lng }) => {
  const toNumber = value => typeof value === 'string' && value.trim() ? Number(value) : NaN;
  const coordinates = [toNumber(lat), toNumber(lng)];
  return Math.abs(coordinates[0]) <= 90 && Math.abs(coordinates[1]) <= 180 ? coordinates : null;
};

const distance = `6371 * acos(GREATEST(-1, LEAST(1,
  cos(radians($1)) * cos(radians(latitude)) * cos(radians(longitude) - radians($2)) +
  sin(radians($1)) * sin(radians(latitude))
)))`;

const ratingColumns = `(SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published') AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published')::int AS reviews`;

router.get('/', publicLimiter, async (req, res) => {
  const location = locationOf(req.query);
  const radius = Number(req.query.radius ?? 2);
  if (!location || !Number.isFinite(radius) || radius <= 0 || radius > 25) {
    return res.status(400).json({ message: 'Lokasi atau radius (maksimal 25 km) tidak valid' });
  }
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns}, ${distance} AS distance_km
     FROM businesses b WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden AND ${distance} <= $3
     ORDER BY distance_km, id LIMIT 50`, [...location, radius]
  );
  res.json(rows);
});

router.get('/search', publicLimiter, async (req, res) => {
  const location = locationOf(req.query);
  if (!location) return res.status(400).json({ message: 'Lokasi (lat, lng) tidak valid' });
  const term = String(req.query.q ?? '').trim().slice(0, 100);
  const parsed = parseQuery(term);
  const radius = Math.min(25, Math.max(1, Number(req.query.radius) || 10));
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns}, ${distance} AS distance_km
     FROM businesses b WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden AND ${distance} <= $3
     ORDER BY distance_km, id LIMIT 500`, [...location, radius]
  );
  const { results, sortedBy, areaMatchedByAddress } = searchBusinesses(rows, parsed, location, { limit: 100 });
  if (term) {
    await recordBusinessMetrics(results.map(({ biz }) => biz.id), 'search')
      .catch(error => console.error('Search metrics failed:', error.code || error.name));
  }
  res.json({
    parsed: { ...parsed, chips: describe(parsed), sortedBy, areaMatchedByAddress },
    results: results.map((r) => ({ ...r.biz, distance_km: r.dist, why: r.why })),
  });
});

// daftarkan usaha baru — status awal pending (PRD F10)
router.post('/', requireAuth, requireVerifiedEmail, async (req, res) => {
  if (req.user.role === 'admin') return res.status(403).json({ message: 'Akun admin tidak dapat mendaftarkan usaha. Gunakan akun pelaku usaha.' });
  const settings = await getSettings();
  const { errors, values } = parseBusiness(req.body, { strict: settings.strict });
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const business = await db.transaction(async tx => {
    // Email verification is not evidence that a business owner has been vetted.
    // Trust requires an active business explicitly approved by an administrator.
    const [trusted] = settings.autoPub ? await tx.select({ id: businesses.id }).from(businesses).where(and(
      eq(businesses.owner_id, req.user.id), eq(businesses.status, 'approved'), isNotNull(businesses.reviewed_by),
      eq(businesses.suspended, false), eq(businesses.auto_hidden, false),
    )).limit(1) : [];
    const [created] = await tx.insert(businesses).values({
      ...values, owner_id: req.user.id, status: trusted ? 'approved' : 'pending',
      reviewed_at: trusted ? new Date() : null,
    }).returning({
      id: businesses.id, status: businesses.status, created_at: businesses.created_at,
    });
    await tx.update(users).set({ account_type: 'pelaku' })
      .where(and(eq(users.id, req.user.id), ne(users.account_type, 'pelaku')));
    return created;
  });
  res.status(201).json(business);
});

// perbaiki/perbarui data usaha — hanya pemilik; perubahan apa pun kembali ke antrean verifikasi
router.put('/:id', requireAuth, requireVerifiedEmail, async (req, res) => {
  const { errors, values } = parseBusiness(req.body, { strict: (await getSettings()).strict });
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const [business] = await db.update(businesses)
    .set({ ...values, status: 'pending', review_note: null, reviewed_at: null, reviewed_by: null, updated_at: sql`NOW()` })
    .where(and(
      eq(businesses.id, Number(req.params.id)), eq(businesses.owner_id, req.user.id),
      inArray(businesses.status, ['pending', 'rejected', 'approved']), eq(businesses.suspended, false),
    )).returning({ id: businesses.id, status: businesses.status, updated_at: businesses.updated_at });
  if (!business) return res.status(404).json({ message: 'Usaha tidak ditemukan atau tidak bisa diubah' });
  res.json(business);
});

// info operasional harian (promo & status buka) — tidak perlu verifikasi ulang
router.patch('/:id/ops', requireAuth, async (req, res) => {
  const data = req.body ?? {};
  const hasPromo = Object.hasOwn(data, 'promo');
  const hasOpen = Object.hasOwn(data, 'is_open');
  if ((!hasPromo && !hasOpen) || (hasPromo && data.promo !== null && typeof data.promo !== 'string')
      || (hasOpen && data.is_open !== null && typeof data.is_open !== 'boolean')) {
    return res.status(400).json({ message: 'Data operasional tidak valid' });
  }
  const promo = hasPromo && data.promo ? data.promo.trim().slice(0, 80) || null : null;
  if (hasPromo && data.promo_until != null && typeof data.promo_until !== 'string') {
    return res.status(400).json({ message: 'Akhir promo tidak valid' });
  }
  const until = promo && data.promo_until ? new Date(data.promo_until) : null;
  if (until && !(until.getTime() > Date.now())) return res.status(400).json({ message: 'Akhir promo harus setelah waktu sekarang' });
  const { rows: [business] } = await query(
    `UPDATE businesses SET promo = CASE WHEN $1 THEN $2 ELSE promo END,
       is_open = CASE WHEN $3 THEN $4 ELSE is_open END,
       promo_until = CASE WHEN $1 THEN $5 ELSE promo_until END, updated_at = NOW()
     WHERE id = $6 AND owner_id = $7 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     RETURNING id, promo, promo_until, is_open, updated_at`,
    [hasPromo, promo, hasOpen, data.is_open ?? null, until, req.params.id, req.user.id]
  );
  if (!business) return res.status(404).json({ message: 'Usaha aktif tidak ditemukan' });
  res.json(business);
});

router.delete('/:id', requireAuth, async (req, res) => {
  const [deleted] = await db.delete(businesses)
    .where(and(eq(businesses.id, Number(req.params.id)), eq(businesses.owner_id, req.user.id)))
    .returning({ id: businesses.id });
  if (!deleted) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.status(204).end();
});

// usaha milik user yang sedang login (Business Dashboard) + ringkasan ulasan per usaha
router.get('/mine', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT b.*, CASE WHEN b.promo_until IS NULL OR b.promo_until > NOW() THEN b.promo END AS promo,
       (SELECT jsonb_build_object('views', COALESCE(SUM(m.views), 0), 'search', COALESCE(SUM(m.search_impressions), 0),
          'contacts', COALESCE(SUM(m.contact_clicks), 0))
        FROM business_metrics m WHERE m.business_id = b.id AND m.day >= CURRENT_DATE - 6) AS metrics,
       (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published') AS rating,
       (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published')::int AS review_count,
       (SELECT COUNT(*) FROM reports p WHERE p.business_id = b.id AND p.status = 'open')::int AS open_reports
     FROM businesses b WHERE owner_id = $1 ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

router.get('/:id', publicLimiter, async (req, res) => {
  const { rows: [business] } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns} FROM businesses b WHERE id = $1 AND status = 'approved' AND NOT suspended AND NOT auto_hidden`,
    [req.params.id]
  );
  if (!business) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.json(business);
});

router.post('/:id/metrics', publicLimiter, async (req, res) => {
  const kind = req.body?.kind;
  if (!['view', 'contact'].includes(kind)) return res.status(400).json({ message: 'Jenis aktivitas tidak valid' });
  await recordBusinessMetrics([Number(req.params.id)], kind);
  res.status(204).end();
});

const REPORT_REASONS = ['not_found', 'closed', 'wrong_location', 'wrong_info', 'fake', 'other'];

// ulasan publik untuk satu usaha (PRD F3, F7)
router.get('/:id/reviews', async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.user_id, r.rating, r.comment, r.created_at, u.name AS user_name
     FROM reviews r JOIN users u ON u.id = r.user_id JOIN businesses b ON b.id = r.business_id
     WHERE r.business_id = $1 AND b.status = 'approved' AND NOT b.suspended AND NOT b.auto_hidden
       AND r.moderation_status = 'published' ORDER BY r.created_at DESC LIMIT 50`,
    [req.params.id]
  );
  res.json(rows);
});

// satu ulasan per user per usaha — kirim ulang = perbarui ulasan
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const rating = Number(req.body?.rating);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating harus 1–5' });
  }
  const moderationStatus = (await getSettings()).reviewMod ? 'pending' : 'published';
  const { rows } = await query(
    `INSERT INTO reviews (business_id, user_id, rating, comment, moderation_status)
     SELECT id, $2, $3, $4, $5 FROM businesses WHERE id = $1 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     ON CONFLICT (business_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment,
       moderation_status = EXCLUDED.moderation_status, moderated_at = NULL, moderated_by = NULL, moderation_note = NULL,
       created_at = GREATEST(clock_timestamp(), reviews.created_at + INTERVAL '1 microsecond')
     RETURNING *`,
    [req.params.id, req.user.id, rating, comment, moderationStatus]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.status(201).json(rows[0]);
});

router.delete('/:id/reviews/mine', requireAuth, async (req, res) => {
  const { rowCount } = await query('DELETE FROM reviews WHERE business_id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ message: 'Ulasan tidak ditemukan' });
  res.status(204).end();
});

// laporan konsumen → masuk antrean admin (PRD F9)
router.post('/:id/reports', requireAuth, async (req, res) => {
  const { reason } = req.body ?? {};
  const detail = typeof req.body?.detail === 'string' ? req.body.detail.trim().slice(0, 1000) : null;
  if (!REPORT_REASONS.includes(reason)) {
    return res.status(400).json({ message: 'Alasan laporan tidak valid' });
  }
  const result = await transaction(async client => {
    await lockSettings(client);
    const { rows: [business] } = await client.query(
      `SELECT id, auto_hidden FROM businesses WHERE id = $1 AND status = 'approved' AND NOT suspended FOR UPDATE`,
      [req.params.id]
    );
    if (!business) return { status: 404, message: 'Usaha tidak ditemukan' };
    const { rowCount: duplicate } = await client.query(
      `SELECT 1 FROM reports WHERE business_id = $1 AND user_id = $2 AND status = 'open'`,
      [business.id, req.user.id]
    );
    if (duplicate) return { status: 409, message: 'Laporan kamu untuk usaha ini masih menunggu tinjauan' };
    if (business.auto_hidden) return { status: 404, message: 'Usaha tidak ditemukan' };
    const { rows: [report] } = await client.query(
      `INSERT INTO reports (business_id, user_id, reason, detail) VALUES ($1, $2, $3, $4) RETURNING *`,
      [business.id, req.user.id, reason, detail]
    );
    await refreshAutoHidden(client, (await getSettings(client)).autoHide, business.id);
    return { status: 201, report };
  });
  res.status(result.status).json(result.report ?? { message: result.message });
});

export default router;
