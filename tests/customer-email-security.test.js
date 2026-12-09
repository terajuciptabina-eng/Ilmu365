import test from "node:test";
import assert from "node:assert/strict";
import { customerAuthRoute } from "../src/customer-auth.js";

const JWT_SECRET = "ilmu365-test-secret-at-least-thirty-two-characters";
const FROM = "ILMU365 <accounts@example.test>";

function createDb(seed = []) {
  const customers = new Map(seed.map(user => [user.email, { session_version: 0, is_active: 1, ...user }]));
  const tokens = new Map();
  return {
    customers, tokens,
    prepare(sql) {
      const statement = { args: [], bind(...args) { this.args = args; return this; } };
      statement.first = async () => {
        if (sql.includes("SELECT id FROM customers WHERE email=?")) {
          const user = customers.get(String(statement.args[0]).toLowerCase());
          return user ? { id: user.id } : null;
        }
        if (sql.includes("SELECT COUNT(*) AS total FROM customer_email_tokens")) {
          const [id, purpose, since] = statement.args;
          return { total: [...tokens.values()].filter(t => t.customer_id === id && t.purpose === purpose && t.created_at >= since).length };
        }
        if (sql.includes("SELECT id,email,display_name,is_active,session_version,email_verified_at FROM customers WHERE email=?") ||
            sql.includes("SELECT id,email,display_name,is_active FROM customers WHERE email=?") ||
            sql.includes("SELECT id,email,display_name,password_hash,is_active,session_version,email_verified_at FROM customers WHERE email=?")) {
          return customers.get(String(statement.args[0]).toLowerCase()) || null;
        }
        if (sql.includes("UPDATE customer_email_tokens SET consumed_at=?") && sql.includes("RETURNING customer_id,email")) {
          const [consumedAt, hash, purpose, now] = statement.args;
          const row = tokens.get(hash);
          if (!row || row.purpose !== purpose || row.consumed_at || row.expires_at <= now) return null;
          row.consumed_at = consumedAt;
          return { customer_id: row.customer_id, email: row.email };
        }
        return null;
      };
      statement.run = async () => {
        if (sql.includes("INSERT INTO customers")) {
          const [id, email, display_name, password_hash] = statement.args;
          customers.set(email, { id, email, display_name, password_hash, is_active: 1, session_version: 0, email_verified_at: null });
        } else if (sql.includes("INSERT INTO customer_email_tokens")) {
          const [id, customer_id, email, purpose, token_hash, expires_at] = statement.args;
          tokens.set(token_hash, { id, customer_id, email, purpose, token_hash, expires_at, consumed_at: null, created_at: new Date().toISOString() });
        } else if (sql.includes("UPDATE customer_email_tokens SET consumed_at=? WHERE customer_id=?")) {
          const [at, customerId, purpose] = statement.args;
          for (const row of tokens.values()) if (row.customer_id === customerId && row.purpose === purpose && !row.consumed_at) row.consumed_at = at;
        } else if (sql.includes("UPDATE customers SET email_verified_at=")) {
          const [at, id] = statement.args;
          for (const user of customers.values()) if (user.id === id) user.email_verified_at ||= at;
        } else if (sql.includes("UPDATE customers SET password_hash=")) {
          const [hash, id] = statement.args;
          for (const user of customers.values()) if (user.id === id) { user.password_hash = hash; user.session_version += 1; }
        }
        return { success: true, meta: { changes: 1 } };
      };
      return statement;
    }
  };
}

async function invoke(path, body, env) {
  return customerAuthRoute(new Request("https://ilmu365.example" + path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  }), new URL("https://ilmu365.example" + path), env);
}
function extractToken(html, parameter) {
  const match = html.match(new RegExp("[?]" + parameter + "=([A-Za-z0-9_-]+)"));
  assert.ok(match, "email contains a one-time action link");
  return match[1];
}

