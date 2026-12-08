// POST /api/comments/seen { id } → marks the owner's reply as read. Only for the tester's own comment (404 otherwise).
import { json, readJson, now, sameOrigin } from '../../lib/util.js';
import { testerAccess } from '../../lib/access.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  try {
    const a = await testerAccess(request, env, now(request, env));
    if (!a) return json({ ok: false, reason: 'tester' }, 403);
    const id = Math.floor(Number((await readJson(request)).id));
    const r = await env.DB.prepare('UPDATE comments SET reply_seen = 1 WHERE id = ? AND code = ?').bind(id, a.code).run();
    return r.meta.changes ? json({ ok: true }) : json({ ok: false, reason: 'unknown' }, 404);
  } catch (e) {
    return json({ ok: false, reason: 'busy' }, 503);
  }
}
