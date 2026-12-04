-- D1 schema for access control (feature 001). Apply with:
--   npx wrangler d1 execute tp-trainer --local  --file=schema.sql   (local dev)
--   npx wrangler d1 execute tp-trainer --remote --file=schema.sql   (Cloudflare)
-- All times are milliseconds since 1970 (server time).

-- One free trial per normalised email address.
CREATE TABLE IF NOT EXISTS trials (
  email_key  TEXT PRIMARY KEY,          -- SHA-256 of the normalised email
  email      TEXT NOT NULL,             -- normalised email, for the owner (reset, support)
  used       INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- Sign-up confirmations: a 6-digit code and a backup link secret, both stored hashed.
CREATE TABLE IF NOT EXISTS codes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email_key  TEXT NOT NULL,
  email      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  link_hash  TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  used       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS codes_by_email ON codes (email_key, id);

-- Paid access tokens issued by the owner.
CREATE TABLE IF NOT EXISTS tokens (
  code       TEXT PRIMARY KEY,          -- TP-XXXX-XXXX
  id         TEXT NOT NULL UNIQUE,      -- short public id, used in labels
  plan       TEXT NOT NULL,
  days       INTEGER NOT NULL,
  issued_at  INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,          -- issued_at + days
  revoked    INTEGER NOT NULL DEFAULT 0,
  note       TEXT NOT NULL DEFAULT ''   -- owner's label; never sent to players
);

-- Devices signed in with a token (at most 2 per token, enforced on insert).
CREATE TABLE IF NOT EXISTS token_devices (
  code     TEXT NOT NULL,
  dev_id   TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (code, dev_id)
);

-- Fixed-window rate limits: key like 'signup-email:<email_key>' or 'login-ip:<ip>'.
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL
);
