// Who is this visitor, and may they play? Used by the gate (_middleware), /api/me and /api/drive.
import { readCookies, verify, sign, cookie } from './cookies.js';
import { TRIAL_DRIVES } from './plans.js';
import { DAY } from './util.js';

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
    const row = await env.DB.prepare('SELECT used FROM trials WHERE email_key = ?').bind(session.e).first();
    if (!row) return { mode: 'none', reason: '' };
    return { mode: 'trial', left: Math.max(0, TRIAL_DRIVES - row.used), emailKey: session.e };
  }
  const tok = await env.DB.prepare(
    `SELECT t.id, t.expires_at, t.revoked, (SELECT 1 FROM token_devices d WHERE d.code = t.code AND d.dev_id = ?2) AS bound
     FROM tokens t WHERE t.code = ?1`).bind(session.c, session.d).first();
  if (!tok) return { mode: 'none', reason: 'signin' };
  if (tok.revoked) return { mode: 'none', reason: 'revoked' };
  if (t >= tok.expires_at) return { mode: 'none', reason: 'expired' };
  if (!tok.bound) return { mode: 'none', reason: 'signin' };
  return { mode: 'paid', expires: tok.expires_at, tokenId: tok.id, code: session.c };
}

// Label sent with feedback / session tracking instead of a name. Never the email or the token code.
export const accountLabel = (a) => a.mode === 'trial' ? 'trial-' + a.emailKey.slice(0, 6) : a.mode === 'paid' ? 'paid-' + a.tokenId : 'none';

// What the browser may see about its own access.
export function publicAccess(a) {
  if (a.mode === 'trial') return { mode: 'trial', left: a.left, label: accountLabel(a) };
  if (a.mode === 'paid') return { mode: 'paid', expires: a.expires, label: accountLabel(a) };
  return { mode: 'none', reason: a.reason };
}
