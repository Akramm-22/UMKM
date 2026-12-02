import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { db, query } from '../db.js';
import { favorites } from '../db/schema.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validateId } from '../middlewares/id.middleware.js';
import { PUBLIC_COLUMNS } from '../validators/business.js';

const router = Router();
router.use(requireAuth);
router.param('id', validateId);

router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS} FROM businesses
     WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden AND id IN (SELECT business_id FROM favorites WHERE user_id = $1)
     ORDER BY name, id`, [req.user.id]
  );
  res.json(rows);
});

router.put('/:id', async (req, res) => {
  const { rowCount } = await query(
    `INSERT INTO favorites (user_id, business_id)
     SELECT $1, id FROM businesses WHERE id = $2 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     ON CONFLICT DO NOTHING`, [req.user.id, req.params.id]
  );
  if (!rowCount) {
    const { rowCount: existing } = await query(
      `SELECT 1 FROM favorites JOIN businesses ON businesses.id = favorites.business_id
       WHERE user_id = $1 AND business_id = $2 AND businesses.status = 'approved' AND NOT businesses.suspended AND NOT businesses.auto_hidden`,
      [req.user.id, req.params.id]
    );
    if (!existing) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  }
  res.status(204).end();
});

router.delete('/:id', async (req, res) => {
  await db.delete(favorites).where(and(eq(favorites.user_id, req.user.id), eq(favorites.business_id, Number(req.params.id))));
  res.status(204).end();
});

export default router;
