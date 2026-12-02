import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middlewares/auth.middleware.js';
import { getSettings } from '../services/settings.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/notifications', async (req, res) => {
  const settings = await getSettings();
  const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ message: 'Limit harus 1–100' });
  }
  const { rows: [result] } = await query(
    `WITH events AS (
       SELECT 'submission:' || id AS key, 'submission' AS type, id AS business_id,
              name AS title, status::text AS status, created_at
       FROM businesses WHERE $2 AND created_at >= NOW() - INTERVAL '30 days'
       UNION ALL
       SELECT 'report:' || r.id, 'report', b.id, b.name, r.status::text, r.created_at
       FROM reports r JOIN businesses b ON b.id = r.business_id
       WHERE $3 AND r.created_at >= NOW() - INTERVAL '30 days'
     ), notifications AS (
       SELECT e.*, n.read_at FROM events e LEFT JOIN admin_notification_reads n
       ON n.event_key = e.key AND n.user_id = $1
     ), page AS (
       SELECT * FROM notifications
       ORDER BY CASE WHEN $4 AND type = 'report' AND status = 'open' THEN 0 ELSE 1 END,
         created_at DESC, key DESC LIMIT $5
     )
     SELECT COALESCE((SELECT jsonb_agg(p) FROM page p), '[]'::jsonb) AS items,
       (SELECT COUNT(*)::int FROM notifications WHERE read_at IS NULL) AS unread_count,
       (SELECT COUNT(*)::int FROM notifications) AS total`,
    [req.user.id, settings.notifNew, settings.notifReport, settings.reportFirst, limit]
  );
  res.json(result);
});

router.patch('/notifications/:key', async (req, res) => {
  const match = /^(submission|report):([1-9]\d{0,9})$/.exec(req.params.key);
  if (!match || Number(match[2]) > 2147483647 || typeof req.body?.read !== 'boolean') {
    return res.status(400).json({ message: 'Notifikasi atau status baca tidak valid' });
  }
  const table = match[1] === 'submission' ? 'businesses' : 'reports';
  const { rowCount } = await query(`SELECT id FROM ${table} WHERE id = $1`, [Number(match[2])]);
  if (!rowCount) return res.status(404).json({ message: 'Notifikasi tidak ditemukan' });
  if (req.body.read) {
    await query(
      `INSERT INTO admin_notification_reads (user_id, event_key) VALUES ($1, $2)
       ON CONFLICT (user_id, event_key) DO UPDATE SET read_at = NOW()`, [req.user.id, req.params.key]
    );
  } else {
    await query('DELETE FROM admin_notification_reads WHERE user_id = $1 AND event_key = $2', [req.user.id, req.params.key]);
  }
  res.status(204).end();
});

export default router;
