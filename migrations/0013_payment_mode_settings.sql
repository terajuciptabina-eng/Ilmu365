CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO system_settings(setting_key,setting_value,updated_by)
VALUES('toyyibpay_mode','sandbox','system-migration');
ALTER TABLE commerce_orders ADD COLUMN payment_mode TEXT NOT NULL DEFAULT 'production';
