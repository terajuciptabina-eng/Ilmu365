import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";
import { adminHtml } from "../src/admin.js";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { validatePdfUpload, inspectPdfQuality, validateCoverUpload, canUploadManuscript } from "../src/private-files.js";
import { validateBookInput } from "../src/validation.js";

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
  ALLOWED_ORIGINS: "https://ilmu365.hellogomogie.com,https://ilmu365.example",
  ACCESS_TEAM_DOMAIN: "example.cloudflareaccess.com",
  ACCESS_AUD: "test-audience",
  ADMIN_EMAILS: "admin@example.com"
};
const api = path => "https://api.example.com" + path;

test("health endpoint confirms D1 connectivity", async () => {
  const response = await worker.fetch(new Request(api("/api/health")), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", database: "connected", private_storage: "unavailable" });
});

test("health endpoint confirms the private R2 binding when configured", async () => {
  const configuredEnv = { ...env, EBOOKS_BUCKET: {} };
  const response = await worker.fetch(new Request(api("/api/health")), configuredEnv);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", database: "connected", private_storage: "configured" });
});

test("public categories endpoint returns a structured collection", async () => {
  const response = await worker.fetch(new Request(api("/api/categories")), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { categories: [] });
});

test("public catalogue endpoint returns pagination metadata", async () => {
  const response = await worker.fetch(new Request(api("/api/books?limit=10&offset=5")), env);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.books, []);
  assert.deepEqual(body.pagination, { total: 0, limit: 10, offset: 5 });
});

test("public book shortlink returns crawler-readable metadata and redirects readers to the book detail", async () => {
  const shareEnv = { ...env, DB: { prepare(sql) { return { bind() { return this; }, async first() {
    assert.ok(sql.includes("WHERE b.slug = ? AND b.status = 'published'"));
    assert.ok(sql.includes("COALESCE(ap.display_name,b.author) AS author"));
    return { id: "00000000-0000-4000-8000-000000000001", slug: "contoh-buku-00000000", title: "Buku & Ilmu", author: "Penulis Uji", description: "Sinopsis yang disahkan.", cover_path: "covers/book/cover.webp", updated_at: "2026-12-10T00:00:00.000Z" };
  } }; } } };
  const response = await worker.fetch(new Request(api("/b/contoh-buku-00000000")), shareEnv);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get("content-type").includes("text/html"));
  const html = await response.text();
  assert.ok(html.includes('property="og:title" content="Buku &amp; Ilmu"'));
  assert.ok(html.includes('property="og:description" content="Sinopsis yang disahkan."'));
  assert.ok(html.includes('property="og:image" content="https://api.example.com/api/books/00000000-0000-4000-8000-000000000001/share-image'));
  assert.ok(html.includes('property="og:image:width" content="1200"')); 
  assert.ok(html.includes('property="og:image:height" content="630"')); 
  assert.ok(html.includes('property="og:image:type" content="image/jpeg"'));
  assert.ok(html.includes('location.replace("/?book='));
  assert.ok(html.includes('rel="canonical"'));
  assert.ok(html.includes('https://api.example.com/b/contoh-buku-00000000?v=2'));
});

