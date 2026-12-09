import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

const JWT_SECRET = "ilmu365-customer-test-secret-at-least-32-characters";
const BOOK_ID = "book-123";
const OWNER_ID = "customer-owner";
const OTHER_ID = "customer-other";

function base64url(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replaceAll("+", "-").replaceAll("/", "_");
}

async function customerToken(id) {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(JSON.stringify({
    sub: id, ver: 0, iat: now, exp: now + 3600, typ: "customer"
  }));
  const input = header + "." + payload;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(input)
  ));
  return input + "." + base64url(signature);
}

function makeEnv({ paid = true, ownerId = OWNER_ID, objectExists = true, bucket = true } = {}) {
  const queries = [];
  const objectBytes = new TextEncoder().encode("%PDF-1.7\\nILMU365 private test ebook");
  const DB = {
    prepare(sql) {
      const statement = {
        args: [],
        bind(...args) { this.args = args; return this; },
        async first() {
          queries.push({ sql, args: this.args });
          if (sql.includes("FROM customers WHERE id=?")) {
            const id = this.args[0];
            if (id !== OWNER_ID && id !== OTHER_ID) return null;
            return { id, email: id + "@example.test", display_name: id, is_active: 1, session_version: 0 };
          }
          if (sql.includes("FROM commerce_entitlements e")) {
            const [customerId, orderCustomerId, bookId] = this.args;
            if (!paid || customerId !== ownerId || orderCustomerId !== ownerId || bookId !== BOOK_ID) return null;
            return { private_ebook_key: "private/books/book-123.pdf", title: "Buku Ujian ILMU365" };
          }
          return null;
        },
        async all() {
          queries.push({ sql, args: this.args });
          if (sql.includes("FROM commerce_entitlements e")) {
            if (!paid || this.args[0] !== ownerId || this.args[1] !== ownerId) return { results: [] };
            return { results: [{ id: BOOK_ID, title: "Buku Ujian ILMU365" }] };
          }
          return { results: [] };
        }
      };
      return statement;
    }
  };
  const EBOOKS_BUCKET = {
    async get(key) {
      assert.equal(key, "private/books/book-123.pdf");
      if (!objectExists) return null;
      return { body: new Response(objectBytes).body };
    }
  };
  return { DB, JWT_SECRET, ...(bucket ? { EBOOKS_BUCKET } : {}), queries, objectBytes };
}

async function request(path, customerId, env) {
  const token = await customerToken(customerId);
  return worker.fetch(new Request("https://ilmu365.example" + path, {
    headers: { authorization: "Bearer " + token }
  }), env);
}

test("only the purchasing customer can read the private PDF", async () => {
  const env = makeEnv();
  const ownerResponse = await request("/api/customer/books/" + BOOK_ID + "/pdf", OWNER_ID, env);
  assert.equal(ownerResponse.status, 200);
  assert.ok(ownerResponse.headers.get("content-type").includes("application/pdf"));
  assert.ok(ownerResponse.headers.get("cache-control").includes("private, no-store"));
  assert.equal(await ownerResponse.text(), new TextDecoder().decode(env.objectBytes));

  const otherResponse = await request("/api/customer/books/" + BOOK_ID + "/pdf", OTHER_ID, env);
  assert.equal(otherResponse.status, 404);
  assert.deepEqual(await otherResponse.json(), { error: "Akses buku tidak tersedia untuk akaun ini." });
});

test("unpaid order cannot grant a PDF even to the order customer", async () => {
  const env = makeEnv({ paid: false });
  const response = await request("/api/customer/books/" + BOOK_ID + "/pdf", OWNER_ID, env);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Akses buku tidak tersedia untuk akaun ini." });
});

test("missing private R2 object never returns a PDF", async () => {
  const env = makeEnv({ objectExists: false });
  const response = await request("/api/customer/books/" + BOOK_ID + "/pdf", OWNER_ID, env);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Fail buku tidak ditemui." });
});

test("missing private R2 binding returns service unavailable", async () => {
  const env = makeEnv({ bucket: false });
  const response = await request("/api/customer/books/" + BOOK_ID + "/pdf", OWNER_ID, env);
  assert.equal(response.status, 503);
});

test("My Library query scopes both entitlement and paid order to the signed-in customer", async () => {
  const env = makeEnv();
  const response = await request("/api/customer/library", OWNER_ID, env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { books: [{ id: BOOK_ID, title: "Buku Ujian ILMU365" }] });
  const query = env.queries.find(item => item.sql.includes("FROM commerce_entitlements e"));
  assert.ok(query);
  assert.deepEqual(query.args, [OWNER_ID, OWNER_ID]);
  assert.ok(query.sql.includes("o.status = 'paid'"));
  assert.ok(query.sql.includes("e.customer_id = ?"));
  assert.ok(query.sql.includes("o.customer_id = ?"));
});

test("PDF endpoint rejects missing or invalid customer sessions before entitlement lookup", async () => {
  const env = makeEnv();
  const response = await worker.fetch(new Request("https://ilmu365.example/api/customer/books/" + BOOK_ID + "/pdf"), env);
  assert.equal(response.status, 401);
  assert.equal(env.queries.some(item => item.sql.includes("FROM commerce_entitlements e")), false);
});
