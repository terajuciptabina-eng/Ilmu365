import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("price migration defaults to pending and preserves known priced records", () => {
  const sql = readFileSync(new URL("../migrations/0003_add_price_set_flag.sql", import.meta.url), "utf8");
  assert.match(sql, /price_set INTEGER NOT NULL DEFAULT 0/);
  assert.match(sql, /WHERE status = 'published' OR price_minor > 0/);
});
