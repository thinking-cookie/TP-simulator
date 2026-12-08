// POST /api/admin/reset-devices { code } → frees both device slots; those devices must sign in again.
import { json, readJson, normaliseTokenCode } from '../../lib/util.js';

export async function onRequestPost({ request, env }) {
  const code = normaliseTokenCode((await readJson(request)).code);
  if (!code) return json({ ok: false, reason: 'code' }, 400);
  const r = await env.DB.prepare('DELETE FROM token_devices WHERE code = ?').bind(code).run();
  return json({ ok: true, removed: r.meta.changes });
}