test("public catalogue displays and searches the approved author's pen name", async () => {
  const catalogueEnv = { ...env, DB: { prepare(sql) { return { bind(...args) { this.args = args; return this; }, async first() {
    assert.ok(sql.includes("LEFT JOIN author_profiles ap"));
    assert.ok(sql.includes("ap.display_name LIKE ?"));
    assert.deepEqual(this.args, ["%Nama Pena%", "%Nama Pena%", "%Nama Pena%", "%Nama Pena%"]);
    return { total: 1 };
  }, async all() {
    assert.ok(sql.includes("COALESCE(ap.display_name, b.author) AS author"));
    return { results: [{ id: "00000000-0000-4000-8000-000000000001", slug: "buku-penulis", title: "Buku Penulis", author: "Nama Pena", cover_path: null, availability: "unavailable" }] };
  } }; } } };
  const response = await worker.fetch(new Request(api("/api/books?q=Nama%20Pena")), catalogueEnv);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.books[0].author, "Nama Pena");
  assert.equal(body.pagination.total, 1);
});
test("public share image is normalized to a crawler-friendly 1200x630 JPEG", async () => {
  let transformOptions;
  let outputOptions;
  const imageEnv = {
    ...env,
    EBOOKS_BUCKET: { async get(key) { assert.equal(key, "covers/book/cover.webp"); return { body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1, 2, 3])); controller.close(); } }) }; } },
    IMAGES: { input(stream) { assert.ok(stream); return { transform(options) { transformOptions = options; return this; }, output(options) { outputOptions = options; return { async response({ headers }) { return new Response(new Uint8Array([0xff, 0xd8, 0xff]), { headers: { ...headers, "content-type": "image/jpeg" } }); } }; } }; } },
    DB: { prepare(sql) { return { bind(id) { assert.equal(id, "00000000-0000-4000-8000-000000000001"); return this; }, async first() { assert.ok(sql.includes("status = 'published'")); return { cover_path: "covers/book/cover.webp" }; } }; } }
  };
  const response = await worker.fetch(new Request(api("/api/books/00000000-0000-4000-8000-000000000001/share-image")), imageEnv);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/jpeg");
  assert.equal(response.headers.get("cache-control"), "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800");
  assert.deepEqual(transformOptions, { width: 1200, height: 630, fit: "pad", background: "#ffffff" });
  assert.deepEqual(outputOptions, { format: "image/jpeg", quality: 80 });
});

test("public cover thumbnail is transformed to cached WebP without changing the original endpoint", async () => {
  let transformOptions;
  let outputOptions;
  const imageEnv = {
    ...env,
    EBOOKS_BUCKET: { async get(key) { assert.equal(key, "covers/book/cover.webp"); return { body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1, 2, 3])); controller.close(); } }), httpMetadata: { contentType: "image/webp" } }; } },
    IMAGES: { input(stream) { assert.ok(stream); return { transform(options) { transformOptions = options; return this; }, output(options) { outputOptions = options; return { async response({ headers }) { return new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46]), { headers: { ...headers, "content-type": "image/webp" } }); } }; } }; } },
    DB: { prepare(sql) { return { bind(id) { assert.equal(id, "00000000-0000-4000-8000-000000000001"); return this; }, async first() { assert.ok(sql.includes("SELECT cover_path")); return { cover_path: "covers/book/cover.webp" }; } }; } }
  };
  const response = await worker.fetch(new Request(api("/api/books/00000000-0000-4000-8000-000000000001/cover?v=2026&size=thumbnail")), imageEnv);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/webp");
  assert.equal(response.headers.get("cache-control"), "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800");
  assert.deepEqual(transformOptions, { width: 360, height: 540, fit: "contain", background: "#ffffff" });
  assert.deepEqual(outputOptions, { format: "image/webp", quality: 78 });
});
test("public book shortlink does not reveal unpublished books", async () => {
  const missingEnv = { ...env, DB: { prepare() { return { bind() { return this; }, async first() { return null; } }; } } };
  const response = await worker.fetch(new Request(api("/b/draf-buku-12345678")), missingEnv);
  assert.equal(response.status, 404);
});
test("public catalogue includes canonical book shortlinks without exposing private storage keys", async () => {
  const catalogueEnv = { ...env, DB: { prepare(sql) { return { bind() { return this; }, async first() { return { total: 1 }; }, async all() {
    return { results: [{ id: "00000000-0000-4000-8000-000000000001", slug: "buku-uji-00000000", title: "Buku Uji", cover_path: "covers/private.webp", updated_at: "2026-12-10T00:00:00.000Z", availability: "unavailable" }] };
  } }; } } };
  const response = await worker.fetch(new Request(api("/api/books")), catalogueEnv);
  const body = await response.json();
  assert.equal(body.books[0].share_url, "https://api.example.com/b/buku-uji-00000000?v=2");
  assert.equal(body.books[0].cover_url, "https://api.example.com/api/books/00000000-0000-4000-8000-000000000001/cover?v=2026-12-10T00%3A00%3A00.000Z");
  assert.equal(body.books[0].cover_thumbnail_url, body.books[0].cover_url + "&size=thumbnail");
  assert.equal(Object.hasOwn(body.books[0], "private_ebook_key"), false);
  assert.equal(Object.hasOwn(body.books[0], "cover_path"), false);
});

