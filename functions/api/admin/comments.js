// Owner's view of tester comments (feature 002). Behind the admin middleware (admin session, same-site changes).
// GET  /api/admin/comments?status=open|fixed|wontfix|all → { ok, comments: [... , label, note, context, has_shot] }, newest first, no screenshots
// POST /api/admin/comments { id, status, reply } → sets both. A changed, non-empty reply is marked unread for the tester.
import { json, readJson, now } from '../../lib/util.js';
import { STATUSES, MAX_TEXT, LIST_COLUMNS, parseContext } from '../../lib/comments.js';

export async function onRequestGet({ request, env }) {
  const status = new URL(request.url).searchParams.get('status') || 'all';
  if (status !== 'all' && !STATUSES.includes(status)) return json({ ok: false, reason: 'status' }, 400);
  const rows = await env.DB.prepare(
    `SELECT ${LIST_COLUMNS}, c.context, c.shot IS NOT NULL AS has_shot, 'tester-' || t.id AS label, t.note
     FROM comments c LEFT JOIN tokens t ON t.code = c.code
     WHERE ?1 = 'all' OR c.status = ?1 ORDER BY c.id DESC LIMIT 300`).bind(status).all();
  return json({ ok: true, comments: rows.results.map(c => ({ ...c, context: parseContext(c.context) })) });
}

export async function onRequestPost({ request, env }) {
  const b = await readJson(request), id = Math.floor(Number(b.id));
  if (!STATUSES.includes(b.status)) return json({ ok: false, reason: 'status' }, 400);
  const reply = String(b.reply || '').trim();
  if (reply.length > MAX_TEXT) return json({ ok: false, reason: 'too-big' }, 413);
  // SET expressions see the old row, so "reply = ?3" compares with the reply before this change.
  const row = await env.DB.prepare(
    `UPDATE comments SET status = ?2,
       reply_seen = CASE WHEN reply = ?3 THEN reply_seen WHEN ?3 = '' THEN 1 ELSE 0 END,
       reply_at   = CASE WHEN reply = ?3 THEN reply_at WHEN ?3 = '' THEN NULL ELSE ?4 END,
       reply = ?3
     WHERE id = ?1 RETURNING id, status, reply, reply_at`).bind(id, b.status, reply, now(request, env)).first();
  return row ? json({ ok: true, ...row }) : json({ ok: false, reason: 'unknown' }, 404);
}
