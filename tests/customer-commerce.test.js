import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auth = await readFile(new URL("../src/customer-auth.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/worker.js", import.meta.url), "utf8");
const payments = await readFile(new URL("../src/payments.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0010_customer_accounts.sql", import.meta.url), "utf8");
const multiplePurchasesMigration = await readFile(new URL("../migrations/0014_multiple_book_purchases.sql", import.meta.url), "utf8");
const phoneMigration = await readFile(new URL("../migrations/0012_customer_phone.sql", import.meta.url), "utf8");
const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const paymentReturn = await readFile(new URL("../payment-return.html", import.meta.url), "utf8");
const wrangler = await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8");

test("customer passwords are salted PBKDF2 hashes and preserve nine-character minimum", () => {
  assert.match(auth, /PBKDF2/);
  assert.match(auth, /iterations:\s*100000/);
  assert.match(auth, /password\.length\s*<\s*9/);
  assert.match(auth, /claims\.typ\s*!==\s*"customer"/);
});

test("customer sessions are expiring, signed and revocable", () => {
  assert.match(auth, /exp:\s*now\s*\+\s*604800/);
  assert.match(auth, /session_version/);
  assert.match(auth, /session_version=session_version\+1/);
});

test("customer sessions persist in a Secure HttpOnly cookie and renew before expiry", () => {
  assert.match(auth, /__Host-ilmu365_customer_session/);
  assert.match(auth, /HttpOnly; Secure; SameSite=Lax/);
  assert.match(auth, /Max-Age=/);
  assert.match(auth, /readCustomerSessionCookie\(request\)/);
  assert.match(auth, /tokenNeedsRefresh\(cookieToken\)/);
  assert.match(auth, /set-cookie.*customerSessionCookie/s);
  assert.match(auth, /clearCustomerSessionCookie/);
  assert.doesNotMatch(auth, /token:\s*await issueToken/);
  assert.match(app, /credentials:'same-origin'/);
  assert.doesNotMatch(app, /sessionStorage\.getItem\(['"]ilmu365-customer-session/);
  assert.doesNotMatch(app, /authorization:['"]Bearer /);
});

test("customer registration and login apply input validation and throttling", () => {
  assert.match(auth, /customer_login_attempts/);
  assert.match(auth, /display_name,phone,is_active/);
  assert.match(auth, /Terlalu banyak cubaan/);
  assert.match(auth, /email/);
});

test("customer library and PDF routes require a valid customer identity", () => {
  assert.match(worker, /authenticateCustomer\(request, env\)/);
  assert.match(worker, /\/api\/customer\/library/);
  assert.ok(worker.includes('const pdfMatch = path.match('));
  assert.ok(worker.includes('customerPdf(pdfMatch[1], customer, env)'));
  assert.match(worker, /e\.customer_id = \?/);
  assert.match(worker, /o\.status = 'paid'/);
  assert.match(worker, /cache-control.*private, no-store/s);
});

test("checkout requires an authenticated account and binds each order to customer id", () => {
  assert.match(payments, /authenticateCustomer\(request,env\)/);
  assert.match(payments, /customer_id,customer_name/);
  assert.match(payments, /o\.customer_id/);
  assert.match(payments, /customer_id IS NOT NULL/);
  assert.ok(payments.includes("customer.display_name"));
  assert.ok(payments.includes("customer.email"));
  assert.match(payments, /UPDATE customers SET phone/);
  assert.ok(auth.includes("phone: user.phone"));
  assert.match(phoneMigration, /ALTER TABLE customers ADD COLUMN phone TEXT/);
});

test("ToyyibPay createBill description uses only the documented safe character set", () => {
  assert.match(payments, /billName:clean\(paidBooks\.length===1\?paidBooks\[0\]\.title/);
  assert.match(payments, /billDescription:clean\("Pembelian: "\+paidBooks\.map\(book=>book\.title\)\.join\(", "\),100\)/);
  assert.match(payments, /function gatewayConfig\(env, modeOverride\)/);
  assert.ok(payments.includes('!["sandbox","production"].includes(paymentMode)'));
});

test("Cloudflare deployment does not pin the ToyyibPay environment or category", () => {
  assert.doesNotMatch(wrangler, /TOYYIBPAY_MODE/);
  assert.doesNotMatch(wrangler, /TOYYIBPAY_CATEGORY_CODE/);
});

test("ToyyibPay createBill diagnostics inspect HTTP 200 error bodies", () => {
  assert.match(payments, /const raw=await response\.text\(\)/);
  assert.match(payments, /TOYYIBPAY_CREATE_BILL_REJECTED/);
  assert.match(payments, /diagnostic:clean\(error\?\.message/);
});

test("ToyyibPay category diagnostics distinguish empty results and expose only non-secret category metadata", () => {
  assert.match(payments, /category_code_not_found_or_wrong_environment/);
  assert.match(payments, /returned_category_code_mismatch/);
  assert.match(payments, /normalizedStatus === "active"/);
  assert.match(payments, /response_shape/);
  assert.match(payments, /response_keys/);
  assert.match(payments, /clean\(config\.categoryCode, 32\)/);
});

test("ToyyibPay category diagnostics use getCategoryDetails and classify account/category errors", () => {
  assert.match(payments, /getCategoryDetails/);
  assert.match(payments, /CATEGORY-NOT-MATCH/);
  assert.match(payments, /CATEGORY-IS-INACTIVE/);
  assert.match(payments, /category\?\.status === "error"/);
  assert.match(payments, /KEY-DID-NOT-EXIST/);
  assert.match(payments, /TOYYIBPAY_TEXT_RESPONSE/);
});

test("customer account schema links orders and entitlements to the account", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customers/);
  assert.match(migration, /ALTER TABLE commerce_orders ADD COLUMN customer_id/);
  assert.match(migration, /CREATE TABLE commerce_entitlements/);
  assert.ok(migration.includes("customer_id TEXT REFERENCES customers(id)"));
  assert.ok(migration.includes("UNIQUE(customer_id,book_id)"));
  assert.ok(multiplePurchasesMigration.includes("UNIQUE(order_id,book_id)"));
  assert.ok(!multiplePurchasesMigration.replace(/^\s*--.*$/gm, "").includes("UNIQUE(customer_id,book_id)"));
  assert.ok(multiplePurchasesMigration.includes("FROM commerce_entitlements_single_copy"));
  assert.ok(worker.includes("SELECT b.id, b.slug, b.title"));
  assert.ok(!worker.includes("SELECT DISTINCT b.id, b.slug, b.title"));
});

test("account dialog shows only one primary login or registration action", () => {
  assert.ok(html.includes('id="account-mode-toggle"'));
  assert.ok(!html.includes('id="account-show-login"'));
  assert.ok(!html.includes('id="account-show-register"'));
  assert.ok(app.includes("Belum ada akaun? Daftar akaun"));
  assert.ok(app.includes("Sudah ada akaun? Log masuk"));
  assert.ok(app.includes("$('#account-mode-toggle').addEventListener"));
});

test("storefront exposes registration, login, logout and My Library", () => {
  for (const id of ["customer-login-form", "customer-register-form", "customer-logout", "customer-library-list"]) assert.ok(html.includes(id));
  assert.match(app, /\/api\/customer\/auth\/register/);
  assert.match(app, /\/api\/customer\/auth\/login/);
  assert.match(app, /\/api\/customer\/auth\/logout/);
  assert.ok(app.includes('checkout-form [name="name"]'));
  assert.ok(app.includes('checkout-form [name="email"]'));
  assert.ok(app.includes('checkout-form [name="phone"]'));
  assert.ok(app.includes("body:JSON.stringify({phone:form.get('phone'),book_ids:"));
  assert.match(app, /\/api\/customer\/library/);
});

test("mobile account navigation reflects the authenticated customer session", () => {
  assert.ok(app.includes("function updateCustomerNavigation(isAuthenticated)"));
  assert.ok(app.includes("isAuthenticated?'My Library':'Log masuk / Daftar akaun'"));
  assert.ok(app.includes("async function syncCustomerNavigation()"));
  assert.ok(app.includes("void syncCustomerNavigation()"));
  assert.ok(app.includes("updateCustomerNavigation(true)"));
  assert.ok(app.includes("updateCustomerNavigation(false)"));
  assert.ok(html.includes('class="mobile-account-link"'));
});

test("My Library opens the authenticated PDF in a paginated canvas reader on mobile browsers", () => {
  assert.ok(app.includes(String.fromCharCode(36,36)+"('[data-library-read]')"));
  assert.ok(app.includes(String.fromCharCode(36,36)+"('[data-library-download]')"));
  assert.ok(app.includes("customerRequest('/api/customer/books/'"));
  assert.ok(app.includes("pdfjs.getDocument({data:bytes,isEvalSupported:false})"));
  assert.ok(app.includes("activePdfDocument.numPages"));
  assert.ok(app.includes("function renderReaderPage("));
  assert.ok(app.includes("reader-page-host"));
  assert.ok(html.includes('id="reader-dialog"'));
  assert.ok(html.includes('id="reader-canvas"'));
  assert.ok(html.includes('id="reader-prev"'));
  assert.ok(html.includes('id="reader-next"'));
  assert.ok(!html.includes('id="reader-frame"'));
  assert.ok(!app.includes("$('[data-library-book]').forEach"));
});

test("ToyyibPay return sends paid customers to their account library", () => {
  assert.ok(paymentReturn.includes('href="/?account=1"'));
  assert.ok(paymentReturn.includes("data.paid"));
  assert.ok(paymentReturn.toLowerCase().includes("log masuk menggunakan e-mel akaun"));
  assert.ok(!paymentReturn.includes("apabila fungsi perpustakaan pelanggan diaktifkan"));
});

test("My Library renders the original book cover through the optimized public thumbnail endpoint", () => {
  assert.match(app, /cover\?size=thumbnail/);
  assert.match(app, /library-book-cover/);
  assert.ok(app.includes("$('.library-book-cover img',list)"));
  assert.ok(app.includes("$('[data-library-read]')"));
  assert.match(app, /loading="lazy"/);
  assert.match(worker, /url\.searchParams\.get\("size"\) === "thumbnail"/);
  assert.match(worker, /\.output\(\{ format: "image\/webp", quality: 78 \}\)/);
  assert.match(worker, /SELECT cover_path FROM books WHERE id = \?/);
});

test("payment return uses responsive branded confirmation layout without inline layout styles", () => {
  assert.match(paymentReturn, /class="payment-return-page"/);
  assert.match(paymentReturn, /payment-result-card/);
  assert.match(paymentReturn, /styles\.css\?v=20261212-library-cover-payment-layout/);
  assert.doesNotMatch(paymentReturn, /style="/);
  assert.match(paymentReturn, /dataset\.state="success"/);
  assert.match(paymentReturn, /api\/payments\/verify/);
});
