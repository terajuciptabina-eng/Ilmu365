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
