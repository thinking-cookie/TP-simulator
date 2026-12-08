// GET /api/me → this browser's access: { mode:'trial', left, label } | { mode:'paid', expires, label, tester? } | { mode:'none', reason }
import { json, now } from '../lib/util.js';
import { readSession, resolveAccess, publicAccess } from '../lib/access.js';

export async function onRequestGet({ request, env }) {
  try { return json(publicAccess(await resolveAccess(env, await readSession(request, env), now(request, env)))); }
  catch (e) { return json({ mode: 'unknown', reason: 'busy' }, 503); }
}
