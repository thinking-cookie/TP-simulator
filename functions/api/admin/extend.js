// POST /api/admin/extend { code, days } → adds days to the expiry (from now if it has already expired).
import { json, readJson, now, normaliseTokenCode, DAY } from '../../lib/util.js';

export async function onRequestPost({ request, env }) {
  const b = await readJson(request), code = normaliseTokenCode(b.code), days = Math.floor(Number(b.days));
  if (!code) return json({ ok: false, reason: 'code' }, 400);
  if (!(days >= 1 && days <= 366)) return json({ ok: false, reason: 'days' }, 400);
  const row = await env.DB.prepare('UPDATE tokens SET expires_at = MAX(expires_at, ?1) + ?2 WHERE code = ?3 RETURNING expires_at')
    .bind(now(request, env), days * DAY, code).first();
  return row ? json({ ok: true, expires_at: row.expires_at }) : json({ ok: false, reason: 'unknown' }, 404);
}
