import { Router } from 'express';
import { query } from '../db.js';
import { validateId } from '../middlewares/id.middleware.js';
import { requireAuth, requireAdmin } from '../middlewares/auth.middleware.js';
import { getSettings, lockSettings, patchSettings, refreshAutoHidden, validateSettingsPatch } from '../services/settings.js';
import { recordAdminActivity, transaction } from '../services/adminActivity.js';

const router = Router();
router.use(requireAuth, requireAdmin);
router.param('id', validateId);

router.get('/settings', async (_req, res) => res.json(await getSettings()));

router.patch('/settings', async (req, res) => {
  const { value, errors } = validateSettingsPatch(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const settings = await transaction(async client => {
    const saved = await patchSettings(client, value, req.user.id);
    await recordAdminActivity(client, req.user.id, 'settings.updated', 'settings', 1, value);
    return saved;
  });
  res.json(settings);
});

router.get('/activity', async (req, res) => {
  const before = req.query.before === undefined ? 2147483647 : Number(req.query.before);
  if (!Number.isInteger(before) || before <= 0 || before > 2147483647) {
    return res.status(400).json({ message: 'Parameter halaman tidak valid' });
  }
  const { rows } = await query(
    `SELECT a.*, u.name AS actor_name FROM admin_activity a LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.id < $1 ORDER BY a.id DESC LIMIT 100`, [before]
  );
  res.json(rows);
});

router.get('/businesses', async (_req, res) => {
  const settings = await getSettings();
  const { rows } = await query(
    `SELECT b.id, b.name, b.category, b.address, b.latitude, b.longitude, b.created_at, b.suspended, b.auto_hidden, u.name AS owner,
            (SELECT AVG(r.rating) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published') AS rating,
            (SELECT COALESCE(SUM(m.views), 0)::int FROM business_metrics m WHERE m.business_id = b.id) AS views,
            CASE WHEN b.status = 'approved' AND EXISTS (
              SELECT 1 FROM reports r WHERE r.business_id = b.id AND r.status = 'open'
            ) THEN 'reported' ELSE b.status END AS status
     FROM businesses b JOIN users u ON b.owner_id = u.id
     ORDER BY CASE WHEN $1 AND EXISTS (SELECT 1 FROM reports r WHERE r.business_id = b.id AND r.status = 'open') THEN 0 ELSE 1 END,
       b.created_at, b.id`, [settings.reportFirst]
  );
  res.json(rows);
});

router.get('/reviews', async (req, res) => {
  const status = req.query.status ?? 'all';
  if (!['all', 'pending', 'published', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status moderasi tidak valid' });
  }
  const { rows } = await query(
    `SELECT r.id, r.business_id, r.rating, r.comment,
       to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at, r.moderation_status,
       r.moderation_note, r.moderated_at, b.name AS business_name, u.name AS user_name
     FROM reviews r JOIN businesses b ON b.id = r.business_id JOIN users u ON u.id = r.user_id
     WHERE $1 = 'all' OR r.moderation_status = $1
     ORDER BY r.created_at DESC, r.id DESC LIMIT 100`, [status]
  );
  res.json(rows);
});

router.get('/users', async (req, res) => {
  const after = req.query.after === undefined ? 0 : Number(req.query.after);
  if (!Number.isInteger(after) || after < 0 || after > 2147483647) return res.status(400).json({ message: 'Parameter halaman tidak valid' });
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (search.length > 100) return res.status(400).json({ message: 'Pencarian maksimal 100 karakter' });
  const { rows } = await query(
    `SELECT id, name, phone, email, email_verified_at, role, account_type, suspended_at, created_at
     FROM users WHERE id > $1 AND ($2 = '' OR strpos(lower(name || ' ' || phone || ' ' || COALESCE(email, '')), lower($2)) > 0)
     ORDER BY id LIMIT 100`, [after, search]
  );
  res.json(rows);
});

router.patch('/users/:id/status', async (req, res) => {
  const suspended = req.body?.suspended;
  if (typeof suspended !== 'boolean') return res.status(400).json({ message: 'Status akun tidak valid' });
  const user = await transaction(async client => {
    const { rows: [updated] } = await client.query(
      `UPDATE users SET suspended_at = CASE WHEN $1 THEN COALESCE(suspended_at, NOW()) ELSE NULL END,
         token_version = token_version + CASE WHEN $1 AND suspended_at IS NULL THEN 1 ELSE 0 END
       WHERE id = $2 AND role = 'user' RETURNING id, suspended_at`, [suspended, req.params.id]
    );
    if (updated) await recordAdminActivity(client, req.user.id, suspended ? 'user.suspended' : 'user.restored', 'user', updated.id);
    return updated;
  });
  if (!user) return res.status(404).json({ message: 'Akun pengguna tidak ditemukan' });
  res.json(user);
});

// antrian verifikasi: usaha berstatus pending, terlama dulu, lengkap dengan data pemilik
router.get('/businesses/pending', async (_req, res) => {
  const { rows } = await query(
    `SELECT b.*, u.name AS owner_name, u.phone AS owner_phone, u.created_at AS owner_since,
            (SELECT COUNT(*)::int FROM businesses x WHERE x.owner_id = b.owner_id AND x.status = 'approved') AS owner_business_count
     FROM businesses b JOIN users u ON u.id = b.owner_id
     WHERE b.status = 'pending' ORDER BY b.created_at ASC`
  );
  res.json(rows);
});

router.patch('/businesses/:id/status', async (req, res) => {
  const { status } = req.body ?? {};
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 1000) : null;
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status harus approved atau rejected' });
  }
  if (status === 'rejected' && !reason) {
    return res.status(400).json({ message: 'Alasan penolakan wajib diisi agar produsen tahu yang harus diperbaiki' });
  }
  const checks = req.body?.checks;
  const reasonCodes = req.body?.reason_codes;
  if ((checks !== undefined && (!checks || typeof checks !== 'object' || Array.isArray(checks)
      || Object.keys(checks).length > 20 || Object.entries(checks).some(([key, value]) => key.length > 60 || typeof value !== 'boolean')))
      || (reasonCodes !== undefined && (!Array.isArray(reasonCodes) || reasonCodes.length > 20
        || reasonCodes.some(value => typeof value !== 'string' || value.length > 80)))) {
    return res.status(400).json({ message: 'Checklist atau kode alasan tidak valid' });
  }
  const business = await transaction(async client => {
    const { rows: [updated] } = await client.query(
      `UPDATE businesses SET status = $1, review_note = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND status = 'pending' AND NOT suspended RETURNING id, status, reviewed_at`,
      [status, reason, req.user.id, req.params.id]
    );
    if (updated) await recordAdminActivity(client, req.user.id, `business.${status}`, 'business', updated.id,
      { reason, checks: checks ?? {}, reason_codes: reasonCodes ?? [] });
    return updated;
  });
  if (!business) return res.status(409).json({ message: 'Usaha sudah ditinjau atau tidak ditemukan' });
  res.json(business);
});

