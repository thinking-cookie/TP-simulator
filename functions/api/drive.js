// POST /api/drive → asks to start a drive.
// Trial: uses one of the 10 free drives (atomic, so parallel requests can't overspend).
// { ok:true, mode:'trial', left } | { ok:true, mode:'paid', expires, tester? } | { ok:false, reason: 'trial-over'|'expired'|'revoked'|'signin'|'busy' }
import { json, now } from '../lib/util.js';
import { readSession, resolveAccess } from '../lib/access.js';
import { TRIAL_DRIVES } from '../lib/plans.js';

export async function onRequestPost({ request, env }) {
  const t = now(request, env);
  const session = await readSession(request, env);
  if (!session) return json({ ok: false, reason: 'signin' }, 401);
  try {
    if (session.k === 'trial') {
      const row = await env.DB.prepare('UPDATE trials SET used = used + 1 WHERE email_key = ? AND used < ? RETURNING used')
        .bind(session.e, TRIAL_DRIVES).first();
      if (row) return json({ ok: true, mode: 'trial', left: TRIAL_DRIVES - row.used });
      const exists = await env.DB.prepare('SELECT 1 AS x FROM trials WHERE email_key = ?').bind(session.e).first();
      return json({ ok: false, reason: exists ? 'trial-over' : 'signin' }, 403);
    }
    const a = await resolveAccess(env, session, t);
    if (a.mode === 'paid') return json({ ok: true, mode: 'paid', expires: a.expires, ...(a.tester ? { tester: true } : {}) });
    return json({ ok: false, reason: a.reason || 'signin' }, 403);
  } catch (e) {
    // Never let a trial drive through uncounted; never block a paying learner because of an outage.
    if (session.k === 'paid') return json({ ok: true, mode: 'paid' });
    return json({ ok: false, reason: 'busy' }, 503);
  }
}
