// Who is this visitor, and may they play? Used by the gate (_middleware), /api/me and /api/drive.
import { readCookies, verify, sign, cookie } from './cookies.js';
import { TRIAL_DRIVES, MAX_DEVICES } from './plans.js';
import { DAY, secret } from './util.js';

export const SESSION = 'tp_sess', DEVICE = 'tp_dev', ADMIN = 'tp_admin';

// Session payloads: { k:'trial', e:<email_key> } or { k:'paid', c:<token code>, d:<device id> }.
export async function readSession(request, env) {
  const v = await verify(env, readCookies(request)[SESSION]);
  return v && (v.k === 'trial' || v.k === 'paid') ? v : null;
}
export async function isAdmin(request, env, t) {
  const v = await verify(env, readCookies(request)[ADMIN]);
  return !!v && v.k === 'admin' && v.exp > t;
}

export async function trialCookie(env, emailKey) {
  return cookie(SESSION, await sign(env, { k: 'trial', e: emailKey }), { maxAge: 365 * DAY / 1000 });
}
export async function paidCookie(env, code, devId, expiresAt, t) {
  return cookie(SESSION, await sign(env, { k: 'paid', c: code, d: devId }), { maxAge: (expiresAt - t) / 1000 });
}

// Returns one of:
//   { mode:'trial', left, emailKey }
//   { mode:'paid', expires, tokenId, code }
//   { mode:'none', reason }   reason: '' (not signed in) | 'expired' | 'revoked' | 'signin' (device was reset / token gone)
// Throws if the database fails; callers decide what that means.
export async function resolveAccess(env, session, t) {
  if (!session) return { mode: 'none', reason: '' };
  if (session.k === 'trial') {
    const row = await env.DB.prepare('SELECT used, email FROM trials WHERE email_key = ?').bind(session.e).first();
    if (!row) return { mode: 'none', reason: '' };
    return { mode: 'trial', left: Math.max(0, TRIAL_DRIVES - row.used), emailKey: session.e, email: row.email || '' };
  }
  const tok = await env.DB.prepare(
    `SELECT t.id, t.expires_at, t.revoked, t.email, (SELECT 1 FROM token_devices d WHERE d.code = t.code AND d.dev_id = ?2) AS bound
     FROM tokens t WHERE t.code = ?1`).bind(session.c, session.d).first();
  if (!tok) return { mode: 'none', reason: 'signin' };
  const email = tok.email || '';
  if (tok.revoked) return { mode: 'none', reason: 'revoked' };
  if (t >= tok.expires_at) return { mode: 'none', reason: 'expired', email };
  if (!tok.bound) return { mode: 'none', reason: 'signin' };
  return { mode: 'paid', expires: tok.expires_at, tokenId: tok.id, code: session.c, email };
}

// Label sent with feedback / session tracking instead of a name. Never the email or the token code.
export const accountLabel = (a) => a.mode === 'trial' ? 'trial-' + a.emailKey.slice(0, 6) : a.mode === 'paid' ? 'paid-' + a.tokenId : 'none';

// What the browser may see about its own access. withEmail (only /api/me) adds the account's own email,
// to fill it in when buying or renewing (feature 004). The game never sends it anywhere.
export function publicAccess(a, withEmail = false) {
  const e = withEmail && a.email ? { email: a.email } : {};
  if (a.mode === 'trial') return { mode: 'trial', left: a.left, label: accountLabel(a), ...e };
  if (a.mode === 'paid') return { mode: 'paid', expires: a.expires, label: accountLabel(a), ...e };
  return { mode: 'none', reason: a.reason, ...e };
}

// Signs this browser in with a token: binds the device (atomically, up to MAX_DEVICES) and returns the cookies to set,
// or null when the token is already on MAX_DEVICES other devices. Used by /api/login and /api/checkout/status.
export async function bindDevice(env, deviceCookie, code, expiresAt, t) {
  const devId = /^[A-Za-z0-9_-]{16,64}$/.test(deviceCookie || '') ? deviceCookie : secret(18);
  const session = await paidCookie(env, code, devId, expiresAt, t);   // throws if not configured: before taking a slot
  await env.DB.prepare(
    `INSERT OR IGNORE INTO token_devices (code, dev_id, added_at)
     SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM token_devices WHERE code = ?1) < ?4`).bind(code, devId, t, MAX_DEVICES).run();
  const bound = await env.DB.prepare('SELECT 1 AS x FROM token_devices WHERE code = ? AND dev_id = ?').bind(code, devId).first();
  return bound ? [cookie(DEVICE, devId, { maxAge: 730 * DAY / 1000 }), session] : null;
}
