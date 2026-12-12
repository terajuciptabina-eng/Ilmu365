import test from "node:test";
import assert from "node:assert/strict";
import { notificationContent, queuePaidOrderNotifications, sendZohoEmail, zohoMailConfigured } from "../src/transactional-email.js";

test("Zoho Mail sender requires all OAuth and account credentials", () => {
  assert.equal(zohoMailConfigured({}), false);
  assert.equal(zohoMailConfigured({
    ZOHO_CLIENT_ID: "client",
    ZOHO_CLIENT_SECRET: "secret",
    ZOHO_REFRESH_TOKEN: "refresh",
    ZOHO_ACCOUNT_ID: "123456"
  }), true);
});

test("Zoho Mail API refreshes OAuth token and sends HTML from the configured mailbox", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/oauth/v2/token")) {
      return Response.json({ access_token: "zoho-access-token", expires_in: 3600 });
    }
    return Response.json({
      status: { code: 200, description: "success" },
      data: { messageId: "zoho-message-123" }
    });
  };
  try {
    const messageId = await sendZohoEmail({
      ZOHO_CLIENT_ID: "client-id",
      ZOHO_CLIENT_SECRET: "client-secret",
      ZOHO_REFRESH_TOKEN: "refresh-token",
      ZOHO_ACCOUNT_ID: "987654321",
      ZOHO_ACCOUNTS_BASE_URL: "https://accounts.zoho.com",
      ZOHO_MAIL_API_BASE: "https://mail.zoho.com"
    }, {
      to: "buyer@example.com",
      subject: "Pembayaran disahkan",
      html: "<p>Terima kasih</p>"
    });
    assert.equal(messageId, "zoho-message-123");
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /accounts\.zoho\.com\/oauth\/v2\/token/);
    assert.equal(calls[0].init.method, "POST");
    assert.match(calls[1].url, /mail\.zoho\.com\/api\/accounts\/987654321\/messages/);
    assert.equal(calls[1].init.headers.authorization, "Zoho-oauthtoken zoho-access-token");
    const body = JSON.parse(calls[1].init.body);
    assert.equal(body.fromAddress, "ilmu365@hellogomogie.com");
    assert.equal(body.toAddress, "buyer@example.com");
    assert.equal(body.mailFormat, "html");
    assert.equal(body.askReceipt, "no");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("paid order queues one buyer receipt and aggregated notices for assigned authors and active platform publishers", async () => {
  const order = {
    id: "order-123",
    customer_name: "Buyer Example",
    customer_email: "buyer@example.com",
    subtotal_minor: 2990,
    currency: "MYR",
    payment_reference: "invoice-123",
    paid_at: "2026-12-12T10:00:00.000Z",
    status: "paid"
  };
  const rows = [
    { title_snapshot: "Buku A", unit_price_minor: 1000, quantity: 1, author_email: "author@example.com", author_name: "Author A" },
    { title_snapshot: "Buku B", unit_price_minor: 1990, quantity: 1, author_email: "author@example.com", author_name: "Author A" },
    { title_snapshot: "Buku C", unit_price_minor: 0, quantity: 1, author_email: null, author_name: null }
  ];
  const inserts = [];
  const DB = {
    prepare(sql) {
      return {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          return sql.includes("FROM commerce_orders WHERE id=?") ? order : null;
        },
        async run() { return { success: true }; },
        async all() {
          if (sql.includes("FROM commerce_order_items oi JOIN books b")) return { results: rows };
          if (sql.includes("FROM admin_users WHERE role IN ('super_admin','publisher')")) return { results: [{ email: "admin@example.com", display_name: "Admin" }, { email: "publisher@example.com", display_name: "Publisher" }] };
          return { results: [] };
        }
      };
    },
    async batch(statements) {
      inserts.push(...statements.map(statement => ({ sql: statement.sql, args: statement.args })));
      return statements.map(() => ({ success: true }));
    }
  };
  const result = await queuePaidOrderNotifications(order.id, { DB }, { paid_total_minor: 3090, payment_fee_minor: 100 });
  assert.deepEqual(result, { queued: 4 });
  assert.equal(inserts.length, 4);
  assert.ok(inserts.every(row => row.sql.includes("INSERT OR IGNORE INTO commerce_email_outbox")));
  const buyer = inserts.find(row => row.args[2] === "buyer_receipt");
  const author = inserts.find(row => row.args[2] === "author_sale");
  const admin = inserts.find(row => row.args[2] === "admin_sale" && row.args[3] === "admin@example.com");
  const publisher = inserts.find(row => row.args[2] === "admin_sale" && row.args[3] === "publisher@example.com");
  assert.equal(buyer.args[3], "buyer@example.com");
  assert.equal(author.args[3], "author@example.com");
  assert.equal(admin.args[3], "admin@example.com");
  assert.equal(publisher.args[3], "publisher@example.com");
  const buyerPayload = JSON.parse(buyer.args[4]);
  const authorPayload = JSON.parse(author.args[4]);
  assert.equal(buyerPayload.items.length, 3);
  assert.equal(buyerPayload.total_minor, 3090);
  assert.equal(buyerPayload.book_subtotal_minor, 2990);
  assert.equal(buyerPayload.payment_fee_minor, 100);
  assert.equal(authorPayload.items.length, 2);
  assert.equal(authorPayload.total_minor, 2990);
  assert.equal(authorPayload.customer_name, "Buyer Example");
});

test("free order queues buyer library confirmation but does not report a seller sale", async () => {
  const inserts = [];
  const DB = {
    prepare(sql) {
      return {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          return sql.includes("FROM commerce_orders WHERE id=?")
            ? { id: "free-order", customer_name: "Free Buyer", customer_email: "free@example.com", subtotal_minor: 0, currency: "MYR", status: "paid" }
            : null;
        },
        async run() { return { success: true }; },
        async all() {
          return { results: [{ title_snapshot: "Buku Percuma", unit_price_minor: 0, quantity: 1, author_email: "author@example.com", author_name: "Author" }] };
        }
      };
    },
    async batch(statements) {
      inserts.push(...statements.map(statement => statement.args));
      return statements.map(() => ({ success: true }));
    }
  };
  const result = await queuePaidOrderNotifications("free-order", { DB });
  assert.deepEqual(result, { queued: 1 });
  assert.equal(inserts[0][2], "buyer_receipt");
  assert.equal(inserts.length, 1);
});


test("admin sale notification uses an administrative report rather than seller wording", () => {
  const content = notificationContent({
    notification_type: "admin_sale",
    payload_json: JSON.stringify({
      order_id: "order-admin-1",
      customer_name: "Buyer Example",
      total_minor: 2500,
      items: [{ title: "Buku Ujian", quantity: 1, line_total_minor: 2500 }]
    })
  });
  assert.equal(content.subject, "Notifikasi jualan baharu — ILMU 365");
  assert.match(content.html, /LAPORAN PENTADBIR/);
  assert.match(content.html, /Jumlah pesanan/);
  assert.match(content.html, /Buyer Example/);
  assert.doesNotMatch(content.html, /NOTIS PENJUAL|Jumlah jualan buku anda/);
});
