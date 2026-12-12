-- Author portal finance: book-specific royalty terms, immutable sale snapshots and payout history.
ALTER TABLE books ADD COLUMN royalty_rate_bps INTEGER CHECK (royalty_rate_bps IS NULL OR royalty_rate_bps BETWEEN 0 AND 10000);

CREATE TABLE IF NOT EXISTS author_royalty_entries (
  id TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL UNIQUE REFERENCES commerce_order_items(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES commerce_orders(id) ON DELETE RESTRICT,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  author_profile_id TEXT NOT NULL REFERENCES author_profiles(id) ON DELETE RESTRICT,
  title_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  gross_amount_minor INTEGER NOT NULL CHECK(gross_amount_minor >= 0),
  royalty_rate_bps INTEGER NOT NULL CHECK(royalty_rate_bps BETWEEN 0 AND 10000),
  royalty_amount_minor INTEGER NOT NULL CHECK(royalty_amount_minor >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_author_royalty_profile_date ON author_royalty_entries(author_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_author_royalty_book ON author_royalty_entries(book_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_author_royalty_order ON author_royalty_entries(order_id);

CREATE TABLE IF NOT EXISTS author_payouts (
  id TEXT PRIMARY KEY,
  author_profile_id TEXT NOT NULL REFERENCES author_profiles(id) ON DELETE RESTRICT,
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL DEFAULT 'MYR' CHECK(currency='MYR'),
  payment_method TEXT NOT NULL CHECK(payment_method IN ('bank_transfer','duitnow','cash','other')),
  payment_reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  paid_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_author_payout_profile_date ON author_payouts(author_profile_id, paid_at DESC);
