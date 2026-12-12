import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("price migration defaults to pending and preserves known priced records", () => {
  const sql = readFileSync(new URL("../migrations/0003_add_price_set_flag.sql", import.meta.url), "utf8");
  assert.match(sql, /price_set INTEGER NOT NULL DEFAULT 0/);
  assert.match(sql, /WHERE status = 'published' OR price_minor > 0/);
});

test("manuscript version migration preserves legacy private ebook objects", () => {
  const sql = readFileSync(new URL("../migrations/0007_manuscript_version_history.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS ebook_versions/);
  assert.match(sql, /UNIQUE \(book_id, version_number\)/);
  assert.match(sql, /WHERE private_ebook_key IS NOT NULL/);
  assert.match(sql, /INSERT OR IGNORE INTO ebook_versions/);
  assert.match(sql, /idx_ebook_versions_one_active/);
});

test("manuscript QC migration adds persisted report fields", () => {
  const sql = readFileSync(new URL("../migrations/0008_manuscript_quality_control.sql", import.meta.url), "utf8");
  assert.match(sql, /qc_status/);
  assert.match(sql, /qc_report_json/);
  assert.match(sql, /page_count/);
});

test("admin and commerce migration creates dedicated roles, orders and entitlement tables", () => {
  const sql = readFileSync(new URL("../migrations/0009_admin_auth_commerce.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS admin_users/);
  assert.match(sql, /super_admin/);
  assert.match(sql, /session_version/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS commerce_orders/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS commerce_entitlements/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS admin_login_attempts/);
});

test("customer phone migration adds an optional profile phone without affecting existing accounts", () => {
  const sql = readFileSync(new URL("../migrations/0012_customer_phone.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE customers ADD COLUMN phone TEXT/);
});

test("customer email security migration stores verification state and single-use token digests", () => {
  const sql = readFileSync(new URL("../migrations/0011_customer_email_security.sql", import.meta.url), "utf8");
  assert.match(sql, /email_verified_at/);
  assert.match(sql, /customer_email_tokens/);
  assert.match(sql, /token_hash TEXT NOT NULL UNIQUE/);
  assert.match(sql, /purpose IN \('verify_email','password_reset'\)/);
  assert.match(sql, /expires_at TEXT NOT NULL/);
  assert.match(sql, /consumed_at TEXT/);
});

test("ToyyibPay payment mode migration pins each order to its environment", () => {
  const sql = readFileSync(new URL("../migrations/0013_toyyibpay_payment_mode.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE commerce_orders ADD COLUMN payment_mode TEXT/);
  assert.match(sql, /CHECK\(payment_mode IN \('sandbox','production'\)\)/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS system_settings/);
  assert.match(sql, /VALUES \('toyyibpay_mode', 'sandbox'\)/);
});

test("multiple-purchase migration preserves entitlements while allowing same book across separate orders", () => {
  const sql = readFileSync(new URL("../migrations/0014_multiple_book_purchases.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("ALTER TABLE commerce_entitlements RENAME TO commerce_entitlements_single_copy"));
  assert.ok(sql.includes("FROM commerce_entitlements_single_copy"));
  assert.ok(sql.includes("UNIQUE(order_id,book_id)"));
  assert.ok(!sql.replace(/^\s*--.*$/gm, "").includes("UNIQUE(customer_id,book_id)"));
  assert.ok(sql.includes("DROP TABLE commerce_entitlements_single_copy"));
  assert.ok(sql.includes("INSERT OR IGNORE INTO commerce_entitlements"));
  assert.ok(sql.includes("WHERE o.status='paid' AND o.customer_id IS NOT NULL"));
});

test("transactional email outbox migration is idempotent and retryable", () => {
  const sql = readFileSync(new URL("../migrations/0015_transactional_email_outbox.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS commerce_email_outbox/);
  assert.match(sql, /UNIQUE\(order_id, notification_type, recipient_email\)/);
  assert.match(sql, /notification_type IN \('buyer_receipt','seller_sale'\)/);
  assert.match(sql, /status IN \('pending','sending','sent','failed'\)/);
  assert.match(sql, /attempt_count INTEGER NOT NULL DEFAULT 0/);
  assert.match(sql, /provider_message_id TEXT/);
  assert.match(sql, /idx_commerce_email_outbox_delivery/);
});

test("author identity migration separates author profiles from system admin roles", () => {
  const sql = readFileSync(new URL("../migrations/0016_author_identity.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS author_profiles/);
  assert.match(sql, /customer_id TEXT UNIQUE REFERENCES customers/);
  assert.match(sql, /admin_user_id TEXT UNIQUE REFERENCES admin_users/);
  assert.match(sql, /CHECK \(\(customer_id IS NOT NULL AND admin_user_id IS NULL\) OR \(customer_id IS NULL AND admin_user_id IS NOT NULL\)\)/);
  assert.match(sql, /ALTER TABLE books ADD COLUMN author_profile_id/);
  assert.match(sql, /status IN \('pending','active','rejected','suspended'\)/);
});

test("author and admin sale notification migration preserves the outbox and expands supported notification types", () => {
  const sql = readFileSync(new URL("../migrations/0017_author_admin_sale_notifications.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE commerce_email_outbox RENAME TO commerce_email_outbox_legacy/);
  assert.match(sql, /'buyer_receipt','seller_sale','author_sale','admin_sale'/);
  assert.match(sql, /INSERT INTO commerce_email_outbox/);
  assert.match(sql, /DROP TABLE commerce_email_outbox_legacy/);
  assert.match(sql, /UNIQUE\(order_id, notification_type, recipient_email\)/);
});

test("author finance migration stores book-specific royalty terms, immutable paid-sale snapshots and payout history", () => {
  const sql = readFileSync(new URL("../migrations/0018_author_dashboard_finance.sql", import.meta.url), "utf8");
  assert.match(sql, /royalty_rate_bps INTEGER CHECK/);
  assert.match(sql, /author_royalty_entries/);
  assert.match(sql, /order_item_id TEXT NOT NULL UNIQUE/);
  assert.match(sql, /royalty_rate_bps INTEGER NOT NULL CHECK/);
  assert.match(sql, /author_payouts/);
  assert.match(sql, /payment_method IN \('bank_transfer','duitnow','cash','other'\)/);
  assert.match(sql, /amount_minor INTEGER NOT NULL CHECK\(amount_minor > 0\)/);
});
