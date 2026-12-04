// POST /api/admin/revoke { code, undo? } → turns a token off (or back on with undo: true).
import { json, readJson, normaliseTokenCode } from '../../lib/util.js';

export async function onRequestPost({ request, env }) {
  const b = await readJson(request), code = normaliseTokenCode(b.code);
  if (!code) return json({ ok: false, reason: 'code' }, 400);
  const r = await env.DB.prepare('UPDATE tokens SET revoked = ? WHERE code = ?').bind(b.undo ? 0 : 1, code).run();
  return r.meta.changes ? json({ ok: true }) : json({ ok: false, reason: 'unknown' }, 404);
}
