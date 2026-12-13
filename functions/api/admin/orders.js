// GET /api/admin/orders → the latest 200 online orders, newest first (feature 004). Admin only (see _middleware).
import { json, now } from '../../lib/util.js';

// Pending orders (checkout started, not paid) show only for a day; older ones were abandoned.
export async function onRequestGet({ request, env }) {
  const { results } = await env.DB.prepare(
    `SELECT o.id, o.created_at, o.paid_at, o.refunded_at, o.plan_id, o.days, o.amount, o.currency, o.email, o.status,
            o.token_code, o.renewal, o.test, o.provider, t.id AS token_id
     FROM orders o LEFT JOIN tokens t ON t.code = o.token_code
     WHERE o.status != 'pending' OR o.created_at > ?
     ORDER BY o.created_at DESC LIMIT 200`).bind(now(request, env) - 86400000).all();
  return json({ ok: true, orders: results });
}
