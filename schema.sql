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
  note       TEXT NOT NULL DEFAULT '',  -- owner's label; never sent to players
  email_key  TEXT NOT NULL DEFAULT '',  -- buyer's email key (feature 004), to extend the same token on renewal; '' if issued by hand
  email      TEXT NOT NULL DEFAULT ''   -- buyer's normalised email (feature 004), for the receipt and /admin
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

-- Online payments (feature 004): one row per checkout. Paid orders issue or extend a token.
CREATE TABLE IF NOT EXISTS orders (
  id           TEXT PRIMARY KEY,               -- random, sent to the payment company as the reference
  email_key    TEXT NOT NULL,
  email        TEXT NOT NULL,
  plan_id      TEXT NOT NULL,
  days         INTEGER NOT NULL,
  amount       INTEGER NOT NULL,               -- in cents, from functions/lib/plans.js
  currency     TEXT NOT NULL,
  provider     TEXT NOT NULL,                  -- 'stripe', 'fake' (local checks)
  provider_ref TEXT,                           -- the payment company's checkout id
  payment_ref  TEXT,                           -- the payment company's payment id (refunds arrive with it)
  status       TEXT NOT NULL DEFAULT 'pending',-- 'pending' | 'paid' | 'refunded' | 'expired'
  token_code   TEXT,                           -- the token issued or extended
  renewal      INTEGER NOT NULL DEFAULT 0,
  test         INTEGER NOT NULL DEFAULT 0,     -- paid in the payment company's test mode
  created_at   INTEGER NOT NULL,
  paid_at      INTEGER,
  refunded_at  INTEGER
);
CREATE INDEX IF NOT EXISTS orders_by_ref ON orders (provider_ref);
CREATE INDEX IF NOT EXISTS orders_by_payment ON orders (payment_ref);
CREATE INDEX IF NOT EXISTS orders_by_email ON orders (email_key, created_at);
CREATE INDEX IF NOT EXISTS tokens_by_email ON tokens (email_key);
