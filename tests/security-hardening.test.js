import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { adminAuthRoute } from "../src/auth.js";
import { readFile } from "node:fs/promises";

function makeDb() {
  const state = { admins: [], audits: [] };
  return {
    state,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async first() {
          if (sql.includes("COUNT(*) AS total FROM admin_users")) return { total: state.admins.length };
          if (sql.includes("FROM admin_users WHERE id=?")) return state.admins.find(user => user.id === values[0]) || null;
          return null;
        },
        async run() {
          if (sql.startsWith("INSERT INTO admin_users")) {
            if (state.admins.length) return { meta: { changes: 0 } };
            const [id, email, display_name, password_hash] = values;
            state.admins.push({ id, email, display_name, password_hash, role: "super_admin", is_active: 1, session_version: 0 });
            return { meta: { changes: 1 } };
          }
          if (sql.startsWith("INSERT INTO admin_audit")) state.audits.push(values);
          return { meta: { changes: 1 } };
        }
      };
    }
  };
}

function bootstrapRequest() {
  return new Request("https://api.example.com/api/admin/auth/bootstrap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      bootstrap_secret: "one-time-test-bootstrap-secret",
      email: "owner@example.com",
      name: "ILMU365 Owner",
      password: "a-long-test-password-123"
    })
  });
}

test("concurrent first-owner bootstrap creates exactly one super admin", async () => {
  const DB = makeDb();
  const env = { DB, JWT_SECRET: "x".repeat(48), ILMU365_ADMIN_BOOTSTRAP_SECRET: "one-time-test-bootstrap-secret" };
  const url = new URL("https://api.example.com/api/admin/auth/bootstrap");
  const results = await Promise.all([
    adminAuthRoute(bootstrapRequest(), url, env),
    adminAuthRoute(bootstrapRequest(), url, env)
  ]);
  assert.deepEqual(results.map(response => response.status).sort(), [201, 409]);
  assert.equal(DB.state.admins.length, 1);
  assert.equal(DB.state.admins[0].role, "super_admin");
  assert.notEqual(DB.state.admins[0].password_hash, "a-long-test-password-123");
  assert.equal(DB.state.audits.length, 1);
});

test("authenticated non-super-admin is denied admin API access", async () => {
  const DB = makeDb();
  const env = { DB, JWT_SECRET: "x".repeat(48), ILMU365_ADMIN_BOOTSTRAP_SECRET: "one-time-test-bootstrap-secret" };
  const response = await adminAuthRoute(bootstrapRequest(), new URL("https://api.example.com/api/admin/auth/bootstrap"), env);
  assert.equal(response.status, 201);
  const payload = await response.json();
  DB.state.admins[0].role = "editor";
  const denied = await worker.fetch(new Request("https://api.example.com/api/admin/books", {
    headers: { authorization: "Bearer " + payload.token }
  }), env);
  assert.equal(denied.status, 403);
});

test("payment settlement fails closed for non-pending orders and only inserts entitlements for paid orders", async () => {
  const source = await readFile(new URL("../src/payments.js", import.meta.url), "utf8");
  assert.match(source, /if\(order\.status!==\"pending\"\)return \{paid:false/);
  assert.match(source, /WHERE oi\.order_id=\? AND o\.status='paid'/);
  assert.match(source, /confirmed\?\.status===\"paid\"/);
});

test("Cloudflare bootstrap script does not reference removed Access allow-list variables", async () => {
  const source = await readFile(new URL("../scripts/bootstrap-cloudflare.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /adminEmails|ADMIN_EMAILS|ACCESS_TEAM_DOMAIN|ACCESS_AUD/);
});

test("production workflow does not read ToyyibPay credentials from GitHub Secrets", async () => {
  const source = await readFile(new URL("../.github/workflows/cloudflare-api.yml", import.meta.url), "utf8");
  assert.doesNotMatch(source, /secrets\.TOYYIBPAY_SECRET_KEY|secrets\.TOYYIBPAY_CATEGORY_CODE/);
  assert.match(source, /d1 migrations apply ilmu365-db --remote/);
});
