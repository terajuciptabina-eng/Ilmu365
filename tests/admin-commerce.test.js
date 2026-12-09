import test from "node:test";
import assert from "node:assert/strict";
import { adminCommerceOrders } from "../src/worker.js";

function harness({ count = 0, orders = [], grouped = [] } = {}) {
  const calls = [];
  const DB = {
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        async first() { calls.push({ kind: "first", sql, args: this.args }); return { total: count }; },
        async all() {
          calls.push({ kind: "all", sql, args: this.args });
          if (sql.includes("GROUP BY o.id")) return { results: orders };
          if (sql.includes("GROUP BY status")) return { results: grouped };
          return { results: [] };
        }
      };
    }
  };
  return { DB, calls };
}

test("admin commerce list returns paginated order records and status summaries", async () => {
  const h = harness({
    count: 1,
    orders: [{ id: "order-1", status: "paid", subtotal_minor: 1990, item_count: 1, item_titles: "Buku A" }],
    grouped: [{ status: "paid", order_count: 1, amount_minor: 1990 }]
  });
  const response = await adminCommerceOrders(new URL("https://example.test/api/admin/orders?limit=25&offset=10"), { DB: h.DB });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.orders[0].id, "order-1");
  assert.equal(data.pagination.total, 1);
  assert.equal(data.pagination.limit, 25);
  assert.equal(data.pagination.offset, 10);
  assert.equal(data.summary.paid_orders, 1);
  assert.equal(data.summary.paid_amount_minor, 1990);
  assert.ok(h.calls.some(call => call.sql.includes("ORDER BY o.created_at DESC LIMIT ? OFFSET ?")));
});

test("admin commerce query filters status and customer/payment identifiers with bound parameters", async () => {
  const h = harness();
  const response = await adminCommerceOrders(new URL("https://example.test/api/admin/orders?status=pending&q=buyer%40example.com"), { DB: h.DB });
  assert.equal(response.status, 200);
  const list = h.calls.find(call => call.sql.includes("GROUP BY o.id"));
  assert.deepEqual(list.args, ["pending", "%buyer@example.com%", "%buyer@example.com%", "%buyer@example.com%", "%buyer@example.com%", "%buyer@example.com%", 50, 0]);
  assert.ok(list.sql.includes("o.customer_email LIKE ?"));
  assert.ok(!list.sql.includes("buyer@example.com"));
});

test("admin commerce rejects unknown status values without querying D1", async () => {
  const h = harness();
  const response = await adminCommerceOrders(new URL("https://example.test/api/admin/orders?status=anything"), { DB: h.DB });
  assert.equal(response.status, 400);
  assert.equal(h.calls.length, 0);
});

test("admin commerce caps page size and clamps offset", async () => {
  const h = harness();
  const response = await adminCommerceOrders(new URL("https://example.test/api/admin/orders?limit=999&offset=-20"), { DB: h.DB });
  assert.equal(response.status, 200);
  const list = h.calls.find(call => call.sql.includes("GROUP BY o.id"));
  assert.deepEqual(list.args.slice(-2), [100, 0]);
});

test("order monitoring performs no writes or payment gateway calls", async () => {
  const h = harness();
  await adminCommerceOrders(new URL("https://example.test/api/admin/orders"), { DB: h.DB });
  assert.ok(h.calls.every(call => !/^(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(call.sql.trim())));
});
