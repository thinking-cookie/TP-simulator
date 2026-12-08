// POST /api/signup { email } → emails a 6-digit code and a backup link (valid 30 minutes).
// 400 { reason: 'invalid' | 'disposable' | 'no-domain' }   429 { reason: 'cooldown', retryIn } | { reason: 'wait' }
// 502 { reason: 'email-failed' }
// Emails are limited (the free email plan sends 100 a day), so wasted ones are stopped before sending:
// a resend waits a minute while the last code is unused, at most 3 emails per address a day,
// caps per network, and no email to a domain that doesn't exist.
import { json, readJson, now, clientIp, sha256, sixDigits, secret, sameOrigin, DAY } from '../lib/util.js';
import { normaliseEmail, emailKey, isDisposable, domainTakesMail } from '../lib/email.js';
import { hit } from '../lib/ratelimit.js';
import { sendSignupEmail } from '../lib/mail.js';

const HOUR = 3600e3, CODE_LIFE = 30 * 60e3, COOLDOWN = 60e3;
const PER_EMAIL_DAY = 3, PER_IP_HOUR = 5, PER_IP_DAY = 20;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  const email = normaliseEmail((await readJson(request)).email);
  if (!email) return json({ ok: false, reason: 'invalid' }, 400);
  if (isDisposable(email)) return json({ ok: false, reason: 'disposable' }, 400);
  const key = await emailKey(email);

  // A resend waits a minute while the last code is still unused. Signing in on another device later is not held up.
  const last = await env.DB.prepare('SELECT expires_at, used FROM codes WHERE email_key = ? ORDER BY id DESC LIMIT 1').bind(key).first();
  if (last && !last.used) {
    const wait = last.expires_at - CODE_LIFE + COOLDOWN - t;
    if (wait > 0) return json({ ok: false, reason: 'cooldown', retryIn: Math.ceil(wait / 1000) }, 429);
  }

  // Limits stop the page being used to flood someone's inbox, and keep emails within the daily budget.
  const ip = clientIp(request, env);
  if (!(await hit(env, 'signup-email-day:' + key, PER_EMAIL_DAY, DAY, t))) return json({ ok: false, reason: 'wait' }, 429);
  if (ip && !(await hit(env, 'signup-ip:' + ip, PER_IP_HOUR, HOUR, t))) return json({ ok: false, reason: 'wait' }, 429);
  if (ip && !(await hit(env, 'signup-ip-day:' + ip, PER_IP_DAY, DAY, t))) return json({ ok: false, reason: 'wait' }, 429);

  // No email to a domain that doesn't exist or takes no mail (usually a typo such as "gmail.con").
  if (!(await domainTakesMail(email, env))) return json({ ok: false, reason: 'no-domain' }, 400);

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
