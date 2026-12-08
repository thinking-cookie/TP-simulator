// Fixed-window counters in D1 (table rate_limits).

// Counts one hit and returns true if it is within the limit.
export async function hit(env, key, limit, windowMs, t) {
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN window_start <= ?2 - ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN window_start <= ?2 - ?3 THEN ?2 ELSE window_start END
     RETURNING count`).bind(key, t, windowMs).first();
  return row.count <= limit;
}

// True if the key has already reached the limit in the current window (does not count a hit).
export async function blocked(env, key, limit, windowMs, t) {
  const row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE key = ?').bind(key).first();
  return !!row && row.window_start > t - windowMs && row.count >= limit;
}
