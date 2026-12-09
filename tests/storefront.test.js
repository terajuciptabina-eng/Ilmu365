import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const books = JSON.parse(readFileSync(new URL("../data/books.json", import.meta.url), "utf8"));
const categories = JSON.parse(readFileSync(new URL("../data/categories.json", import.meta.url), "utf8"));

test("catalogue contains the agreed 30 unique subject categories", () => {
  assert.equal(categories.length, 30);
  assert.equal(new Set(categories).size, categories.length);
});

test("demonstration books have unique IDs and valid category references", () => {
  assert.ok(books.length > 0);
  assert.equal(new Set(books.map(book => book.id)).size, books.length);
  for (const book of books) {
    assert.ok(book.title && book.author && book.description, "book metadata is complete");
    assert.ok(categories.includes(book.category), book.title + " references an unknown category");
    assert.ok(Number.isFinite(book.price) && book.price >= 0, book.title + " has an invalid price");
    assert.ok(Number.isInteger(book.cover) && book.cover >= 1 && book.cover <= 8, book.title + " has an invalid cover variant");
  }
});

test("sample catalogue does not contain duplicate title-author pairs", () => {
  const pairs = books.map(book => (book.title + "|" + book.author).toLocaleLowerCase("ms"));
  assert.equal(new Set(pairs).size, pairs.length);
});
