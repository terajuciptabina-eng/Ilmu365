import test from "node:test";
import assert from "node:assert/strict";
import { paymentRoute } from "../src/payments.js";

function makeHarness({ transaction, initialStatus = "pending" } = {}) {
  const order = {
    id: "a1b2c3d4e5f60718293a4b5c", bill_code: "bill-123", status: initialStatus,
    customer_id: "customer-123", customer_email: "buyer@example.com",
    subtotal_minor: 1990, payment_mode: "sandbox"
  };
  let batchCalls = 0;
  let gatewayCalls = 0;
  const DB = {
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          if (sql.includes("SELECT bill_code FROM commerce_orders")) {
            return order.id === this.args[0] ? { bill_code: order.bill_code } : null;
          }
          if (sql.includes("SELECT * FROM commerce_orders")) {
            return order.id === this.args[0] && order.bill_code === this.args[1] ? { ...order } : null;
          }
          if (sql.includes("SELECT status FROM commerce_orders")) {
            return order.id === this.args[0] && order.bill_code === this.args[1] ? { status: order.status } : null;
          }
          return null;
        }
      };
    },
    async batch(statements) {
      batchCalls++;
      // Simulate the conditional D1 order update and the entitlement INSERT.
      order.status = "paid";
      return statements.map(() => ({ success: true }));
    }
  };
  const env = { DB, TOYYIBPAY_SANDBOX_SECRET_KEY: "test-secret", TOYYIBPAY_SANDBOX_CATEGORY_CODE: "test-category", TOYYIBPAY_MODE: "production" };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    gatewayCalls++;
    assert.match(String(url), /getBillTransactions/);
    const form = new URLSearchParams(init.body);
    assert.equal(form.get("billCode"), "bill-123");
    return Response.json(transaction === undefined ? [] : transaction);
  };
  async function callback() {
    const form = new FormData();
    form.set("order_id", "a1b2c3d4e5f60718293a4b5c");
    form.set("billcode", "bill-123");
    return paymentRoute(new Request("https://ilmu365.example/api/payments/callback", { method: "POST", body: form }), new URL("https://ilmu365.example/api/payments/callback"), env);
  }
  async function verify() {
    return paymentRoute(new Request("https://ilmu365.example/api/payments/verify", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ order_id: "a1b2c3d4e5f60718293a4b5c" })
    }), new URL("https://ilmu365.example/api/payments/verify"), env);
  }
  return { order, DB, env, callback, verify, counts: () => ({ batchCalls, gatewayCalls }), restore: () => { globalThis.fetch = originalFetch; } };
}

test("forged successful-looking callback cannot grant entitlement without ToyyibPay transaction", async () => {
  const h = makeHarness({ transaction: [] });
  try {
    const response = await h.callback();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, paid: false });
    assert.equal(h.order.status, "pending");
    assert.deepEqual(h.counts(), { batchCalls: 0, gatewayCalls: 1 });
  } finally { h.restore(); }
});

test("failed or pending ToyyibPay transaction cannot grant entitlement", async () => {
  for (const status of ["2", "pending", "failed"]) {
    const h = makeHarness({ transaction: [{ billpaymentStatus: status, billpaymentAmount: "19.90", order_id: "a1b2c3d4e5f60718293a4b5c" }] });
    try {
      const response = await h.verify();
      assert.equal(response.status, 200);
      assert.equal((await response.json()).paid, false);
      assert.equal(h.order.status, "pending");
      assert.equal(h.counts().batchCalls, 0);
    } finally { h.restore(); }
  }
});

test("successful transaction with mismatched amount or order reference cannot grant entitlement", async () => {
  const cases = [
    [{ billpaymentStatus: "1", billpaymentAmount: "9.90", order_id: "a1b2c3d4e5f60718293a4b5c" }],
    [{ billpaymentStatus: "1", billpaymentAmount: "19.90", order_id: "another-order" }]
  ];
  for (const transaction of cases) {
    const h = makeHarness({ transaction });
    try {
      const response = await h.verify();
      assert.equal((await response.json()).paid, false);
      assert.equal(h.order.status, "pending");
      assert.equal(h.counts().batchCalls, 0);
    } finally { h.restore(); }
  }
});

