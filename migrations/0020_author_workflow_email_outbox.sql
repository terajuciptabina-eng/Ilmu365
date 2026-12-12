-- Reliable outbox for author workflow notifications, separate from order-linked commerce mail.
CREATE TABLE IF NOT EXISTS author_email_outbox (
  id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  author_profile_id TEXT NOT NULL,
  book_id TEXT,
  recipient_email TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT,
  provider_message_id TEXT,
  last_error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_author_email_outbox_pending
ON author_email_outbox(status,next_attempt_at,created_at);
