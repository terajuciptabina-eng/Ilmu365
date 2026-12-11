CREATE TABLE IF NOT EXISTS commerce_email_outbox (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES commerce_orders(id),
  notification_type TEXT NOT NULL CHECK(notification_type IN ('buyer_receipt','seller_sale')),
  recipient_email TEXT NOT NULL COLLATE NOCASE,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  last_error TEXT,
  provider_message_id TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(order_id, notification_type, recipient_email)
);
CREATE INDEX IF NOT EXISTS idx_commerce_email_outbox_delivery
  ON commerce_email_outbox(status, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS idx_commerce_email_outbox_order
  ON commerce_email_outbox(order_id, notification_type);
