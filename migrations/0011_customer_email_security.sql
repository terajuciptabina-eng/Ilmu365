ALTER TABLE customers ADD COLUMN email_verified_at TEXT;

CREATE TABLE IF NOT EXISTS customer_email_tokens (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE,
  purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','password_reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_customer_email_tokens_owner
  ON customer_email_tokens(customer_id,purpose,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_email_tokens_expiry
  ON customer_email_tokens(expires_at);