router.patch('/businesses/:id/visibility', async (req, res) => {
  const suspended = req.body?.suspended;
  if (typeof suspended !== 'boolean') return res.status(400).json({ message: 'Status usaha tidak valid' });
  const business = await transaction(async client => {
    await lockSettings(client);
    const { rows: [updated] } = await client.query(
      `UPDATE businesses SET suspended = $1,
         status = CASE WHEN $1 THEN 'rejected'::business_status ELSE 'approved'::business_status END,
         review_note = CASE WHEN $1 THEN 'Ditangguhkan oleh admin' ELSE NULL END,
         reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $3 AND (($1 AND status = 'approved') OR (NOT $1 AND suspended))
       RETURNING id, suspended, status`, [suspended, req.user.id, req.params.id]
    );
    if (updated) {
      await refreshAutoHidden(client, (await getSettings(client)).autoHide, updated.id);
      await recordAdminActivity(client, req.user.id, suspended ? 'business.suspended' : 'business.restored', 'business', updated.id);
    }
    return updated;
  });
  if (!business) return res.status(409).json({ message: 'Status usaha sudah berubah atau usaha tidak ditemukan' });
  res.json(business);
});

router.get('/stats', async (_req, res) => {
  const { rows } = await query(
    `SELECT status, COUNT(*)::int AS total FROM businesses GROUP BY status`
  );
  res.json(Object.fromEntries(rows.map((r) => [r.status, r.total])));
});

