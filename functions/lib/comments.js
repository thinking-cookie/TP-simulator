// Tester comments (feature 002): limits and the shape sent to the tester and to the owner.
export const MAX_TEXT = 2000, MAX_CONTEXT = 8 * 1024, MAX_SHOT = 600 * 1024, PER_HOUR = 30;
export const STATUSES = ['open', 'fixed', 'wontfix'];

// Columns for lists: never the screenshot (the owner loads it on its own, when opening a comment).
export const LIST_COLUMNS = `c.id, c.created_at, c.text, c.x, c.y, c.target, c.status, c.reply, c.reply_at, c.reply_seen`;

export function parseContext(text) {
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}
