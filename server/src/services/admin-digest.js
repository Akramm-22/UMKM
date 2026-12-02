import { pool } from '../db.js';
import { getSettings } from './settings.js';
import { sendEmail } from './email.js';

export function digestConfig() {
  const enabled = process.env.ADMIN_DIGEST_ENABLED ?? 'false';
  const hour = Number(process.env.ADMIN_DIGEST_HOUR ?? 8);
  const timeZone = process.env.ADMIN_DIGEST_TIMEZONE || 'Asia/Jakarta';
  if (!['true', 'false'].includes(enabled) || !Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error('ADMIN_DIGEST_ENABLED harus true/false dan ADMIN_DIGEST_HOUR harus 0–23.');
  }
  try { new Intl.DateTimeFormat('en', { timeZone }).format(); }
  catch { throw new Error('ADMIN_DIGEST_TIMEZONE tidak valid.'); }
  return { enabled: enabled === 'true', hour, timeZone };
}

function calendarAt(now, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(part => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

// Only call this from a trusted operator command or the opt-in server scheduler.
// No public HTTP endpoint sends bulk email. The database lock prevents concurrent workers.
export async function sendDailyAdminDigests({ now = new Date() } = {}) {
  const { timeZone } = digestConfig();
  const { day } = calendarAt(now, timeZone);
  const client = await pool.connect();
  let locked = false;
  const result = { day, sent: 0, failed: 0, skipped: 0 };
  try {
    const { rows: [lock] } = await client.query('SELECT pg_try_advisory_lock(84977211) AS locked');
    locked = lock.locked;
    if (!locked) return { ...result, reason: 'already_running' };
    const settings = await getSettings(client);
    if (!settings.email) return { ...result, reason: 'disabled_in_settings' };
    const { rows: [counts] } = await client.query(
      `SELECT (SELECT COUNT(*)::int FROM businesses WHERE status = 'pending') AS pending,
         (SELECT COUNT(*)::int FROM reports WHERE status = 'open') AS reports,
         (SELECT COUNT(*)::int FROM reviews WHERE moderation_status = 'pending') AS reviews,
         (SELECT COUNT(*)::int FROM businesses WHERE status = 'pending'
           AND created_at < NOW() - make_interval(hours => $1)) AS overdue`, [settings.sla]
    );
    const { rows: admins } = await client.query(
      `SELECT u.id, u.email FROM users u WHERE u.role = 'admin' AND u.suspended_at IS NULL
       AND u.email IS NOT NULL AND u.email_verified_at IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM admin_digest_deliveries d WHERE d.user_id = u.id AND d.day = $1::date)
       ORDER BY u.id`, [day]
    );
    for (const admin of admins) {
      try {
        await sendEmail({
          to: admin.email,
          subject: `Ringkasan admin PesanLokal — ${day}`,
          text: `Ringkasan antrean PesanLokal (${day}, ${timeZone})\n\nUsaha menunggu verifikasi: ${counts.pending}\nMelewati SLA ${settings.sla} jam: ${counts.overdue}\nLaporan terbuka: ${counts.reports}\nUlasan menunggu moderasi: ${counts.reviews}\n\nBuka panel admin PesanLokal untuk meninjau data.`,
        });
        await client.query('INSERT INTO admin_digest_deliveries (user_id, day) VALUES ($1, $2) ON CONFLICT DO NOTHING', [admin.id, day]);
        result.sent += 1;
      } catch (error) {
        result.failed += 1;
        console.error('Ringkasan admin gagal:', error.code ?? error.name);
      }
    }
    return result;
  } finally {
    if (locked) await client.query('SELECT pg_advisory_unlock(84977211)');
    client.release();
  }
}

export function startAdminDigestScheduler() {
  const config = digestConfig();
  if (!config.enabled) return () => {};
  const tick = async () => {
    if (calendarAt(new Date(), config.timeZone).hour < config.hour) return;
    try { await sendDailyAdminDigests(); }
    catch (error) { console.error('Penjadwal ringkasan admin gagal:', error.code ?? error.name); }
  };
  // Each process can run a timer; the shared database lock and delivery journal deduplicate.
  const timer = setInterval(tick, 60_000);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