// ringkasan dashboard: semua angka dihitung langsung dari tabel, deret harian `days` hari terakhir
router.get('/overview', async (req, res) => {
  const days = Math.min(400, Math.max(7, Math.floor(Number(req.query.days)) || 30));
  const [users, status, cats, series, reviews, ratingDist, reports, reasons, recent, ages, points] = await Promise.all([
    query(
      `SELECT
         COUNT(*) FILTER (WHERE role = 'admin')::int AS admins,
         COUNT(*) FILTER (WHERE role = 'user' AND id IN (SELECT owner_id FROM businesses))::int AS producers,
         COUNT(*) FILTER (WHERE role = 'user' AND id NOT IN (SELECT owner_id FROM businesses))::int AS consumers,
         COUNT(*) FILTER (WHERE created_at >= NOW() - make_interval(days => $1))::int AS new_users
       FROM users`,
      [days]
    ),
    query(`SELECT status, COUNT(*)::int AS total FROM businesses GROUP BY status`),
    query(`SELECT LOWER(category) AS category, COUNT(*)::int AS total FROM businesses WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden GROUP BY 1 ORDER BY 2 DESC`),
    query(
      `WITH d AS (SELECT generate_series(CURRENT_DATE - ($1::int - 1), CURRENT_DATE, '1 day')::date AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
         (SELECT COUNT(*)::int FROM businesses b WHERE b.created_at::date = d.day) AS submissions,
         (SELECT COUNT(*)::int FROM businesses b WHERE b.status = 'approved' AND b.reviewed_at::date = d.day) AS approvals,
         (SELECT COUNT(*)::int FROM users u WHERE u.created_at::date = d.day) AS users,
         (SELECT COUNT(*)::int FROM reviews r WHERE r.created_at::date = d.day) AS reviews,
         (SELECT COUNT(*)::int FROM reports p WHERE p.created_at::date = d.day) AS reports
       FROM d ORDER BY d.day`,
      [days]
    ),
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE moderation_status = 'pending')::int AS pending,
      COALESCE(ROUND(AVG(rating) FILTER (WHERE moderation_status = 'published')::numeric, 2), 0)::float AS avg FROM reviews`),
    query(`SELECT rating, COUNT(*)::int AS total FROM reviews WHERE moderation_status = 'published' GROUP BY rating`),
    query(`SELECT status, COUNT(*)::int AS total FROM reports GROUP BY status`),
    query(`SELECT reason, COUNT(*)::int AS total FROM reports GROUP BY reason ORDER BY 2 DESC`),
    query(
      `(SELECT 'submission' AS type, b.name AS title, b.status::text AS meta, b.created_at AS at FROM businesses b ORDER BY b.created_at DESC LIMIT 6)
       UNION ALL
       (SELECT 'review', b.name, r.rating::text, r.created_at FROM reviews r JOIN businesses b ON b.id = r.business_id ORDER BY r.created_at DESC LIMIT 6)
       UNION ALL
       (SELECT 'report', b.name, p.reason, p.created_at FROM reports p JOIN businesses b ON b.id = p.business_id ORDER BY p.created_at DESC LIMIT 6)
       ORDER BY at DESC LIMIT 10`
    ),
    query(`SELECT ROUND(EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600, 1)::float AS hours FROM businesses WHERE status = 'pending'`),
    query(`SELECT latitude AS lat, longitude AS lng, status::text AS status, LOWER(category) AS category FROM businesses ORDER BY created_at DESC LIMIT 500`),
  ]);
  const toMap = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r.total]));
  res.json({
    source: 'database',
    generatedAt: new Date().toISOString(),
    days,
    users: users.rows[0],
    businesses: toMap(status.rows, 'status'),
    categories: cats.rows,
    series: series.rows,
    reviews: { ...reviews.rows[0], dist: toMap(ratingDist.rows, 'rating') },
    reports: { ...toMap(reports.rows, 'status'), reasons: reasons.rows },
    recent: recent.rows,
    pendingAges: ages.rows.map((r) => r.hours),
    points: points.rows,
  });
});

// laporan konsumen untuk ditinjau admin (PRD F17)
router.get('/reports', async (req, res) => {
  const status = ['open', 'resolved', 'dismissed', 'all'].includes(req.query.status) ? req.query.status : 'open';
  const settings = await getSettings();
  const { rows } = await query(
    `SELECT r.*, b.name AS business_name, b.category, b.address, b.status AS business_status,
            u.name AS reporter_name
     FROM reports r
     JOIN businesses b ON b.id = r.business_id
     JOIN users u ON u.id = r.user_id
     WHERE $1 = 'all' OR r.status::text = $1
     ORDER BY CASE WHEN $2 AND r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC, r.id DESC LIMIT 250`,
    [status, settings.reportFirst]
  );
  res.json(rows);
});

// tindak lanjut: dismissed = laporan tidak terbukti; resolved + suspend = usaha ditangguhkan
router.patch('/reports/:id', async (req, res) => {
  const { status, suspend, note } = req.body ?? {};
  if (!['resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ message: 'Status harus resolved atau dismissed' });
  }
  if (suspend !== undefined && typeof suspend !== 'boolean') return res.status(400).json({ message: 'Status penangguhan tidak valid' });
  const adminNote = typeof note === 'string' ? note.trim().slice(0, 500) || null : null;
  const report = await transaction(async client => {
    await lockSettings(client);
    // Lock the business first, matching report creation order and serializing
    // report-count changes for automatic hiding.
    await client.query(
      `SELECT b.id FROM businesses b JOIN reports r ON r.business_id = b.id WHERE r.id = $1 FOR UPDATE OF b`,
      [req.params.id]
    );
    const { rows: [updated] } = await client.query(
      `UPDATE reports SET status = $1, admin_note = $2, resolved_at = NOW()
       WHERE id = $3 AND status = 'open' RETURNING *`, [status, adminNote, req.params.id]
    );
    if (!updated) return null;
    if (status === 'resolved' && suspend === true) await client.query(
      `UPDATE businesses SET status = 'rejected', suspended = true,
         review_note = COALESCE($1, 'Ditangguhkan setelah peninjauan laporan'), reviewed_by = $2,
         reviewed_at = NOW(), updated_at = NOW() WHERE id = $3 AND status IN ('approved', 'reported')`,
      [adminNote, req.user.id, updated.business_id]
    );
    await refreshAutoHidden(client, (await getSettings(client)).autoHide, updated.business_id);
    await recordAdminActivity(client, req.user.id, `report.${status}`, 'report', updated.id,
      { business_id: updated.business_id, suspend: status === 'resolved' && suspend === true, note: adminNote });
    return updated;
  });
  if (!report) return res.status(409).json({ message: 'Laporan sudah ditinjau atau tidak ditemukan' });
  res.json(report);
});

// moderasi ulasan melanggar (PRD F17)
router.patch('/reviews/:id/status', async (req, res) => {
  const status = req.body?.status;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : null;
  const expected = req.body?.expected_created_at;
  if (!['published', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status ulasan harus published atau rejected' });
  }
  // Keep the exact timestamp from GET /admin/reviews, including microseconds.
  // Parsing/reformatting it through a JS Date would lose revision precision.
  if (typeof expected !== 'string' || !/^[0-9]{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(expected)
    || Number(expected.slice(0, 4)) < 1 || !Number.isFinite(Date.parse(expected))
    || new Date(expected).toISOString().slice(0, 19) !== expected.slice(0, 19)) {
    return res.status(400).json({ message: 'Sertakan expected_created_at ISO dari ulasan yang sedang ditinjau' });
  }
  const review = await transaction(async client => {
    const { rows: [updated] } = await client.query(
      `UPDATE reviews SET moderation_status = $1, moderation_note = $2, moderated_by = $3, moderated_at = NOW()
       WHERE id = $4 AND moderation_status <> $1 AND created_at = $5::timestamptz
       RETURNING id, business_id, moderation_status, moderation_note, moderated_at,
         to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at`,
      [status, note, req.user.id, req.params.id, expected]
    );
    if (updated) await recordAdminActivity(client, req.user.id, `review.${status}`, 'review', updated.id,
      { business_id: updated.business_id, note });
    return updated;
  });
  if (!review) return res.status(409).json({ message: 'Ulasan telah berubah, sudah ditinjau, atau tidak ditemukan. Muat ulang sebelum meninjau.' });
  res.json(review);
});

router.delete('/reviews/:id', async (req, res) => {
  const review = await transaction(async client => {
    const { rows: [deleted] } = await client.query('DELETE FROM reviews WHERE id = $1 RETURNING id, business_id', [req.params.id]);
    if (deleted) await recordAdminActivity(client, req.user.id, 'review.deleted', 'review', deleted.id,
      { business_id: deleted.business_id });
    return deleted;
  });
  if (!review) return res.status(404).json({ message: 'Ulasan tidak ditemukan' });
  res.status(204).end();
});

export default router;
