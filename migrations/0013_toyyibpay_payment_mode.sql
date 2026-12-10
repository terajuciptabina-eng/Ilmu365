ALTER TABLE commerce_orders ADD COLUMN payment_mode TEXT CHECK(payment_mode IN ('sandbox','production'));

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO system_settings (setting_key, setting_value)
VALUES ('toyyibpay_mode', 'sandbox');