test("custom ILMU 365 storefront origin is allowed by CORS", async () => {
  const response = await worker.fetch(new Request(api("/api/health"), {
    headers: { Origin: "https://ilmu365.hellogomogie.com" }
  }), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://ilmu365.hellogomogie.com");
  assert.equal(response.headers.get("vary"), "Origin");
});

test("unconfigured origins are rejected", async () => {
  const response = await worker.fetch(new Request(api("/api/health"), {
    headers: { Origin: "https://attacker.example" }
  }), env);
  assert.equal(response.status, 403);
});

test("custom-domain CORS preflight is accepted", async () => {
  const response = await worker.fetch(new Request(api("/api/books"), {
    method: "OPTIONS",
    headers: {
      Origin: "https://ilmu365.hellogomogie.com",
      "Access-Control-Request-Method": "GET"
    }
  }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://ilmu365.hellogomogie.com");
  assert.match(response.headers.get("access-control-allow-methods"), /GET/);
});

test("admin API rejects requests without a ILMU365 admin authentication assertion", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/books")), env);
  assert.equal(response.status, 401);
});


test("admin console is served without Cloudflare Access and shows its own login", async () => {
  const response = await worker.fetch(new Request(api("/admin")), env);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /auth-screen/);
});
test("admin bootstrap status reports first-owner setup while no admin exists", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/auth/status")), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { bootstrap_required: true });
});
test("admin API remains blocked without its own bearer session", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/books")), env);
  assert.equal(response.status, 401);
});
test("ToyyibPay checkout requires a customer session before gateway access", async () => {
  const response = await worker.fetch(new Request(api("/api/payments/create"), {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Test Buyer", email: "buyer@example.com", phone: "0123456789", book_ids: ["ILM009"] })
  }), env);
  assert.equal(response.status, 401);
});

test("customer library rejects unauthenticated access", async () => {
  const response = await worker.fetch(new Request(api("/api/customer/library")), env);
  assert.equal(response.status, 401);
});

test("customer account routes are mounted and do not expose customer data publicly", async () => {
  const response = await worker.fetch(new Request(api("/api/customer/auth/me")), env);
  assert.equal(response.status, 401);
});

test("owner bootstrap accepts passwords from 9 characters and rejects shorter passwords", () => {
  const authSource = readFileSync(new URL("../src/auth.js", import.meta.url), "utf8");
  assert.match(authSource, /password\.length<9/);
  assert.match(authSource, /kata laluan minimum 9 aksara/);
  assert.doesNotMatch(authSource, /password\.length<12/);
  assert.match(adminHtml, /id="auth-password"[^>]*minlength="9"/);
});

test("admin password hashing uses the Cloudflare Workers Web Crypto PBKDF2 limit", () => {
  const authSource = readFileSync(new URL("../src/auth.js", import.meta.url), "utf8");
  assert.match(authSource, /iterations:100000/);
  assert.match(authSource, /pbkdf2-sha256\$100000\$/);
  assert.match(authSource, /rounds!=="100000"/);
  assert.doesNotMatch(authSource, /210000/);
});

test("admin console uses collection selectors for delegated action button lists", () => {
  const source = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8");
  const lines = source.split(/\r?\n/).map(line => line.trimStart());
  for (const selector of ["[data-readiness-edit]", "[data-edit]", "[data-sources]", "[data-transition]", "[data-verify]", "[data-restore-version]", "[data-view-qc]"]) {
    assert.ok(source.includes('$$("' + selector + '").forEach'), selector + " must use querySelectorAll collection helper");
    assert.ok(!lines.some(line => line.startsWith('$("' + selector + '").forEach')), selector + " must not call forEach on querySelector result");
  }
});

test("admin login hides bootstrap-only fields when bootstrap is closed", () => {
  const source = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8");
  assert.ok(source.includes(".field[hidden]{display:none!important}"));
  assert.ok(source.includes('$("#bootstrap-key-field").hidden=!bootstrap'));
  assert.ok(source.includes('$("#auth-name-field").hidden=!bootstrap'));
});


