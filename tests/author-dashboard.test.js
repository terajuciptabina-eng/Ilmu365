import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { authorHtml } from "../src/author-dashboard.js";

const customer = { id: "customer-1", email: "reader@example.com", display_name: "Reader", phone: "", is_active: 1, session_version: 0, email_verified_at: null };
const profile = { id: "author-1", email: customer.email, display_name: "Nama Pena", bio: "Penulis ujian", status: "active", created_at: "2026-12-01T00:00:00.000Z", updated_at: "2026-12-01T00:00:00.000Z" };
const book = { id: "11111111-1111-4111-8111-111111111111", title: "Buku Tugasan", status: "review", cover_path: null, private_ebook_key: null };
const assignedId = book.id;
const secret = "author-dashboard-test-secret-which-is-long-enough";
const b64 = value => btoa(String.fromCharCode(...new TextEncoder().encode(value))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
async function customerToken() {
  const header = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64(JSON.stringify({ sub: customer.id, ver: 0, iat: now, exp: now + 3600, typ: "customer" }));
  const input = header + "." + payload;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(input))))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return input + "." + signature;
}
function makeEnv({ assigned = true } = {}) {
  const calls = [];
  const DB = {
    prepare(sql) {
      const statement = {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          calls.push({ method: "first", sql, args: this.args });
          if (sql.includes("FROM customers WHERE id=?")) return customer;
          if (sql.includes("FROM categories WHERE slug=? AND is_active=1")) return { slug: "renovasi" };
          if (sql.includes("FROM author_profiles WHERE customer_id=?")) return profile;
          if (sql.includes("SELECT id,title,status,cover_path,private_ebook_key FROM books")) return assigned && this.args[0] === assignedId ? book : null;
          if (sql.includes("COUNT(DISTINCT oi.id)")) return { sale_lines: 2, units_sold: 3, gross_sales_minor: 6000 };
          if (sql.includes("SUM(re.royalty_amount_minor)")) return { total: 1200 };
          if (sql.includes("SUM(amount_minor)")) return { total: 400 };
          return null;
        },
        async all() {
          calls.push({ method: "all", sql, args: this.args });
          if (sql.includes("FROM books b LEFT JOIN categories")) return { results: assigned ? [{ id: assignedId, title: book.title, status: "review", sales_count: 3, gross_sales_minor: 6000, royalty_earned_minor: 1200, royalty_rate_bps: 2000, cover_path: null }] : [] };
          if (sql.includes("SELECT o.id AS order_id")) return { results: [{ order_id: "order-1", paid_at: "2026-12-10T00:00:00.000Z", title_snapshot: book.title, quantity: 1, unit_price_minor: 2000 }] };
          if (sql.includes("SELECT re.id,re.order_id")) return { results: [{ id: "royalty-1", order_id: "order-1", title_snapshot: book.title, gross_amount_minor: 2000, royalty_rate_bps: 2000, royalty_amount_minor: 400, created_at: "2026-12-10T00:00:00.000Z" }] };
          if (sql.includes("FROM author_payouts")) return { results: [{ id: "payout-1", amount_minor: 400, payment_method: "bank_transfer", payment_reference: "TX-1", paid_at: "2026-12-11T00:00:00.000Z" }] };
          if (sql.includes("FROM ebook_versions")) return { results: [{ id: "version-1", version_number: 1, file_size: 1024, uploaded_by: customer.email, uploaded_at: "2026-12-10T00:00:00.000Z", is_active: 1, qc_status: "passed", qc_report_json: "{}", page_count: 10 }] };
          return { results: [] };
        },
        async run() { calls.push({ method: "run", sql, args: this.args }); return { success: true, meta: { changes: 1 } }; }
      };
      return statement;
    }
  };
  return { DB, JWT_SECRET: secret, ALLOWED_ORIGINS: "https://ilmu365.hellogomogie.com", calls, EBOOKS_BUCKET: { async put(){ throw new Error("Upload should not be reached for unassigned books"); } } };
}
async function request(path, token, init = {}) {
  return worker.fetch(new Request("https://ilmu365.hellogomogie.com" + path, {
    ...init,
    headers: { ...(init.headers || {}), ...(token ? { authorization: "Bearer " + token } : {}) }
  }), init.env);
}

test("author synopsis paste joins visual line wraps but preserves paragraph and list breaks", () => {
  const match = authorHtml.match(/function normalizeSynopsisPaste\\(value\\)\\{[\\s\\S]*?\\}\\n/);
  assert.ok(match, "synopsis paste normalizer is present");
  const normalize = new Function(match[0].replace(/\\n$/, "") + "; return normalizeSynopsisPaste;")();
  assert.equal(
    normalize("Beberapa hari selepas pulang dari\\nPulau Masa, Loket Masa yang\\ndiberikan oleh Tuan Zaman.\\n\\nGerbang itu terbuka."),
    "Beberapa hari selepas pulang dari Pulau Masa, Loket Masa yang diberikan oleh Tuan Zaman.\\n\\nGerbang itu terbuka."
  );
  assert.equal(normalize("Bab 1\\n• Perkara pertama\\n• Perkara kedua"), "Bab 1\\n• Perkara pertama\\n• Perkara kedua");
});

