// POST /api/login { code } → signs this browser in with a paid token (up to 2 devices per token).
// 401 { reason:'unknown' }   403 { reason:'expired'|'revoked'|'device-limit' }   429 { reason:'wait' }
import { json, readJson, now, clientIp, normaliseTokenCode, sameOrigin, withCookies } from '../lib/util.js';
import { readCookies } from '../lib/cookies.js';
import { bindDevice, DEVICE } from '../lib/access.js';
import { hit, blocked } from '../lib/ratelimit.js';

const FAIL_LIMIT = 10, FAIL_WINDOW = 10 * 60e3;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  const ip = clientIp(request, env), rlKey = 'login-fail:' + ip;
  if (ip && (await blocked(env, rlKey, FAIL_LIMIT, FAIL_WINDOW, t))) return json({ ok: false, reason: 'wait' }, 429);

  const code = normaliseTokenCode((await readJson(request)).code);
  const tok = code && (await env.DB.prepare('SELECT code, expires_at, revoked FROM tokens WHERE code = ?').bind(code).first());
  if (!tok) {
    if (ip) await hit(env, rlKey, FAIL_LIMIT, FAIL_WINDOW, t);   // only failures count, to stop code guessing
    return json({ ok: false, reason: 'unknown' }, 401);
  }
  if (tok.revoked) return json({ ok: false, reason: 'revoked' }, 403);
  if (t >= tok.expires_at) return json({ ok: false, reason: 'expired' }, 403);

  // Adds this device only while the token has fewer than MAX_DEVICES (one statement, so parallel sign-ins can't exceed it).
  let cookies;
  try { cookies = await bindDevice(env, readCookies(request)[DEVICE], code, tok.expires_at, t); }
  catch (e) { console.error('login: cannot sign session', e.message); return json({ ok: false, reason: 'busy' }, 503); }
  if (!cookies) return json({ ok: false, reason: 'device-limit' }, 403);
  return withCookies(json({ ok: true, expires: tok.expires_at }), cookies);
}
