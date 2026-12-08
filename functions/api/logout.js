// POST /api/logout → signs this browser out. A paid device keeps its slot (signing out doesn't free it).
import { json, withCookies, sameOrigin } from '../lib/util.js';
import { clearCookie } from '../lib/cookies.js';
import { SESSION } from '../lib/access.js';

export async function onRequestPost({ request }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  return withCookies(json({ ok: true }), [clearCookie(SESSION)]);
}
