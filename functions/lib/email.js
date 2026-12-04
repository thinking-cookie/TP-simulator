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

export function isDisposable(normalised) {
  const domain = normalised.slice(normalised.lastIndexOf('@') + 1);
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (DISPOSABLE.has(parts.slice(i).join('.'))) return true;
  return false;
}