test("admin console includes owner bootstrap, login and logout controls", () => {
  assert.match(adminHtml, /Daftar pemilik pertama/);
  assert.match(adminHtml, /ilmu365_admin_token/);
  assert.match(adminHtml, /admin-logout/);
});

test("customer social provider discovery fails closed until both provider credentials are configured", async () => {
  const response = await worker.fetch(new Request(api("/api/customer/auth/providers")), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { google: false, facebook: false });
});

test("Google OAuth start redirects safely and reports disabled configuration without credentials", async () => {
  const response = await worker.fetch(new Request(api("/api/customer/auth/google")), env);
  assert.equal(response.status, 302);
  assert.match(response.headers.get("location"), /social_auth=error/);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("social identity migration keeps provider identities unique and attached to customers", () => {
  const migration = readFileSync(new URL("../migrations/0020_customer_social_identities.sql", import.meta.url), "utf8");
  assert.match(migration, /REFERENCES customers\(id\) ON DELETE CASCADE/);
  assert.match(migration, /UNIQUE\(provider, provider_user_id\)/);
  assert.match(migration, /UNIQUE\(customer_id, provider\)/);
});

test("unknown routes return a structured 404", async () => {
  const response = await worker.fetch(new Request(api("/api/not-real")), env);
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "Endpoint tidak ditemui.");
});

test("publishing console inline JavaScript parses successfully", () => {
  const start = adminHtml.indexOf("<script>");
  const end = adminHtml.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "admin console script is present");
  assert.doesNotThrow(() => new vm.Script(adminHtml.slice(start + 8, end)));
});

test("private manuscript upload route requires ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/books/00000000-0000-4000-8000-000000000000/ebook"), {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: "%PDF-1.7"
  }), env);
  assert.equal(response.status, 401);
});

test("private manuscript upload validates PDF signature and size", () => {
  assert.equal(validatePdfUpload(new TextEncoder().encode("%PDF-1.7\nbody")).ok, true);
  assert.equal(validatePdfUpload(new TextEncoder().encode("not a pdf")).ok, false);
  assert.equal(validatePdfUpload(new Uint8Array(25 * 1024 * 1024 + 1)).status, 413);
});

test("published books may receive their first PDF but cannot replace an existing live manuscript", () => {
  assert.equal(canUploadManuscript({ status: "draft", private_ebook_key: null }), true);
  assert.equal(canUploadManuscript({ status: "published", private_ebook_key: null }), true);
  assert.equal(canUploadManuscript({ status: "published", private_ebook_key: "books/live.pdf" }), false);
  assert.equal(canUploadManuscript({ status: "archived", private_ebook_key: null }), false);
});

test("book cover upload accepts only matching JPEG, PNG and WebP signatures under 8 MB", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = new TextEncoder().encode("RIFF0000WEBP");
  assert.equal(validateCoverUpload(jpeg, "image/jpeg").ok, true);
  assert.equal(validateCoverUpload(png, "image/png").ok, true);
  assert.equal(validateCoverUpload(webp, "image/webp").ok, true);
  assert.equal(validateCoverUpload(jpeg, "image/png").ok, false);
  assert.equal(validateCoverUpload(new TextEncoder().encode("not image"), "image/jpeg").ok, false);
  assert.equal(validateCoverUpload(new Uint8Array(8 * 1024 * 1024 + 1), "image/jpeg").status, 413);
});

test("book cover upload route requires ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/books/00000000-0000-4000-8000-000000000000/cover"), {
    method: "PUT",
    headers: { "content-type": "image/png" },
    body: new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])
  }), env);
  assert.equal(response.status, 401);
});

test("public cover delivery reports unavailable storage rather than exposing an object URL", async () => {
  const response = await worker.fetch(new Request(api("/api/books/00000000-0000-4000-8000-000000000000/cover")), env);
  assert.equal(response.status, 503);
});

test("editorial source register is protected by ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/books/00000000-0000-4000-8000-000000000009/sources")), env);
  assert.equal(response.status, 401);
});

// Regression: the audit route must verify Access before reading any audit rows.
test("ToyyibPay gateway diagnostics endpoint is protected by super-admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/payments/gateway-check")), env);
  assert.equal(response.status, 401);
});

