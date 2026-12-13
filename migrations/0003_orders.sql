-- Feature 004 (online payment): upgrades a database created before it. Apply once to each existing database:
--   npx wrangler d1 execute tp-trainer-preview --remote --file=migrations/0003_orders.sql
--   npx wrangler d1 execute tp-trainer         --remote --file=migrations/0003_orders.sql
-- New databases get all of this from schema.sql. Running it twice fails on the ALTERs (columns exist), which is harmless.
ALTER TABLE tokens ADD COLUMN email_key TEXT NOT NULL DEFAULT '';
ALTER TABLE tokens ADD COLUMN email TEXT NOT NULL DEFAULT '';

-- Orders (same as in schema.sql).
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