test("registration sends a verification link and stores only a token digest", async () => {
  const DB = createDb();
  const env = { DB, JWT_SECRET, CUSTOMER_EMAIL_VERIFICATION: "true", RESEND_API_KEY: "resend_test_key", CUSTOMER_EMAIL_FROM: FROM };
  const originalFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, options) => { sent.push({ url, options }); return Response.json({ id: "email_test" }, { status: 200 }); };
  try {
    const response = await invoke("/api/customer/auth/register", { name: "Pelanggan Ujian", email: "buyer@example.test", password: "password-123" }, env);
    const data = await response.json();
    assert.equal(response.status, 201);
    assert.equal(data.verification_required, true);
    assert.equal(data.token, undefined);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, "https://api.resend.com/emails");
    assert.equal(sent[0].options.headers.authorization, "Bearer resend_test_key");
    const email = JSON.parse(sent[0].options.body);
    const token = extractToken(email.html, "verify_email");
    const stored = [...DB.tokens.values()][0];
    assert.equal(stored.purpose, "verify_email");
    assert.notEqual(stored.token_hash, token);
    assert.equal(DB.customers.get("buyer@example.test").email_verified_at, null);
  } finally { globalThis.fetch = originalFetch; }
});

test("email verification token is one-time and marks the account verified", async () => {
  const DB = createDb();
  const env = { DB, JWT_SECRET, CUSTOMER_EMAIL_VERIFICATION: "true", RESEND_API_KEY: "resend_test_key", CUSTOMER_EMAIL_FROM: FROM };
  const originalFetch = globalThis.fetch;
  let html = "";
  globalThis.fetch = async (_url, options) => { html = JSON.parse(options.body).html; return Response.json({ id: "email_test" }); };
  try {
    await invoke("/api/customer/auth/register", { name: "Pelanggan Ujian", email: "buyer@example.test", password: "password-123" }, env);
    const token = extractToken(html, "verify_email");
    const first = await invoke("/api/customer/auth/verify-email", { token }, env);
    assert.equal(first.status, 200);
    assert.ok(DB.customers.get("buyer@example.test").email_verified_at);
    const second = await invoke("/api/customer/auth/verify-email", { token }, env);
    assert.equal(second.status, 400);
  } finally { globalThis.fetch = originalFetch; }
});

test("forgot password response does not reveal whether an email exists", async () => {
  const DB = createDb([{ id: "customer-1", email: "known@example.test", display_name: "Known", password_hash: "old", is_active: 1 }]);
  const env = { DB, JWT_SECRET, RESEND_API_KEY: "resend_test_key", CUSTOMER_EMAIL_FROM: FROM };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id: "email_test" });
  try {
    const known = await invoke("/api/customer/auth/forgot-password", { email: "known@example.test" }, env);
    const unknown = await invoke("/api/customer/auth/forgot-password", { email: "missing@example.test" }, env);
    assert.equal(known.status, 200);
    assert.deepEqual(await known.json(), await unknown.json());
  } finally { globalThis.fetch = originalFetch; }
});

test("password reset consumes the link and revokes existing sessions", async () => {
  const DB = createDb([{ id: "customer-1", email: "known@example.test", display_name: "Known", password_hash: "old", is_active: 1 }]);
  const env = { DB, JWT_SECRET, RESEND_API_KEY: "resend_test_key", CUSTOMER_EMAIL_FROM: FROM };
  const originalFetch = globalThis.fetch;
  let html = "";
  globalThis.fetch = async (_url, options) => { html = JSON.parse(options.body).html; return Response.json({ id: "email_test" }); };
  try {
    await invoke("/api/customer/auth/forgot-password", { email: "known@example.test" }, env);
    const token = extractToken(html, "reset_password");
    const reset = await invoke("/api/customer/auth/reset-password", { token, password: "new-password-456" }, env);
    assert.equal(reset.status, 200);
    assert.notEqual(DB.customers.get("known@example.test").password_hash, "old");
    assert.equal(DB.customers.get("known@example.test").session_version, 1);
    const reused = await invoke("/api/customer/auth/reset-password", { token, password: "another-password-789" }, env);
    assert.equal(reused.status, 400);
  } finally { globalThis.fetch = originalFetch; }
});

test("verification mode refuses registration when email delivery is not configured", async () => {
  const DB = createDb();
  const env = { DB, JWT_SECRET, CUSTOMER_EMAIL_VERIFICATION: "true" };
  const response = await invoke("/api/customer/auth/register", { name: "Pelanggan Ujian", email: "buyer@example.test", password: "password-123" }, env);
  assert.equal(response.status, 503);
  assert.equal(DB.customers.size, 0);
});
