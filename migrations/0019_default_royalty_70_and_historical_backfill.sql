-- ILMU365 default author royalty policy: 70% author / 30% platform.
-- Preserve explicit per-book overrides; only books without a configured rate receive 70%.
UPDATE books
SET royalty_rate_bps = 7000
WHERE royalty_rate_bps IS NULL;

-- Backfill royalty ledger entries for all historical paid sales of books
-- assigned to an active author. order_item_id uniqueness makes this idempotent.
-- Use the original payment timestamp so the ledger reflects the sale date.
INSERT OR IGNORE INTO author_royalty_entries (
  id, order_item_id, order_id, book_id, author_profile_id,
  title_snapshot, quantity, gross_amount_minor, royalty_rate_bps,
  royalty_amount_minor, created_at
)
SELECT
  lower(hex(randomblob(16))),
  oi.id,
  oi.order_id,
  oi.book_id,
  ap.id,
  oi.title_snapshot,
  oi.quantity,
  (oi.unit_price_minor * oi.quantity),
  b.royalty_rate_bps,
  CAST(((oi.unit_price_minor * oi.quantity * b.royalty_rate_bps) + 5000) / 10000 AS INTEGER),
  COALESCE(o.paid_at, o.created_at, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
FROM commerce_order_items oi
JOIN commerce_orders o ON o.id = oi.order_id AND o.status = 'paid'
JOIN books b ON b.id = oi.book_id
JOIN author_profiles ap ON ap.id = b.author_profile_id AND ap.status = 'active'
WHERE b.royalty_rate_bps IS NOT NULL;