test("customer-paid FPX fee is excluded when matching the order bill amount", async () => {
  const h = makeHarness({ transaction: [{
    billpaymentStatus: "1", billpaymentAmount: "20.90",
    transactionCharge: "1.00", chargeOn: "Amount",
    billExternalReferenceNo: "a1b2c3d4e5f60718293a4b5c", order_id: "a1b2c3d4e5f60718293a4b5c",
    billpaymentInvoiceNo: "invoice-with-fpx-fee"
  }] });
  try {
    const response = await h.verify();
    assert.deepEqual(await response.json(), { paid: true, orderId: "a1b2c3d4e5f60718293a4b5c", billCode: "bill-123" });
    assert.equal(h.order.status, "paid");
    assert.equal(h.counts().batchCalls, 1);
  } finally { h.restore(); }
});

test("unexpected extra amount without a declared customer-paid fee cannot settle order", async () => {
  const h = makeHarness({ transaction: [{
    billpaymentStatus: "1", billpaymentAmount: "20.90",
    order_id: "a1b2c3d4e5f60718293a4b5c", billpaymentInvoiceNo: "invoice-incorrect-amount"
  }] });
  try {
    const response = await h.verify();
    assert.equal((await response.json()).paid, false);
    assert.equal(h.order.status, "pending");
    assert.equal(h.counts().batchCalls, 0);
  } finally { h.restore(); }
});

test("verified successful ToyyibPay transaction settles order and creates entitlement once", async () => {
  const h = makeHarness({ transaction: [{
    billpaymentStatus: "1", billpaymentAmount: "19.90",
    order_id: "a1b2c3d4e5f60718293a4b5c", billpaymentInvoiceNo: "invoice-123"
  }] });
  try {
    const response = await h.callback();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, paid: true });
    assert.equal(h.order.status, "paid");
    assert.equal(h.counts().batchCalls, 1);
  } finally { h.restore(); }
});

test("already-paid order is idempotent and does not call gateway or create a second entitlement", async () => {
  const h = makeHarness({ initialStatus: "paid" });
  try {
    const response = await h.callback();
    assert.deepEqual(await response.json(), {
      success: true, paid: true
    });
    assert.deepEqual(h.counts(), { batchCalls: 0, gatewayCalls: 0 });
  } finally { h.restore(); }
});

test("unknown order or mismatched bill code cannot be settled", async () => {
  const h = makeHarness({ transaction: [{ billpaymentStatus: "1", billpaymentAmount: "19.90", order_id: "a1b2c3d4e5f60718293a4b5c" }] });
  try {
    const form = new FormData();
    form.set("order_id", "a1b2c3d4e5f60718293a4b5c");
    form.set("billcode", "attacker-bill");
    const response = await paymentRoute(
      new Request("https://ilmu365.example/api/payments/callback", { method: "POST", body: form }),
      new URL("https://ilmu365.example/api/payments/callback"),
      { ...h.env, DB: h.DB }
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).paid, false);
  } finally { h.restore(); }
});

test("payment return resolves the stored bill code from the opaque order reference", async () => {
  const h = makeHarness({ transaction: [{ billpaymentStatus: "1", billpaymentAmount: "19.90", order_id: "a1b2c3d4e5f60718293a4b5c", billpaymentInvoiceNo: "invoice-return" }] });
  try {
    const response = await h.verify();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { paid: true, orderId: "a1b2c3d4e5f60718293a4b5c", billCode: "bill-123" });
    assert.equal(h.order.status, "paid");
    assert.equal(h.counts().batchCalls, 1);
  } finally { h.restore(); }
});
