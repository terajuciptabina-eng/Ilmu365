CREATE TABLE IF NOT EXISTS admin_users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('super_admin','editor','publisher','finance')),
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
 session_version INTEGER NOT NULL DEFAULT 0, last_login_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_admin_users_active ON admin_users(is_active,role);
CREATE TABLE IF NOT EXISTS commerce_orders (
 id TEXT PRIMARY KEY, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL COLLATE NOCASE,
 customer_phone TEXT NOT NULL, subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor>=0),
 currency TEXT NOT NULL DEFAULT 'MYR' CHECK(currency='MYR'),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','failed','cancelled','refunded')),
 bill_code TEXT UNIQUE, payment_reference TEXT, paid_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS commerce_order_items (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES commerce_orders(id),
 book_id TEXT NOT NULL REFERENCES books(id), title_snapshot TEXT NOT NULL,
 unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor>=0), quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity BETWEEN 1 AND 10)
);
CREATE TABLE IF NOT EXISTS commerce_entitlements (
 id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES commerce_orders(id),
 customer_email TEXT NOT NULL COLLATE NOCASE, book_id TEXT NOT NULL REFERENCES books(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), UNIQUE(customer_email,book_id)
);
CREATE INDEX IF NOT EXISTS idx_commerce_orders_email ON commerce_orders(customer_email,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commerce_items_order ON commerce_order_items(order_id);

CREATE TABLE IF NOT EXISTS admin_login_attempts (
 id TEXT PRIMARY KEY, identity_key TEXT NOT NULL,
 attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_window ON admin_login_attempts(identity_key,attempted_at);
