// Tester comments (feature 002). Tester sessions only; everyone else gets 403.
// POST /api/comments { text, x, y, target, context, shot } → { ok, id }
//   400 { reason:'text'|'shot' }  413 { reason:'too-big' }  429 { reason:'wait' } (30 an hour per token)
// GET  /api/comments → { ok, comments: [{ id, created_at, text, target, status, reply, reply_at, unread }] }, newest first, no screenshots.
import { json, readJson, now, sameOrigin } from '../lib/util.js';
import { testerAccess } from '../lib/access.js';
import { hit } from '../lib/ratelimit.js';
import { MAX_TEXT, MAX_CONTEXT, MAX_SHOT, PER_HOUR, LIST_COLUMNS } from '../lib/comments.js';

const HOUR = 3600e3;
const fraction = (v) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : null);

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ ok: false, reason: 'origin' }, 403);
  const t = now(request, env);
  try {
    const a = await testerAccess(request, env, t);
    if (!a) return json({ ok: false, reason: 'tester' }, 403);
    // Refuse oversize bodies before reading them (screenshot + context + text, with room for JSON).
    if (Number(request.headers.get('content-length')) > MAX_SHOT + MAX_CONTEXT + 4 * MAX_TEXT + 4096) return json({ ok: false, reason: 'too-big' }, 413);
    const b = await readJson(request);
    const text = String(b.text || '').trim(), target = String(b.target || '').slice(0, 300);
    const context = JSON.stringify(b.context && typeof b.context === 'object' ? b.context : {});
    const shot = b.shot == null ? null : String(b.shot);
    if (text.length > MAX_TEXT || context.length > MAX_CONTEXT || (shot && shot.length > MAX_SHOT)) return json({ ok: false, reason: 'too-big' }, 413);
    if (!text) return json({ ok: false, reason: 'text' }, 400);
    if (shot && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(shot)) return json({ ok: false, reason: 'shot' }, 400);
    if (!(await hit(env, 'comment:' + a.tokenId, PER_HOUR, HOUR, t))) return json({ ok: false, reason: 'wait' }, 429);
    const row = await env.DB.prepare(
      'INSERT INTO comments (code, created_at, text, x, y, target, context, shot) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(a.code, t, text, fraction(b.x), fraction(b.y), target, context, shot).first();
    return json({ ok: true, id: row.id });
  } catch (e) {
    console.error('comments: post failed', e.message);
    return json({ ok: false, reason: 'busy' }, 503);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    const a = await testerAccess(request, env, now(request, env));
    if (!a) return json({ ok: false, reason: 'tester' }, 403);
    const rows = await env.DB.prepare(`SELECT ${LIST_COLUMNS} FROM comments c WHERE c.code = ? ORDER BY c.id DESC LIMIT 200`).bind(a.code).all();
    const comments = rows.results.map(({ reply_seen, x, y, ...c }) => ({ ...c, unread: !!c.reply && !reply_seen }));
    return json({ ok: true, comments });
  } catch (e) {
    return json({ ok: false, reason: 'busy' }, 503);
  }
}
