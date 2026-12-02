import { query } from './db.js';

const COLUMNS = { view: 'views', search: 'search_impressions', contact: 'contact_clicks' };

export async function recordBusinessMetrics(ids, kind) {
  if (!ids.length) return;
  const column = COLUMNS[kind];
  await query(
    `INSERT INTO business_metrics (business_id, ${column})
     SELECT id, 1 FROM businesses WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden AND id = ANY($1::int[]) ORDER BY id
     ON CONFLICT (business_id, day) DO UPDATE SET ${column} = business_metrics.${column} + 1`,
    [ids]
  );
}
