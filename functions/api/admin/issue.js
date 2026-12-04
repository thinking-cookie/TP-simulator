// POST /api/admin/issue { days, plan, note } → { code, id, issued_at, expires_at, link }
// The plan's days count from now (when the token is issued).
import { json, readJson, now, tokenCode, shortId, DAY } from '../../lib/util.js';

export async function onRequestPost({ request, env }) {
  const t = now(request, env), b = await readJson(request);
  const days = Math.floor(Number(b.days));
  if (!(days >= 1 && days <= 366)) return json({ ok: false, reason: 'days' }, 400);
  const plan = String(b.plan || `${days} days`).slice(0, 60), note = String(b.note || '').slice(0, 200);
  for (let i = 0; i < 5; i++) {
    const code = tokenCode(), id = shortId(), expires = t + days * DAY;
    const r = await env.DB.prepare('INSERT OR IGNORE INTO tokens (code, id, plan, days, issued_at, expires_at, note) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(code, id, plan, days, t, expires, note).run();
    if (r.meta.changes) return json({ ok: true, code, id, plan, days, issued_at: t, expires_at: expires, link: `${new URL(request.url).origin}/start?t=${code}` });
  }
  return json({ ok: false, reason: 'retry' }, 500);
}
