// Signed cookies. A value is base64url(JSON) + "." + base64url(HMAC-SHA256), keyed by SESSION_SECRET.
import { b64url, fromB64url } from './util.js';

const enc = new TextEncoder(), dec = new TextDecoder();

async function key(env) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(env, data) {
  const body = b64url(enc.encode(JSON.stringify(data)));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await key(env), enc.encode(body)));
  return `${body}.${b64url(mac)}`;
}

export async function verify(env, value) {
  if (!value || typeof value !== 'string') return null;
  const [body, mac] = value.split('.');
  if (!body || !mac) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(env), fromB64url(mac), enc.encode(body));
    return ok ? JSON.parse(dec.decode(fromB64url(body))) : null;
  } catch (e) { return null; }
}

export function readCookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

// Secure + HttpOnly always. maxAge in seconds; 0 deletes.
export function cookie(name, value, { maxAge, sameSite = 'Lax' } = {}) {
  let c = `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=${sameSite}`;
  if (maxAge !== undefined) c += `; Max-Age=${Math.max(0, Math.floor(maxAge))}`;
  return c;
}
export const clearCookie = (name, sameSite = 'Lax') => cookie(name, '', { maxAge: 0, sameSite });
