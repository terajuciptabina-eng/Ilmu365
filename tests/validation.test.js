import test from "node:test";
import assert from "node:assert/strict";
import { canPublish, slugify, validateBookInput } from "../src/validation.js";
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
test("publishing requires rights and editorial approval", () => {
  assert.equal(canPublish({ status: "published", rights_confirmed: 1, editorial_approved: 1 }), true);
  assert.equal(canPublish({ status: "published", rights_confirmed: 0, editorial_approved: 1 }), false);
  assert.equal(canPublish({ status: "draft", rights_confirmed: 0, editorial_approved: 0 }), true);
});
test("unknown fields are rejected", () => {
  assert.equal(validateBookInput({ title: "A", author: "B", category_slug: "x", is_admin: true }).ok, false);
});
