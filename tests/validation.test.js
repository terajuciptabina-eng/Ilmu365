import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canTransitionStatus, slugify, validateBookInput } from "../src/validation.js";
import { validateEditorialSource } from "../src/editorial-sources.js";

test("slugify produces URL-safe slugs", () => {
  assert.equal(slugify("Sejarah Melayu & Tamadun"), "sejarah-melayu-tamadun");
  assert.equal(slugify("  "), "");
});
test("book creation requires title, author and category", () => {
  assert.equal(validateBookInput({ title: "Buku" }).ok, false);
  assert.equal(validateBookInput({ title: "Buku", author: "Penulis", category_slug: "sejarah" }).ok, true);
});
test("price is integer sen and cannot be negative", () => {
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", price_minor: 990 }).ok, true);
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", price_minor: 9.9 }).ok, false);
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", price_minor: -1 }).ok, false);
});
test("only internal asset paths are accepted", () => {
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", cover_path: "covers/a.webp" }).ok, true);
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", cover_path: "https://example.com/a.webp" }).ok, false);
});
test("editorial workflow requires review and approval before publishing", () => {
  const approved = { rights_confirmed: 1, editorial_approved: 1, price_set: 1 };
  assert.equal(canTransitionStatus("draft", "review", approved), true);
  assert.equal(canTransitionStatus("draft", "published", approved), false);
  assert.equal(canTransitionStatus("review", "approved", approved), true);
  assert.equal(canTransitionStatus("approved", "published", approved), true);
  assert.equal(canTransitionStatus("review", "published", approved), false);
  assert.equal(canTransitionStatus("published", "archived", approved), true);
  assert.equal(canTransitionStatus("archived", "published", approved), false);
});
test("rights and editorial approval are mandatory for approval", () => {
  assert.equal(canTransitionStatus("review", "approved", { rights_confirmed: 0, editorial_approved: 1 }), false);
  assert.equal(canTransitionStatus("review", "approved", { rights_confirmed: 1, editorial_approved: 0 }), false);
});
test("unknown fields are rejected", () => {
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", is_admin: true }).ok, false);
});

test("blank price remains distinct from an explicitly free book", () => {
  const pending = validateBookInput({ title: "A", author: "B", category_slug: "x", price_minor: null });
  const free = validateBookInput({ title: "A", author: "B", category_slug: "x", price_minor: 0 });
  assert.equal(pending.ok, true);
  assert.equal(pending.value.price_minor, 0);
  assert.equal(pending.value.price_set, 0);
  assert.equal(free.ok, true);
  assert.equal(free.value.price_minor, 0);
  assert.equal(free.value.price_set, 1);
});

test("a book cannot be published without an explicitly set price", () => {
  const rightsAndEditorialApproved = { rights_confirmed: 1, editorial_approved: 1 };
  assert.equal(canTransitionStatus("approved", "published", { ...rightsAndEditorialApproved, price_set: 0 }), false);
  assert.equal(canTransitionStatus("approved", "published", { ...rightsAndEditorialApproved, price_set: 1 }), true);
});

test("editorial source requires a valid HTTP(S) URL and recognised source type", () => {
  const valid = validateEditorialSource({ source_type: "law", title: "Akta Contoh", source_url: "https://lom.agc.gov.my/act-view.php?type=pub&lang=BI&no=123" });
  assert.equal(valid.ok, true);
  assert.equal(valid.value.verification_status, undefined);
  assert.equal(validateEditorialSource({ source_type: "law", title: "Akta", source_url: "javascript:alert(1)" }).ok, false);
  assert.equal(validateEditorialSource({ source_type: "unknown", title: "Akta", source_url: "https://example.com" }).ok, false);
});
test("editorial source rejects credentials, malformed dates and unknown fields", () => {
  assert.equal(validateEditorialSource({ source_type: "academic", title: "Kajian", source_url: "https://user:pass@example.com" }).ok, false);
  assert.equal(validateEditorialSource({ source_type: "news", title: "Berita", source_url: "https://example.com", published_date: "09/12/2026" }).ok, false);
  assert.equal(validateEditorialSource({ source_type: "news", title: "Berita", source_url: "https://example.com", verified: true }).ok, false);
});
test("editorial source partial update accepts verification decisions only", () => {
  const result = validateEditorialSource({ verification_status: "verified", verification_notes: "Semakan silang selesai." }, { partial: true });
  assert.equal(result.ok, true);
  assert.equal(result.value.verification_status, "verified");
  assert.equal(validateEditorialSource({ verification_status: "approved" }, { partial: true }).ok, false);
});

test("per-book royalty rate defaults to 70 percent and accepts manual overrides", () => {
  const base = { title: "A", author: "B", category_slug: "x" };
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: 0 }).value.royalty_rate_bps, 0);
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: 7000 }).value.royalty_rate_bps, 7000);
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: 10000 }).value.royalty_rate_bps, 10000);
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: null }).value.royalty_rate_bps, 7000);
  assert.equal(validateBookInput(base).value.royalty_rate_bps, undefined);
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: 10001 }).ok, false);
  assert.equal(validateBookInput({ ...base, royalty_rate_bps: 7.5 }).ok, false);
});

test("historical royalty migration defaults old books and backfills paid sales idempotently", () => {
  const sql = readFileSync(new URL("../migrations/0019_default_royalty_70_and_historical_backfill.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("UPDATE books"));
  assert.ok(sql.includes("SET royalty_rate_bps = 7000"));
  assert.ok(sql.includes("WHERE royalty_rate_bps IS NULL;"));
  assert.ok(sql.includes("INSERT OR IGNORE INTO author_royalty_entries"));
  assert.ok(sql.includes("commerce_orders o ON o.id = oi.order_id AND o.status = 'paid'"));
  assert.ok(sql.includes("ap.status = 'active'"));
  assert.ok(sql.includes("oi.id"));
  assert.ok(sql.includes("b.royalty_rate_bps"));
});
