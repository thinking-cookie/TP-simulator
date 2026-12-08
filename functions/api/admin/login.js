// POST /api/admin/login { key } → owner session for 30 days (SameSite=Strict).
import { json, readJson, now, clientIp, sameText, withCookies, DAY } from '../../lib/util.js';
import { sign, cookie } from '../../lib/cookies.js';
import { ADMIN } from '../../lib/access.js';
import { hit, blocked } from '../../lib/ratelimit.js';

export async function onRequestPost({ request, env }) {
  const t = now(request, env), rl = 'admin-fail:' + clientIp(request, env);
  if (await blocked(env, rl, 10, 3600e3, t)) return json({ ok: false, reason: 'wait' }, 429);
  const key = String((await readJson(request)).key || '');
  if (!env.ADMIN_KEY || !sameText(key, env.ADMIN_KEY)) {
    await hit(env, rl, 10, 3600e3, t);
    return json({ ok: false, reason: 'admin' }, 401);
  }
  const value = await sign(env, { k: 'admin', exp: t + 30 * DAY });
  return withCookies(json({ ok: true }), [cookie(ADMIN, value, { maxAge: 30 * DAY / 1000, sameSite: 'Strict' })]);
}
