CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 display_name TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
 session_version INTEGER NOT NULL DEFAULT 0,
 last_login_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_customers_active ON customers(is_active);
CREATE TABLE IF NOT EXISTS customer_login_attempts (
 id TEXT PRIMARY KEY,
 identity_key TEXT NOT NULL,
 attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_customer_login_attempts_window ON customer_login_attempts(identity_key,attempted_at);
ALTER TABLE commerce_orders ADD COLUMN customer_id TEXT REFERENCES customers(id);
ALTER TABLE commerce_entitlements ADD COLUMN customer_id TEXT REFERENCES customers(id);
CREATE INDEX IF NOT EXISTS idx_customer_orders_owner ON commerce_orders(customer_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_entitlements_owner ON commerce_entitlements(customer_id,book_id);
