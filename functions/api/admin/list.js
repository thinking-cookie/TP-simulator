// GET /api/admin/list → latest 200 tokens with device counts (and open tester comments), and trial totals.
import { json } from '../../lib/util.js';

export async function onRequestGet({ env }) {
  const tokens = await env.DB.prepare(
    `SELECT t.code, t.id, t.plan, t.days, t.issued_at, t.expires_at, t.revoked, t.note, t.kind,
            (SELECT COUNT(*) FROM token_devices d WHERE d.code = t.code) AS devices,
            (SELECT COUNT(*) FROM comments c WHERE c.code = t.code AND c.status = 'open') AS open_comments
     FROM tokens t ORDER BY t.issued_at DESC LIMIT 200`).all();
  const trials = await env.DB.prepare('SELECT COUNT(*) AS signups, SUM(used >= 10) AS used_up FROM trials').first();
  return json({ ok: true, tokens: tokens.results, trials });
}
