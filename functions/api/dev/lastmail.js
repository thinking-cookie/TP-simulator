// GET /api/dev/lastmail?email= → the last sign-up email "sent" in local dev. Does not exist outside DEV_MODE.
import { json } from '../../lib/util.js';
import { normaliseEmail } from '../../lib/email.js';

export async function onRequestGet({ request, env }) {
  if (env.DEV_MODE !== '1') return new Response('Not found', { status: 404 });
  const email = normaliseEmail(new URL(request.url).searchParams.get('email'));
  if (!email) return json({}, 404);
  try {
    if (new URL(request.url).searchParams.get('kind') === 'purchase') {   // feature 004: the last purchase email, and how many
      const p = await env.DB.prepare(`SELECT subject, text, token, renewal,
        (SELECT COUNT(*) FROM dev_purchase_mail d2 WHERE d2.email = d1.email) AS count
        FROM dev_purchase_mail d1 WHERE email = ? ORDER BY rowid DESC LIMIT 1`).bind(email).first();
      return p ? json(p) : json({}, 404);
    }
    const row = await env.DB.prepare('SELECT code, link FROM dev_mail WHERE email = ? ORDER BY rowid DESC LIMIT 1').bind(email).first();
    return row ? json(row) : json({}, 404);
  } catch (e) { return json({}, 404); }   // no email sent yet: table not created
}
