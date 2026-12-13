// GET /api/me → this browser's access (plus its own email, to fill in when buying: feature 004): { mode:'trial', left, label } | { mode:'paid', expires, label } | { mode:'none', reason }
import { json, now } from '../lib/util.js';
import { readSession, resolveAccess, publicAccess } from '../lib/access.js';

export async function onRequestGet({ request, env }) {
  try { return json(publicAccess(await resolveAccess(env, await readSession(request, env), now(request, env)), true)); }
  catch (e) { return json({ mode: 'unknown', reason: 'busy' }, 503); }
}
