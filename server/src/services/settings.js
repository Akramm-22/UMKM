import { pool } from '../db.js';

export const SETTINGS_DEFAULT = Object.freeze({
  strict: true, autoPub: false, reviewMod: false,
  reportFirst: true, autoHide: false,
  email: true, notifNew: true, notifReport: true, sla: 24,
});

export async function getSettings(client = pool) {
  const { rows: [row] } = await client.query('SELECT data FROM platform_settings WHERE id = 1');
  return { ...SETTINGS_DEFAULT, ...row?.data, sla: 24 };
}

// Multiple report operations can hold SHARE concurrently. A settings write
// waits for them, preventing a toggle/recount from missing an in-flight report.
// Acquire this before locking any business row to keep lock order consistent.
export const lockSettings = client => client.query('LOCK TABLE platform_settings IN SHARE MODE');

export function validateSettingsPatch(body) {
  const errors = [];
  const value = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { value, errors: ['Pengaturan harus berupa objek'] };
  }
  for (const [key, setting] of Object.entries(body)) {
    if (!Object.hasOwn(SETTINGS_DEFAULT, key)) errors.push(`Pengaturan ${key} tidak dikenal`);
    else if (key === 'sla' ? setting !== 24 : typeof setting !== 'boolean') {
      errors.push(key === 'sla' ? 'SLA verifikasi adalah 24 jam' : `Pengaturan ${key} harus true atau false`);
    } else value[key] = setting;
  }
  if (!Object.keys(body).length) errors.push('Isi minimal satu pengaturan');
  return { value, errors };
}

// Recompute when settings/reports change. A separate flag keeps automatic hiding
// independent of an admin suspension and its review decision.
export async function refreshAutoHidden(client, enabled, businessId = null) {
  await client.query(
    `UPDATE businesses b SET auto_hidden = $1 AND (
       SELECT COUNT(DISTINCT r.user_id) >= 3 FROM reports r
       WHERE r.business_id = b.id AND r.status = 'open'
     ) WHERE $2::int IS NULL OR b.id = $2`, [enabled, businessId]
  );
}

export async function patchSettings(client, patch, actorId) {
  const { rows: [row] } = await client.query(
    `INSERT INTO platform_settings (id, data, updated_by, updated_at)
     VALUES (1, $1::jsonb, $2, NOW())
     ON CONFLICT (id) DO UPDATE SET data = platform_settings.data || EXCLUDED.data,
       updated_by = EXCLUDED.updated_by, updated_at = NOW() RETURNING data`,
    [JSON.stringify(patch), actorId]
  );
  const settings = { ...SETTINGS_DEFAULT, ...row.data, sla: 24 };
  if (Object.hasOwn(patch, 'autoHide')) await refreshAutoHidden(client, settings.autoHide);
  return settings;
}