test("payment mode endpoint is protected by super-admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/payments/mode")), env);
  assert.equal(response.status, 401);
});

test("existing orders dialog exposes the single-storefront Sandbox and Production selector", () => {
  assert.match(adminHtml, /id="payment-mode-select"/);
  assert.match(adminHtml, /id="payment-mode-save"/);
  assert.match(adminHtml, /\/api\/admin\/payments\/mode/);
  assert.match(adminHtml, /Pesanan sedia ada kekal menggunakan mod asal/);
});

test("admin console provides accessible mobile navigation for all sections", () => {
  assert.match(adminHtml, /id="mobile-nav-toggle"/);
  assert.match(adminHtml, /id="mobile-nav-backdrop"/);
  assert.match(adminHtml, /id="admin-sidebar"/);
  assert.match(adminHtml, /id="orders-nav"/);
  assert.match(adminHtml, /aria-expanded="false"/);
  assert.match(adminHtml, /sidebar\.open/);
});

test("publishing console exposes a super-admin ToyyibPay category diagnostic control", () => {
  assert.match(adminHtml, /id="gateway-diagnostic"/);
  assert.ok(adminHtml.includes('/api/admin/payments/gateway-check'));
});

test("ToyyibPay diagnostic UI preserves structured provider errors instead of hiding them behind a generic alert", () => {
  assert.match(adminHtml, /error\.data=data/);
  assert.match(adminHtml, /const data=error\.data/);
  assert.match(adminHtml, /data\.classification/);
  assert.match(adminHtml, /data\.response_keys/);
  assert.match(adminHtml, /data\.diagnostic\|\|data\.error/);
  assert.match(adminHtml, /category_code_hint/);
  assert.match(adminHtml, /category_code_length/);
});

test("administrator payment reconciliation endpoint is protected by ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/orders/0123456789abcdef01234567/reconcile")), env);
  assert.equal(response.status, 401);
});

test("administrator payment settlement endpoint is protected by ILMU365 super-admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/orders/0123456789abcdef01234567/settle"), { method: "POST" }), env);
  assert.equal(response.status, 401);
});

test("publishing console offers explicit confirmation before settling gateway-verified orders", () => {
  assert.match(adminHtml, /gateway_paid_database_unsettled/);
  assert.match(adminHtml, /\/settle/);
  assert.match(adminHtml, /ToyyibPay mengesahkan bayaran berjaya/);
  assert.match(adminHtml, /Semakan sahaja; tiada perubahan dibuat/);
});

test("publishing console includes the read-only ToyyibPay reconciliation control", () => {
  assert.match(adminHtml, /data-reconcile/);
  assert.match(adminHtml, /Semak gateway/);
  assert.match(adminHtml, /Semakan sahaja; tiada perubahan dibuat/);
});

test("administrator commerce orders endpoint is protected by ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/orders")), env);
  assert.equal(response.status, 401);
});

test("publishing console exposes the order and payment monitoring entry point", () => {
  assert.match(adminHtml, /id="orders-nav"/);
  assert.match(adminHtml, /id="orders-dialog"/);
  assert.match(adminHtml, /\/api\/admin\/orders/);
  assert.match(adminHtml, /Semak gateway/);
});

test("administrator audit endpoint is protected by ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/audit?limit=20")), env);
  assert.equal(response.status, 401);
});

test("publishing console exposes the audit viewer entry point", () => {
  assert.match(adminHtml, /id="audit-nav"/);
  assert.match(adminHtml, /id="audit-dialog"/);
  assert.match(adminHtml, /\/api\/admin\/audit/);
});

test("manuscript version endpoints require ILMU365 admin authentication", async () => {
  const bookId = "00000000-0000-4000-8000-000000000009";
  const list = await worker.fetch(new Request(api("/api/admin/books/" + bookId + "/versions")), env);
  assert.equal(list.status, 401);
  const restore = await worker.fetch(new Request(api("/api/admin/books/" + bookId + "/versions/00000000000040008000000000000001/restore"), { method: "POST", body: "{}" }), env);
  assert.equal(restore.status, 401);
  const upload = await worker.fetch(new Request(api("/api/admin/books/" + bookId + "/versions"), { method: "PUT", headers: { "content-type": "application/pdf" }, body: "%PDF-1.7" }), env);
  assert.equal(upload.status, 401);
});
test("publishing console includes manuscript version history and restore flow", () => {
  assert.match(adminHtml, /Sejarah versi manuskrip/);
  assert.match(adminHtml, /loadEbookVersions/);
  assert.match(adminHtml, /restoreEbookVersion/);
  assert.ok(adminHtml.includes('uploadPath=book?.status==="published"?"/versions":"/ebook"'));
});

