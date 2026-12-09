import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionStatus, slugify, validateBookInput } from "../src/validation.js";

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