test("author dashboard UI exposes overview, books, sales, royalties, payments and profile sections", () => {
  for (const label of ["Ringkasan", "Buku Saya", "Jualan", "Royalti", "Rekod Bayaran", "Profil Penulis"]) assert.ok(authorHtml.includes(label));
  assert.ok(authorHtml.includes("/api/author/dashboard"));
  assert.ok(authorHtml.includes("/api/author/books/"));
  assert.ok(authorHtml.includes("Hantar manuskrip untuk semakan"));
  assert.ok(authorHtml.includes("Nama pena"));
  assert.ok(authorHtml.includes("Penulis tidak boleh meluluskan atau menerbitkan buku sendiri"));
});

test("author dashboard constrains page width and keeps mobile navigation inside the viewport", () => {
  assert.ok(authorHtml.includes("html,body{width:100%;max-width:100%;overflow-x:hidden}"));
  assert.ok(authorHtml.includes(".layout{width:100%;min-width:0}"));
  assert.ok(authorHtml.includes(".nav{width:100%;min-width:0;max-width:100%"));
  assert.ok(authorHtml.includes("overflow-x:auto;overflow-y:hidden"));
  assert.ok(authorHtml.includes("grid-template-columns:minmax(0,1fr)"));
  assert.ok(authorHtml.includes("max-width:1240px"));
});

test("author API requires a signed-in ILMU365 account", async () => {
  const env = makeEnv();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/profile"), env);
  assert.equal(response.status, 401);
});

test("author dashboard returns only the signed-in author's assigned books and own finance data", async () => {
  const env = makeEnv();
  const token = await customerToken();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/dashboard", { headers: { authorization: "Bearer " + token } }), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.profile.display_name, "Nama Pena");
  assert.equal(body.books.length, 1);
  assert.equal(body.books[0].id, assignedId);
  assert.equal(body.books[0].royalty_rate_bps, 2000);
  assert.equal(body.finance.summary.units_sold, 3);
  assert.equal(body.finance.summary.royalty_balance_minor, 800);
  assert.equal(body.finance.sales.length, 1);
  assert.equal(body.finance.royalties.length, 1);
  assert.equal(body.finance.payouts.length, 1);
  assert.ok(env.calls.some(call => call.sql.includes("WHERE b.author_profile_id=?")));
});

test("author cannot inspect or upload a book that Admin has not assigned to them", async () => {
  const env = makeEnv({ assigned: false });
  const token = await customerToken();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/books/" + assignedId + "/versions", { headers: { authorization: "Bearer " + token } }), env);
  assert.equal(response.status, 404);
  const upload = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/books/" + assignedId + "/ebook", { method: "PUT", headers: { authorization: "Bearer " + token, "content-type": "application/pdf" }, body: "%PDF-1.7" }), env);
  assert.equal(upload.status, 404);
});

test("author manuscript history omits private R2 object keys", async () => {
  const env = makeEnv();
  const token = await customerToken();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/books/" + assignedId + "/versions", { headers: { authorization: "Bearer " + token } }), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.versions[0].qc_status, "passed");
  assert.equal(Object.hasOwn(body.versions[0], "object_key"), false);
});

test("author cannot change account security roles or application status through profile editing", async () => {
  const env = makeEnv();
  const token = await customerToken();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/profile", {
    method: "PUT", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ display_name: "Nama Pena Baharu", role: "super_admin", status: "active" })
  }), env);
  assert.equal(response.status, 400);
});

test("author payout recording endpoint remains behind Admin authentication", async () => {
  const env = makeEnv();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/admin/authors/" + "11111111-1111-4111-8111-111111111111" + "/payouts", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount_minor: 1000, payment_method: "bank_transfer" })
  }), env);
  assert.equal(response.status, 401);
});

test("author can create a self-submitted book without an Admin assignment", async () => {
  const env = makeEnv({ assigned: false });
  const token = await customerToken();
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/books", {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ title: "Panduan Renovasi", category_slug: "renovasi", description: "Panduan praktikal." })
  }), env);
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.status, "draft");
  assert.equal(body.created, true);
  assert.ok(env.calls.some(call => call.sql.includes("INSERT INTO books") && call.args.includes("author-1")));
});

test("author dashboard includes own submitted books while profile approval is pending", async () => {
  const env = makeEnv();
  const token = await customerToken();
  const pendingProfile = { ...profile, status: "pending" };
  const originalPrepare = env.DB.prepare.bind(env.DB);
  env.DB.prepare = sql => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM author_profiles WHERE customer_id=?")) {
      const first = statement.first.bind(statement);
      statement.first = async () => ({ ...pendingProfile });
    }
    return statement;
  };
  const response = await worker.fetch(new Request("https://ilmu365.hellogomogie.com/api/author/dashboard", {
    headers: { authorization: "Bearer " + token }
  }), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.profile.status, "pending");
  assert.equal(body.books.length, 1);
  assert.equal(body.finance.summary.units_sold, 0);
});
