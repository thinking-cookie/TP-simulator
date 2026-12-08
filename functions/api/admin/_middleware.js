// Every /api/admin/* call except login needs the owner's admin session; changes must come from this site.
import { json, now, sameOrigin } from '../../lib/util.js';
import { isAdmin } from '../../lib/access.js';

export async function onRequest({ request, env, next }) {
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET' && !sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  if (path === '/api/admin/login' || path === '/api/admin/logout') return next();
  if (!(await isAdmin(request, env, now(request, env)))) return json({ ok: false, reason: 'admin' }, 401);
  return next();
}
