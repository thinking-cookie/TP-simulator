// POST /api/signup { email } → emails a 6-digit code and a backup link (valid 30 minutes).
// 400 { reason: 'invalid' | 'disposable' }   429 { reason: 'wait' }   502 { reason: 'email-failed' }
import { json, readJson, now, clientIp, sha256, sixDigits, secret, sameOrigin } from '../lib/util.js';
import { normaliseEmail, emailKey, isDisposable } from '../lib/email.js';
import { hit } from '../lib/ratelimit.js';
import { sendSignupEmail } from '../lib/mail.js';

const HOUR = 3600e3, CODE_LIFE = 30 * 60e3;
const PER_EMAIL = 3, PER_IP = 5;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  const email = normaliseEmail((await readJson(request)).email);
  if (!email) return json({ ok: false, reason: 'invalid' }, 400);
  if (isDisposable(email)) return json({ ok: false, reason: 'disposable' }, 400);
  const key = await emailKey(email);

  // Limits stop the page being used to flood someone's inbox.
  const ip = clientIp(request, env);
  if (!(await hit(env, 'signup-email:' + key, PER_EMAIL, HOUR, t))) return json({ ok: false, reason: 'wait' }, 429);
  if (ip && !(await hit(env, 'signup-ip:' + ip, PER_IP, HOUR, t))) return json({ ok: false, reason: 'wait' }, 429);

  const code = sixDigits(), link = secret();
  // A new code replaces any earlier one for this email.
  await env.DB.batch([
    env.DB.prepare('UPDATE codes SET used = 1 WHERE email_key = ? AND used = 0').bind(key),
    env.DB.prepare('INSERT INTO codes (email_key, email, code_hash, link_hash, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(key, email, await sha256('code:' + key + ':' + code), await sha256('link:' + link), t + CODE_LIFE),
  ]);
  const sent = await sendSignupEmail(env, email, code, link, new URL(request.url).origin);
  if (!sent) return json({ ok: false, reason: 'email-failed' }, 502);
  return json({ ok: true });
}
