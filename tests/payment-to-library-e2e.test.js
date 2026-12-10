import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const CUSTOMER_ID = "customer-test-ngo-001";
const ORDER_ID = "0123456789abcdef01234567";
const BILL_CODE = "TEST-BILL-NGO-001";
const BOOK_ID = "ILM009";
const JWT_SECRET = "test-only-jwt-secret-at-least-32-characters-long";
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n% ILM009 TEST EBOOK\n%%EOF");

const base64url = value => btoa(String.fromCharCode(...new Uint8Array(value)))
  .replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");

async function customerToken() {
  const header = base64url(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(new TextEncoder().encode(JSON.stringify({
    sub: CUSTOMER_ID, ver: 0, iat: now, exp: now + 3600, typ: "customer"
  })));
  const input = header + "." + payload;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(input));
  return input + "." + base64url(signature);
}

function createHarness() {
  const state = {
    order: {
      id: ORDER_ID, bill_code: BILL_CODE, status: "pending",
      customer_id: CUSTOMER_ID, customer_email: "ngo-buyer@example.test",
      subtotal_minor: 990, payment_reference: null, payment_mode: "sandbox"
    },
    entitlement: false,
    book: {
      id: BOOK_ID, title: "NGO ATAU POLIS? Siapa Memberikan Mereka Kuasa?",
      slug: "ngo-atau-polis", author: "Sukhairi bin Napiah",
      description: "Test-only published ebook fixture",
      cover_path: "assets/covers/ngo-atau-polis-cover.svg",
      currency: "MYR", price_minor: 990, private_ebook_key: "test/ILM009.pdf",
      status: "published", rights_confirmed: 1, price_set: 1
    },
    customer: {
      id: CUSTOMER_ID, email: "ngo-buyer@example.test",
      display_name: "NGO Test Buyer", phone: "0123456789",
      is_active: 1, session_version: 0, email_verified_at: null
    }
  };
  const DB = {
    prepare(sql) {
      const statement = {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          if (sql.includes("SELECT * FROM commerce_orders")) {
            return state.order.id === this.args[0] && state.order.bill_code === this.args[1]
              ? { ...state.order } : null;
          }
          if (sql.includes("SELECT status FROM commerce_orders")) {
            return state.order.id === this.args[0] && state.order.bill_code === this.args[1]
              ? { status: state.order.status } : null;
          }
          if (sql.includes("FROM customers WHERE id=?")) return { ...state.customer };
          if (sql.includes("FROM commerce_entitlements e JOIN commerce_orders o") &&
              sql.includes("b.private_ebook_key")) {
            return state.entitlement && state.order.status === "paid"
              ? { private_ebook_key: state.book.private_ebook_key, title: state.book.title }
              : null;
          }
          return null;
        },
        async all() {
          if (sql.includes("SELECT DISTINCT b.id") &&
              sql.includes("FROM commerce_entitlements e")) {
            if (!state.entitlement || state.order.status !== "paid") return { results: [] };
            return { results: [{
              id: state.book.id, slug: state.book.slug, title: state.book.title,
              author: state.book.author, description: state.book.description,
              cover_path: state.book.cover_path, currency: state.book.currency,
              price_minor: state.book.price_minor,
              purchased_at: "2026-12-10T00:00:00.000Z", order_id: state.order.id
            }] };
          }
          return { results: [] };
        },
        async run() { return { success: true }; }
      };
      return statement;
    },
    async batch(statements) {
      assert.equal(statements.length, 2);
      assert.match(statements[0].sql, /UPDATE commerce_orders SET status='paid'/);
      assert.match(statements[1].sql, /INSERT OR IGNORE INTO commerce_entitlements/);
      state.order.status = "paid";
      state.order.payment_reference = "TEST-INVOICE-001";
      state.entitlement = true;
      return statements.map(() => ({ success: true }));
    }
  };
  const EBOOKS_BUCKET = {
    async head(key) { return key === state.book.private_ebook_key ? { size: PDF_BYTES.length } : null; },
    async get(key) {
      return key === state.book.private_ebook_key
        ? { body: new Response(PDF_BYTES).body, size: PDF_BYTES.length }
        : null;
    }
  };
  const env = {
    DB, EBOOKS_BUCKET, JWT_SECRET,
    TOYYIBPAY_SANDBOX_SECRET_KEY: "test-only-toyyibpay-secret",
    TOYYIBPAY_SANDBOX_CATEGORY_CODE: "test-category",
    TOYYIBPAY_MODE: "production",
    ALLOWED_ORIGINS: "https://ilmu365.example"
  };
  return { env, state };
}

test("simulated successful NGO payment grants one entitlement visible in My Library and unlocks its private PDF", async () => {
  const { env, state } = createHarness();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.ok(String(url).includes("https://dev.toyyibpay.com/index.php/api/getBillTransactions"));
    const form = new URLSearchParams(init.body);
    assert.equal(form.get("billCode"), BILL_CODE);
    assert.equal(form.get("userSecretKey"), "test-only-toyyibpay-secret");
    return Response.json([{
      billpaymentStatus: "1",
      billpaymentAmount: "9.90",
      order_id: ORDER_ID,
      billpaymentInvoiceNo: "TEST-INVOICE-001"
    }]);
  };

  try {
    assert.equal(state.order.status, "pending");
    assert.equal(state.entitlement, false);

    const callbackForm = new FormData();
    callbackForm.set("order_id", ORDER_ID);
    callbackForm.set("billcode", BILL_CODE);
    const callback = await worker.fetch(new Request("https://ilmu365.example/api/payments/callback", {
      method: "POST", body: callbackForm
    }), env);
    assert.equal(callback.status, 200);
    assert.deepEqual(await callback.json(), { success: true, paid: true });
    assert.equal(state.order.status, "paid");
    assert.equal(state.entitlement, true);

    const token = await customerToken();
    const library = await worker.fetch(new Request("https://ilmu365.example/api/customer/library", {
      headers: { authorization: "Bearer " + token }
    }), env);
    assert.equal(library.status, 200);
    const libraryBody = await library.json();
    assert.equal(libraryBody.books.length, 1);
    assert.equal(libraryBody.books[0].id, BOOK_ID);
    assert.equal(libraryBody.books[0].title, state.book.title);
    assert.equal(libraryBody.books[0].order_id, ORDER_ID);

    const pdf = await worker.fetch(new Request("https://ilmu365.example/api/customer/books/" + BOOK_ID + "/pdf", {
      headers: { authorization: "Bearer " + token }
    }), env);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.match(pdf.headers.get("content-disposition"), /inline/);
    assert.deepEqual(new Uint8Array(await pdf.arrayBuffer()), PDF_BYTES);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
