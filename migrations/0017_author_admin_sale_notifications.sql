-- Extend the transactional outbox for author and platform-owner sale notices.
ALTER TABLE commerce_email_outbox RENAME TO commerce_email_outbox_legacy;
CREATE TABLE commerce_email_outbox (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES commerce_orders(id),
  notification_type TEXT NOT NULL CHECK(notification_type IN ('buyer_receipt','seller_sale','author_sale','admin_sale')),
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
INSERT INTO commerce_email_outbox
  (id,order_id,notification_type,recipient_email,payload_json,status,attempt_count,next_attempt_at,last_error,provider_message_id,sent_at,created_at,updated_at)
SELECT id,order_id,notification_type,recipient_email,payload_json,status,attempt_count,next_attempt_at,last_error,provider_message_id,sent_at,created_at,updated_at
FROM commerce_email_outbox_legacy;
DROP TABLE commerce_email_outbox_legacy;
CREATE INDEX IF NOT EXISTS idx_commerce_email_outbox_delivery
  ON commerce_email_outbox(status, next_attempt_at, created_at);
CREATE INDEX IF NOT EXISTS idx_commerce_email_outbox_order
  ON commerce_email_outbox(order_id, notification_type);