test("PDF quality control detects structure, pages and metadata", () => {
  const good = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Title (Ilmu365 Test) /Author (Penulis) >> endobj\nstartxref\n123\n%%EOF");
  const report = inspectPdfQuality(good);
  assert.equal(report.status, "passed");
  assert.equal(report.page_count, 1);
  assert.equal(report.metadata.title, "Ilmu365 Test");
  assert.equal(report.metadata.author, "Penulis");
  assert.ok(report.checks.every(item => item.status === "passed"));
});
test("PDF quality control flags incomplete PDF structures", () => {
  const broken = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj");
  const report = inspectPdfQuality(broken);
  assert.equal(report.status, "failed");
  assert.ok(report.checks.some(item => item.key === "eof" && item.status === "failed"));
  assert.ok(report.checks.some(item => item.key === "pages" && item.status === "failed"));
});
test("PDF quality control sends active PDF features to manual review", () => {
  const suspicious = new TextEncoder().encode("%PDF-1.7\n1 0 obj << /Type /Page /OpenAction 2 0 R >> endobj\nstartxref\n1\n%%EOF");
  const report = inspectPdfQuality(suspicious);
  assert.equal(report.status, "review");
  assert.ok(report.warnings.some(item => item.includes("tindakan automatik")));
});
test("publishing console exposes the manuscript QC report panel", () => {
  assert.match(adminHtml, /Quality Control/);
  assert.match(adminHtml, /showEbookQc/);
  assert.match(adminHtml, /Laporan QC/);
});

test("admin readiness dashboard is protected by ILMU365 admin authentication", async () => {
  const response = await worker.fetch(new Request(api("/api/admin/readiness")), env);
  assert.equal(response.status, 401);
});
test("publishing console exposes cover preview and combined cover/PDF upload controls", () => {
  assert.match(adminHtml, /id="cover-file"/);
  assert.match(adminHtml, /id="cover-preview"/);
  assert.match(adminHtml, /if\(coverFile\)await api/);
  assert.match(adminHtml, /if\(pdfFile\)await api/);
});

test("publishing console renders the readiness dashboard and refresh control", () => {
  assert.match(adminHtml, /Publishing readiness/);
  assert.match(adminHtml, /readiness-refresh/);
  assert.match(adminHtml, /api\/admin\/readiness/);
});
test("publishing console wires transition buttons to their book IDs", () => {
  assert.match(adminHtml, /button\.dataset\.transition,button\.dataset\.next/);
  assert.match(adminHtml, /data-view-qc/);
});

 
test("sandbox Worker routes Admin, Author and API paths on the ILMU365 storefront hostname", () => {
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.deepEqual(config.routes, [
    { pattern: "ilmu365.hellogomogie.com/admin", zone_name: "hellogomogie.com" },
    { pattern: "ilmu365.hellogomogie.com/admin/*", zone_name: "hellogomogie.com" },
    { pattern: "ilmu365.hellogomogie.com/author", zone_name: "hellogomogie.com" },
    { pattern: "ilmu365.hellogomogie.com/api/*", zone_name: "hellogomogie.com" },
    { pattern: "ilmu365.hellogomogie.com/b/*", zone_name: "hellogomogie.com" }
  ]);
  assert.equal(Object.hasOwn(config.vars, "TOYYIBPAY_MODE"), false);
  assert.equal(Object.hasOwn(config.vars, "TOYYIBPAY_CATEGORY_CODE"), false);
  assert.ok(config.vars.ALLOWED_ORIGINS.includes("https://ilmu365.hellogomogie.com"));
  assert.ok(!config.vars.ALLOWED_ORIGINS.includes("https://admin.ilmu365.hellogomogie.com"));
  assert.ok(!config.vars.ALLOWED_ORIGINS.includes("https://api.ilmu365.hellogomogie.com"));
});

