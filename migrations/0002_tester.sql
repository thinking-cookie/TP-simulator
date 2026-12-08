-- Feature 002 (tester role): upgrades a database created before it. Apply once to each existing database:
--   npx wrangler d1 execute tp-trainer-preview --remote --file=migrations/0002_tester.sql
--   npx wrangler d1 execute tp-trainer         --remote --file=migrations/0002_tester.sql
-- New databases get all of this from schema.sql. Running it twice fails on the ALTER (column exists), which is harmless.
ALTER TABLE tokens ADD COLUMN kind TEXT NOT NULL DEFAULT 'paid';

-- Tester comments (same as in schema.sql).
CREATE TABLE IF NOT EXISTS comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL,                 -- tester token
  created_at  INTEGER NOT NULL,
  text        TEXT NOT NULL,
  x           REAL,                          -- tap position as fractions of the window (0–1)
  y           REAL,
  target      TEXT NOT NULL DEFAULT '',      -- what was tapped, e.g. "driving view" or "button #restart 'Restart'"
  context     TEXT NOT NULL DEFAULT '{}',    -- JSON: map, course, settings, car, demerits, panel text, device
  shot        TEXT,                          -- JPEG data URL of the driving view with the pin, or NULL
  status      TEXT NOT NULL DEFAULT 'open',  -- 'open' | 'fixed' | 'wontfix'
  reply       TEXT NOT NULL DEFAULT '',
  reply_at    INTEGER,
  reply_seen  INTEGER NOT NULL DEFAULT 1     -- 0 while the tester hasn't opened a new reply
);
CREATE INDEX IF NOT EXISTS comments_by_code ON comments (code, id);
CREATE INDEX IF NOT EXISTS comments_by_status ON comments (status, id);
