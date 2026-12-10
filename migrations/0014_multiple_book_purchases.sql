-- Allow a customer to own multiple separately purchased copies of the same book.
-- Keep each entitlement idempotent within its originating order.
DROP INDEX IF EXISTS idx_customer_entitlements_owner;
ALTER TABLE commerce_entitlements RENAME TO commerce_entitlements_single_copy;
CREATE TABLE commerce_entitlements (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES commerce_orders(id),
 customer_email TEXT NOT NULL COLLATE NOCASE,
 book_id TEXT NOT NULL REFERENCES books(id),
 customer_id TEXT REFERENCES customers(id),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(order_id,book_id)
);
INSERT INTO commerce_entitlements(id,order_id,customer_email,book_id,customer_id,created_at)
 SELECT id,order_id,customer_email,book_id,customer_id,created_at
 FROM commerce_entitlements_single_copy;
DROP TABLE commerce_entitlements_single_copy;
CREATE INDEX IF NOT EXISTS idx_customer_entitlements_owner ON commerce_entitlements(customer_id,book_id,created_at DESC);