test("storefront API configuration uses the same ILMU365 hostname", () => {
  const config = readFileSync(new URL("../config.js", import.meta.url), "utf8");
  assert.ok(config.includes('apiBase: "https://ilmu365.hellogomogie.com"'));
  assert.ok(!config.includes("api.ilmu365.hellogomogie.com"));
});


test("God Mode override requires a valid target status and an explicit reason", () => {
  const base = { status: "approved", god_mode_override: true, override_reason: "Manual owner review approved." };
  assert.equal(validateBookInput({ ...base, status: "published" }, { partial: true }).ok, true);
  assert.equal(validateBookInput(base, { partial: true }).ok, false);
  assert.equal(validateBookInput({ ...base, status: "published", override_reason: "short" }, { partial: true }).ok, false);
  assert.equal(validateBookInput({ ...base, status: "archived" }, { partial: true }).ok, false);
  assert.equal(validateBookInput({ status: "approved", god_mode_override: true }, { partial: true }).ok, false);
  assert.equal(validateBookInput({ status: "approved", override_reason: "Not an override reason" }, { partial: true }).ok, false);
});

test("God Mode UI requires a reason, explicit confirmation and sends a distinct override payload", () => {
  assert.match(adminHtml, /data-god-mode=/);
  assert.match(adminHtml, /GOD MODE — kelulusan muktamad/);
  assert.match(adminHtml, /status:"published",god_mode_override:true/);
  assert.match(adminHtml, /Kelulusan muktamad oleh Super Admin melalui God Mode/);
});

test("God Mode backend skips publication gates only for explicit validated override and audits bypass context", () => {
  const source = readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  assert.match(source, /!godModeOverride && !canTransitionStatus/);
  assert.match(source, /validated\.value\.rights_confirmed = 1/);
  assert.match(source, /validated\.value\.editorial_approved = 1/);
  assert.match(source, /&& !godModeOverride/);
  assert.match(source, /book\.god_mode_override/);
  assert.match(source, /bypassed_checks/);
  assert.match(source, /validated\.value\.override_reason/);
});


test("public book API exposes a safe availability flag without exposing private R2 object keys", async () => {
  const catalogueEnv = {
    ...env,
    DB: {
      prepare(sql) {
        return {
          bind() { return this; },
          async first() { return { total: 1 }; },
          async all() {
            assert.ok(sql.includes("CASE WHEN b.price_set = 1 AND b.price_minor >= 0 AND b.private_ebook_key IS NOT NULL AND b.private_ebook_key != ''"));
    assert.ok(sql.includes("aa.action = 'book.god_mode_override'"));
            return { results: [{ id: "book-1", title: "Test book", price_minor: 990, price_set: 1, cover_path: "covers/book-1/cover.png", updated_at: "2026-12-10T00:00:00.000Z", availability: "unavailable" }] };
          }
        };
      }
    }
  };
  const response = await worker.fetch(new Request(api("/api/books")), catalogueEnv);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.books[0].availability, "unavailable");
  assert.equal(Object.hasOwn(body.books[0], "private_ebook_key"), false);
  assert.equal(Object.hasOwn(body.books[0], "cover_path"), false);
  assert.equal(body.books[0].cover_url, "https://api.example.com/api/books/book-1/cover?v=2026-12-10T00%3A00%3A00.000Z");
});


