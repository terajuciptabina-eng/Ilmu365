-- Snapshot publisher ownership and commission split on each order item.
-- Existing books remain platform-owned until the Owner assigns an active Publisher.
ALTER TABLE books ADD COLUMN publisher_email TEXT;

ALTER TABLE commerce_order_items ADD COLUMN publisher_email TEXT;
ALTER TABLE commerce_order_items ADD COLUMN platform_rate_bps INTEGER NOT NULL DEFAULT 3000;
ALTER TABLE commerce_order_items ADD COLUMN publisher_share_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE commerce_order_items ADD COLUMN platform_share_minor INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_books_publisher_email ON books(publisher_email);
CREATE INDEX IF NOT EXISTS idx_order_items_publisher_email ON commerce_order_items(publisher_email);

INSERT OR IGNORE INTO system_settings (setting_key, setting_value)
VALUES ('platform_commission_bps', '3000');
