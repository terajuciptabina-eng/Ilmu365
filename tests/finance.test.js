import test from "node:test";
import assert from "node:assert/strict";
import { getCommissionSettings, updateCommissionSettings } from "../src/finance.js";

function dbHarness(initial = "3000") {
  const store = { platform_commission_bps: initial };
  const DB = {
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() {
          if (sql.includes("SELECT setting_value, updated_at, updated_by")) return { setting_value: store.platform_commission_bps, updated_at: "2026-12-12T00:00:00Z", updated_by: "owner@example.com" };
          return null;
        }
      };
    },
    async batch(statements) {
      // The first statement is the upsert for the commission rate.
      const values = statements[0].args || [];
      return statements.map(() => ({ success: true }));
    }
  };
  const originalPrepare = DB.prepare.bind(DB);
  DB.prepare = sql => {
    const statement = originalPrepare(sql);
    const bind = statement.bind;
    statement.bind = (...args) => { statement.args = args; bind(...args); return statement; };
    if (sql.includes("INSERT INTO system_settings")) {
      const first = statement.first;
      statement.first = async () => { store.platform_commission_bps = statement.args[0]; return first(); };
    }
    return statement;
  };
  return { DB, store };
}

test("commission settings default to 30% platform and 70% publisher", async () => {
  const { DB } = dbHarness();
  const response = await getCommissionSettings({ DB });
  assert.deepEqual(await response.json(), {
    platform_commission_bps: 3000,
    publisher_share_bps: 7000,
    updated_at: "2026-12-12T00:00:00Z",
    updated_by: "owner@example.com"
  });
});

test("commission setting rejects values outside 0 to 100 percent", async () => {
  const { DB } = dbHarness();
  const response = await updateCommissionSettings(new Request("https://example.test", {
    method: "PUT", headers: { "content-type": "application/json" },
    body: JSON.stringify({ platform_commission_bps: 10001 })
  }), { DB }, "owner@example.com");
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /antara 0% hingga 100%/);
});
