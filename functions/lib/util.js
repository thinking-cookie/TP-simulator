// Small helpers shared by the Pages Functions: time, client IP, JSON, hashing, random codes.

const DAY = 86400e3;
export { DAY };

// Server time. In local dev only (DEV_MODE), checks can move it with the x-test-now-offset header.
export function now(request, env) {
  let t = Date.now();
  if (env.DEV_MODE === '1') t += Number(request.headers.get('x-test-now-offset')) || 0;
  return t;
}

// Client IP from Cloudflare. In local dev only, checks can set it with x-test-ip.
export function clientIp(request, env) {
  if (env.DEV_MODE === '1' && request.headers.get('x-test-ip')) return request.headers.get('x-test-ip');
  return request.headers.get('cf-connecting-ip') || '';
}

export function json(data, status = 200, headers = {}) {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  return new Response(JSON.stringify(data), { status, headers: h });
}
// Adds Set-Cookie headers to a response.
export function withCookies(res, cookies) {
  for (const c of cookies) res.headers.append('set-cookie', c);
  return res;
}

export async function readJson(request) {
  try { const b = await request.json(); return b && typeof b === 'object' ? b : {}; } catch (e) { return {}; }
}

const enc = new TextEncoder();
export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function b64url(bytes) {
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// Unbiased random integer in [0, n).
function randInt(n) {
  const max = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}
export const sixDigits = () => String(randInt(1e6)).padStart(6, '0');
export const secret = (bytes = 24) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));

// Crockford base32 (no I, L, O, U): easy to read and type.
const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const crock = (n) => Array.from({ length: n }, () => CROCK[randInt(32)]).join('');
export const tokenCode = () => `TP-${crock(4)}-${crock(4)}`;
export const shortId = () => crock(6).toLowerCase();
// Accepts "tp-abcd-efgh", "TPABCDEFGH", spaces; maps look-alikes (O→0, I/L→1).
export function normaliseTokenCode(input) {
  const raw = String(input || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^TP/, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(raw) ? `TP-${raw.slice(0, 4)}-${raw.slice(4)}` : null;
}

// Compares two strings without stopping at the first difference.
export function sameText(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return d === 0;
}

// Same-site check for state-changing requests: a browser always sends Origin on POST.
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !o || o === new URL(request.url).origin;
}
