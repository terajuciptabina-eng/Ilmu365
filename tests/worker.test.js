import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

function database() {
  return {
    prepare(sql) {
      return {
        bind() { return this; },
        async first() {
          if (sql.includes("COUNT(*)")) return { total: 0 };
          return { ok: 1 };
        },
        async all() { return { results: [] }; },
        async run() { return { success: true }; }
      };
    }
  };
}
const env = {
  DB: database(),
  ALLOWED_ORIGINS: "https://ilmu365.example",
  ACCESS_TEAM_DOMAIN: "example.cloudflareaccess.com",
  ACCESS_AUD: "test-audience",
  ADMIN_EMAILS: "admin@example.com"
};

test("health endpoint confirms D1 connectivity", async () => {
  const response = await worker.fetch(new Request("https://api.example.com/api/health"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", database: "connected" });
});

test("public categories endpoint returns a structured collection", async () => {
  const response = await worker.fetch(new Request("https://api.example.com/api/categories"), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { categories: [] });
});

test("public catalogue endpoint returns pagination metadata", async () => {
  const response = await worker.fetch(new Request("https://api.example.com/api/books?limit=10"), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.books, []);
  assert.deepEqual(body.pagination, { total: 0, limit: 10, offset: 0 });
});

test("unconfigured origins are rejected", async () => {
  const response = await worker.fetch(new Request("https://api.example.com/api/health", { headers: { Origin: "https://attacker.example" } }), env);
  assert.equal(response.status, 403);
});

test("admin API rejects requests without a Cloudflare Access assertion", async () => {
  const response = await worker.fetch(new Request("https://api.example.com/api/admin/books"), env);
  assert.equal(response.status, 401);
});
