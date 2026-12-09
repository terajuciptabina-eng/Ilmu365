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
ALTER TABLE commerce_entitlements RENAME TO commerce_entitlements_legacy;
CREATE TABLE commerce_entitlements (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES commerce_orders(id),
 customer_email TEXT NOT NULL COLLATE NOCASE,
 book_id TEXT NOT NULL REFERENCES books(id),
 customer_id TEXT REFERENCES customers(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(customer_id,book_id)
);
INSERT INTO commerce_entitlements(id,order_id,customer_email,book_id,created_at)
 SELECT id,order_id,customer_email,book_id,created_at FROM commerce_entitlements_legacy;
DROP TABLE commerce_entitlements_legacy;
CREATE INDEX IF NOT EXISTS idx_customer_orders_owner ON commerce_orders(customer_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_entitlements_owner ON commerce_entitlements(customer_id,book_id);
