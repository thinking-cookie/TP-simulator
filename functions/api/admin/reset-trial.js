// POST /api/admin/reset-trial { email } → gives that email its 10 free drives again.
import { json, readJson } from '../../lib/util.js';
import { normaliseEmail, emailKey } from '../../lib/email.js';

export async function onRequestPost({ request, env }) {
  const email = normaliseEmail((await readJson(request)).email);
  if (!email) return json({ ok: false, reason: 'invalid' }, 400);
  const r = await env.DB.prepare('UPDATE trials SET used = 0 WHERE email_key = ?').bind(await emailKey(email)).run();
  return r.meta.changes ? json({ ok: true }) : json({ ok: false, reason: 'unknown' }, 404);
}
