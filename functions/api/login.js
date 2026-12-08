// POST /api/login { code } → signs this browser in with a paid token (up to 2 devices per token; 5 for a tester token).
// 401 { reason:'unknown' }   403 { reason:'expired'|'revoked'|'device-limit' }   429 { reason:'wait' }
import { json, readJson, now, clientIp, normaliseTokenCode, secret, sameOrigin, withCookies, DAY } from '../lib/util.js';
import { readCookies, cookie } from '../lib/cookies.js';
import { paidCookie, DEVICE } from '../lib/access.js';
import { hit, blocked } from '../lib/ratelimit.js';
import { devicesFor } from '../lib/plans.js';

const FAIL_LIMIT = 10, FAIL_WINDOW = 10 * 60e3;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  const ip = clientIp(request, env), rlKey = 'login-fail:' + ip;
  if (ip && (await blocked(env, rlKey, FAIL_LIMIT, FAIL_WINDOW, t))) return json({ ok: false, reason: 'wait' }, 429);

  const code = normaliseTokenCode((await readJson(request)).code);
  const tok = code && (await env.DB.prepare('SELECT code, expires_at, revoked, kind FROM tokens WHERE code = ?').bind(code).first());
  if (!tok) {
    if (ip) await hit(env, rlKey, FAIL_LIMIT, FAIL_WINDOW, t);   // only failures count, to stop code guessing
    return json({ ok: false, reason: 'unknown' }, 401);
  }
  if (tok.revoked) return json({ ok: false, reason: 'revoked' }, 403);
  if (t >= tok.expires_at) return json({ ok: false, reason: 'expired' }, 403);

  const cookies = readCookies(request);
  const devId = /^[A-Za-z0-9_-]{16,64}$/.test(cookies[DEVICE] || '') ? cookies[DEVICE] : secret(18);
  // Sign first: if the server is misconfigured (no SESSION_SECRET), fail before taking up a device slot.
  let session;
  try { session = await paidCookie(env, code, devId, tok.expires_at, t); }
  catch (e) { console.error('login: cannot sign session', e.message); return json({ ok: false, reason: 'busy' }, 503); }
  // One statement: adds this device only while the token has fewer than its device limit, so parallel sign-ins can't exceed it.
  await env.DB.prepare(
    `INSERT OR IGNORE INTO token_devices (code, dev_id, added_at)
     SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM token_devices WHERE code = ?1) < ?4`).bind(code, devId, t, devicesFor(tok.kind)).run();
  const bound = await env.DB.prepare('SELECT 1 AS x FROM token_devices WHERE code = ? AND dev_id = ?').bind(code, devId).first();
  if (!bound) return json({ ok: false, reason: 'device-limit' }, 403);

  return withCookies(json({ ok: true, expires: tok.expires_at }), [
    cookie(DEVICE, devId, { maxAge: 730 * DAY / 1000 }),
    session,
  ]);
}