test("Published books with RM0 or a positive price can complete checkout; free books bypass ToyyibPay", () => {
  const source = readFileSync(new URL("../src/payments.js", import.meta.url), "utf8");
  assert.match(source, /b\.status!=="published"/);
  assert.match(source, /!b\.private_ebook_key/);
  assert.match(source, /Number\(b\.price_set\)!==1/);
  assert.match(source, /Number\(b\.price_minor\)<0/);
  assert.match(source, /const freeBooks=found\.results\.filter/);
  assert.match(source, /const paidBooks=found\.results\.filter/);
  assert.match(source, /if\(!paidBooks\.length\)/);
  assert.match(source, /free_books_granted/);
  assert.match(source, /partial:true/);
  assert.match(source, /new Set\(ids\)\.size!==ids\.length/);
  assert.doesNotMatch(source, /if\(total===0\)/);
  assert.match(source, /free:true/);
  assert.match(source, /commerce_entitlements/);
  assert.match(source, /activePaymentConfig\(env\)/);
  assert.doesNotMatch(source, /active_qc_status!=="passed"/);
  assert.match(source, /Number\(b\.rights_confirmed\)!==1/);
  assert.ok(source.includes("aa.action='book.god_mode_override'"));
  assert.doesNotMatch(source, /Number\(b\.editorial_approved\)!==1/);
  assert.doesNotMatch(source, /Number\(b\.verified_source_count\)<=0/);
  assert.match(source, /if\(!env\.EBOOKS_BUCKET\)/);
  assert.match(source, /EBOOKS_BUCKET\.head\(book\.private_ebook_key\)/);
  assert.match(source, /objects\.some\(object=>!object\)/);
});

test("ToyyibPay runtime mode selects isolated credentials and endpoint", () => {
  const source = readFileSync(new URL("../src/payments.js", import.meta.url), "utf8");
  for (const key of ["TOYYIBPAY_SANDBOX", "TOYYIBPAY_PRODUCTION", "_SECRET_KEY", "_CATEGORY_CODE"]) assert.ok(source.includes(key));
  assert.ok(source.includes("https://dev.toyyibpay.com"));
  assert.ok(source.includes("https://toyyibpay.com"));
  const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.equal(Object.hasOwn(config.vars, "TOYYIBPAY_MODE"), false);
  assert.equal(Object.hasOwn(config.vars, "TOYYIBPAY_CATEGORY_CODE"), false);
});

test("admin catalogue renders stored book cover thumbnails with a missing-cover fallback", () => {
  assert.match(adminHtml, /class="book-cover" data-cover-thumbnail/);
  assert.ok(adminHtml.includes("book.cover_path"));
  assert.match(adminHtml, /size=thumbnail/);
  assert.match(adminHtml, /book-cover-placeholder/);
  assert.match(adminHtml, /data-cover-thumbnail/);
  assert.ok(adminHtml.includes("image.replaceWith(placeholder)"));
});

test("admin catalogue typography uses readable sizes across desktop and mobile", () => {
  assert.match(adminHtml, /font:15px\/1\.65 var\(--sans\)/);
  assert.match(adminHtml, /\.side-link[^}]*font-size:14px/);
  assert.match(adminHtml, /\.sub\{[^}]*font-size:13px/);
  assert.match(adminHtml, /\.tab\{[^}]*font-size:12px/);
  assert.match(adminHtml, /td\{[^}]*font-size:13px/);
  assert.match(adminHtml, /\.mini\{[^}]*font-size:12px/);
  assert.match(adminHtml, /\.field label\{[^}]*font-size:12px/);
  assert.match(adminHtml, /\.field input,\.field select,\.field textarea\{[^}]*font-size:13px/);
  assert.match(adminHtml, /@media\(max-width:520px\)/);
  assert.doesNotMatch(adminHtml, /font-size:\s*(?:[1-9]|10|11)px/);
});


test("author onboarding reuses the existing customer account and provides login or registration entry points", () => {
  const dashboard = readFileSync(new URL("../src/author-dashboard.js", import.meta.url), "utf8");
  const storefront = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(dashboard, /Log masuk diperlukan/);
  assert.match(dashboard, /account=1&mode=login&returnTo=%2Fauthor/);
  assert.match(dashboard, /account=1&mode=register&returnTo=%2Fauthor/);
  assert.match(storefront, /data-author-entry/);
  assert.doesNotMatch(storefront, /Anda juga boleh menerbitkan karya/);
  assert.match(app, /customerRequest\('\/api\/author\/profile'\)/);
  assert.match(app, /Mohon Menjadi Penulis/);
  assert.match(app, /Permohonan sedang disemak/);
  assert.match(app, /Permohonan penulis diluluskan/);
  assert.match(app, /Permohonan tidak diluluskan/);
  assert.match(app, /Akses penulis digantung/);
  assert.match(app, /continueToRequestedPage/);
  assert.match(app, /params.get\('mode'\)==='register'/);
});
