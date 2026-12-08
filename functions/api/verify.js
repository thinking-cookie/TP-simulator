// POST /api/verify { email, code } or { link } → signs this browser in to the free trial.
// 400 { reason: 'wrong' | 'used' | 'expired' | 'too-many' | 'no-code' | 'invalid' }
import { json, readJson, now, sha256, sameText, sameOrigin, withCookies } from '../lib/util.js';
import { normaliseEmail, emailKey } from '../lib/email.js';
import { trialCookie } from '../lib/access.js';

const MAX_TRIES = 5;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  const body = await readJson(request);
  let row;
  if (body.link) {
    row = await env.DB.prepare('SELECT * FROM codes WHERE link_hash = ?').bind(await sha256('link:' + String(body.link))).first();
    if (!row) return json({ ok: false, reason: 'expired' }, 400);
  } else {
    const email = normaliseEmail(body.email);
    if (!email || !/^\d{6}$/.test(String(body.code || '').trim())) return json({ ok: false, reason: 'invalid' }, 400);
    row = await env.DB.prepare('SELECT * FROM codes WHERE email_key = ? ORDER BY id DESC LIMIT 1').bind(await emailKey(email)).first();
    if (!row) return json({ ok: false, reason: 'no-code' }, 400);
  }
  if (row.used) return json({ ok: false, reason: 'used' }, 400);
  if (t > row.expires_at) return json({ ok: false, reason: 'expired' }, 400);
  if (row.attempts >= MAX_TRIES) return json({ ok: false, reason: 'too-many' }, 400);
  if (!body.link) {
    const given = await sha256('code:' + row.email_key + ':' + String(body.code).trim());
    if (!sameText(given, row.code_hash)) {
      const r = await env.DB.prepare('UPDATE codes SET attempts = attempts + 1 WHERE id = ? RETURNING attempts').bind(row.id).first();
      return json({ ok: false, reason: r.attempts >= MAX_TRIES ? 'too-many' : 'wrong', triesLeft: Math.max(0, MAX_TRIES - r.attempts) }, 400);
    }
  }
  // Make the cookie first: if the server is misconfigured (no SESSION_SECRET), fail before using up the code.
  let cookie;
  try { cookie = await trialCookie(env, row.email_key); }
  catch (e) { console.error('verify: cannot sign session', e.message); return json({ ok: false, reason: 'busy' }, 503); }
  // Single use, even if two requests race.
  const mark = await env.DB.prepare('UPDATE codes SET used = 1 WHERE id = ? AND used = 0').bind(row.id).run();
  if (!mark.meta.changes) return json({ ok: false, reason: 'used' }, 400);
  await env.DB.prepare('INSERT INTO trials (email_key, email, used, created_at) VALUES (?, ?, 0, ?) ON CONFLICT(email_key) DO NOTHING')
    .bind(row.email_key, row.email, t).run();
  return withCookies(json({ ok: true }), [cookie]);
}
