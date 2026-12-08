// Email normalising: one free trial per real mailbox.
import { sha256 } from './util.js';
import { DISPOSABLE } from './disposable.js';

const GMAIL = new Set(['gmail.com', 'googlemail.com']);

// Returns the normalised address, or null if it doesn't look like an email.
// Lower case; "+anything" removed; for Gmail also dots removed and googlemail.com → gmail.com.
export function normaliseEmail(input) {
  const e = String(input || '').trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e)) return null;
  let [local, domain] = [e.slice(0, e.lastIndexOf('@')), e.slice(e.lastIndexOf('@') + 1)];
  local = local.split('+')[0];
  if (GMAIL.has(domain)) { local = local.replace(/\./g, ''); domain = 'gmail.com'; }
  if (!local) return null;
  return `${local}@${domain}`;
}

export const emailKey = (normalised) => sha256('tp-email:' + normalised);

// False only when DNS says the domain doesn't exist, or takes no mail (null MX, RFC 7505), so a typo such as
// "gmail.con" costs no email. Any DNS trouble lets the email go ahead. Skipped in local dev, where checks run offline.
export async function domainTakesMail(normalised, env) {
  if (env.DEV_MODE === '1') return true;
  const domain = normalised.slice(normalised.lastIndexOf('@') + 1);
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`,
      { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(2000) });
    if (!r.ok) return true;
    const j = await r.json();
    if (j.Status === 3) return false;                                       // NXDOMAIN: no such domain
    const mx = (j.Answer || []).filter(a => a.type === 15).map(a => String(a.data).trim());
    if (mx.length && mx.every(d => /^0\s+\.?$/.test(d))) return false;     // null MX: the domain refuses mail
    return true;
  } catch (e) { return true; }
}

export function isDisposable(normalised) {
  const domain = normalised.slice(normalised.lastIndexOf('@') + 1);
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (DISPOSABLE.has(parts.slice(i).join('.'))) return true;
  return false;
}
