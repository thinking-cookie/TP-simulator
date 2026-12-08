// GET /api/admin/comment-shot?id= → { ok, shot } (a JPEG data URL, or null). Loaded only when the owner opens a comment.
import { json } from '../../lib/util.js';

export async function onRequestGet({ request, env }) {
  const id = Math.floor(Number(new URL(request.url).searchParams.get('id')));
  const row = await env.DB.prepare('SELECT shot FROM comments WHERE id = ?').bind(id).first();
  return row ? json({ ok: true, shot: row.shot }) : json({ ok: false, reason: 'unknown' }, 404);
}
