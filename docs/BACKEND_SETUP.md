# ILMU 365 — Backend Foundation

## Architecture

- Frontend: GitHub Pages at `https://ilmu365.hellogomogie.com`.
- API and Admin Console: Cloudflare Worker `ilmu365-api` in `src/worker.js`, routed on the same hostname (`/api/*` and `/admin*`).
- Database: Cloudflare D1, schema tracked in `migrations/`.
- Admin access: ILMU365-owned login, PBKDF2 password hashes, short-lived HS256 JWT and D1 session-version revocation. No Cloudflare Access dependency.
- Book cover images and private e-book content are stored in the private `ilmu365-private-books` R2 bucket; never store uploaded assets or paid manuscripts in this public GitHub repository. Cover images are served through a Worker route while the bucket itself remains private. Customer PDFs are served only after checking the signed-in customer's paid entitlement.

The Worker exposes public catalogue endpoints, protected publishing administration, customer accounts, ToyyibPay checkout, server-side payment verification, My Library and authenticated PDF reading/download routes.

## 1. Create D1 database

```bash
npm install
npx wrangler login
npx wrangler d1 create ilmu365-db
```

Copy the returned database ID into `wrangler.jsonc`, replacing `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID`.

Apply schema locally:

```bash
npm run db:local
```

Apply schema remotely only after verifying the target Cloudflare account and database ID:

```bash
npm run db:remote
```

## 2. Configure administrator authentication

ILMU365 admin access follows the GomoGie Worker pattern and does not depend on Cloudflare Access. Configure Worker Secrets (never repository variables or source files):

- `JWT_SECRET` — random secret, minimum 32 characters, dedicated to ILMU365.
- `ILMU365_ADMIN_BOOTSTRAP_SECRET` — one-time owner bootstrap secret. Use it once at `/admin`; bootstrap closes permanently after the first super admin is created.
- `TOYYIBPAY_MODE` — Cloudflare Worker variable set explicitly to `sandbox` or `production`; it is not committed in `wrangler.jsonc`.
- `TOYYIBPAY_SANDBOX_SECRET_KEY` and `TOYYIBPAY_SANDBOX_CATEGORY_CODE` — sandbox credentials/category.
- `TOYYIBPAY_PRODUCTION_SECRET_KEY` and `TOYYIBPAY_PRODUCTION_CATEGORY_CODE` — live credentials/category.
- Mode-specific values take priority; legacy `TOYYIBPAY_SECRET_KEY` / `TOYYIBPAY_CATEGORY_CODE` remain as a migration fallback.

**Switching environments:** change `TOYYIBPAY_MODE` in Cloudflare Worker settings. `sandbox` uses only the sandbox endpoint; `production` uses only the live endpoint. Configure each environment’s Secret Key and Category Code as separate Worker values. A missing/invalid mode is rejected; there is no implicit live default. Switching requires no code change or deployment.

Admin passwords are PBKDF2-SHA256 hashed. Tokens expire after eight hours and are checked against the active D1 admin record and session version on every protected request. Logout revokes the current token. Do not share the bootstrap key or paste gateway credentials into chat.

## 3. Configure frontend origins

The committed Worker configuration already allows the production storefront origin:

- `https://ilmu365.hellogomogie.com`
- `https://hellogomogie.com` (GomoGie Discover public bookstore highlights)
- `https://terajuciptabina-eng.github.io`
- `http://localhost:4173`
- `http://127.0.0.1:4173`

Keep this list exact. Do not use wildcard CORS. If the storefront domain changes, update `ALLOWED_ORIGINS` deliberately.

## 4. Run and test

```bash
npm install
npm run db:local
npm test
npm run dev:api
```

Endpoints:

- `GET /api/health`
- `GET /api/categories`
- `GET /api/books?q=...&category=...&limit=24&offset=0`\n- `GET /api/books/:uuid/cover` — storefront image delivery through the Worker; no public R2 URL.
- `GET /api/admin/books` — JWT-authenticated administrator protected.
- `GET /api/admin/orders?limit=50&offset=0&status=paid&q=...` — super-admin-only, read-only commerce order monitoring with status summaries, customer/order search and pagination.
- `GET /api/admin/orders/:id/reconcile` — super-admin-only read-only ToyyibPay transaction lookup for an order; reports payment/amount/reference mismatches without changing order status or entitlements.
- `GET /api/admin/payments/gateway-check` — super-admin-only read-only live credential/category check using ToyyibPay `getCategoryDetails`; never returns credential values.
- `POST /api/admin/books` — protected.
- `PUT /api/admin/books/:uuid` — protected.
- `DELETE /api/admin/books/:uuid` — protected, unpublished records only.
- `GET /api/admin/books/:uuid/versions` — protected manuscript version history.
- `PUT /api/admin/books/:uuid/cover` — protected JPEG/PNG/WebP cover upload (maximum 8 MB) to private R2.\n- `PUT /api/admin/books/:uuid/ebook` — protected PDF upload (maximum 25 MB); each accepted PDF becomes a new private R2 version. Replacing an existing manuscript is blocked for published books; archived books reject uploads. A published book with no manuscript may receive its first PDF so it can become sale-ready.
- `POST /api/admin/books/:uuid/versions/:versionId/restore` — protected restore; switches the active version without deleting other objects.

A book can only be published when both rights confirmation and editorial approval are true. Admin changes are written to the audit table. Published books must be archived rather than deleted.

## 5. Deployment

Before deployment:

1. Replace the D1 placeholder with the actual database ID.
2. Configure the required GitHub repository secrets and allowed origins.
3. Apply remote D1 migrations after verifying the account and database.
4. Deploy using `npm run deploy:api`.
5. Test health, public catalogue and blocked unauthenticated admin requests.
6. Record the Worker API URL in frontend configuration.

## Data contract

Public book prices are integer sen (RM9.90 = 990). `price_set` distinguishes an explicitly free title (`price_minor = 0`, `price_set = 1`) from an editorial record whose price is still pending (`price_set = 0`). Existing published titles and records with a positive legacy price are preserved as priced during migration. A legacy draft with RM0 is deliberately treated as unconfirmed and must be reviewed. A title cannot transition to published until a price is explicitly set. Browser values are never trusted for a future checkout total. Private e-book paths are not exposed by the public API.

## Security boundaries

- Admin routes require a valid ILMU365 JWT and an active D1 admin account.
- Login is throttled after eight failed attempts per IP/email combination in a rolling 15-minute window.
- Public routes return published records only.
- SQL statements use bound parameters.
- Request bodies are size-limited and validated.
- Unknown book fields are rejected.
- Paid book assets are not exposed through public catalogue APIs or public R2 URLs.
- Customer endpoints require a valid signed customer session. Customer sessions expire after seven days and are revoked by incrementing the account session version on logout.
- Customer passwords are salted PBKDF2-SHA256 hashes; login attempts are throttled per IP/email key.
- Checkout requires a signed-in customer, enforces that the submitted email matches the account email, and calculates totals from published D1 book prices; browser-supplied prices are ignored.
- Checkout rejects books that are not published, rights-confirmed, explicitly priced, backed by a private R2 PDF, or missing from private R2 storage.
- ToyyibPay callback and return routes re-query ToyyibPay transactions before marking an order paid.
- Payment entitlements are linked to the customer ID only after server-side transaction verification.
- My Library returns only the signed-in customer's paid entitlements. PDF read/download routes independently re-check the customer ID, paid order and entitlement before streaming from private R2.
- PDF responses use private/no-store cache headers. The browser reader uses a short-lived in-memory object URL and revokes it when the reader closes.
- Email ownership verification, password recovery and transactional email receipts are not enabled because no outbound email provider is configured. Do not advertise those functions as available.

## Deployment boundary

The storefront and Worker share `ilmu365.hellogomogie.com`. Cloudflare Worker routes handle `/admin*` and `/api/*`; all other paths continue to the GitHub Pages origin. The `ilmu365` DNS record must be **Proxied (orange cloud)** for Worker routes to run. Do not change the apex `hellogomogie.com` or GomoGie `share` records. The API is not production-ready until D1, ILMU365 admin secrets and both same-host routes have been verified.

## 6. Private manuscript storage (R2)

The protected Admin Console supports cover images and PDF manuscripts.

### Book cover images

Cover images are uploaded to `PUT /api/admin/books/:uuid/cover`. The route:
- requires a valid ILMU365 administrator JWT and active D1 admin record;
- accepts JPEG, PNG or WebP only, verifies the file signature and enforces an 8 MB limit;
- writes the object to the private `EBOOKS_BUCKET` R2 binding;
- records the private object key in `books.cover_path`;
- serves the image through `GET /api/books/:uuid/cover`; the public catalogue receives a Worker URL, never an R2 object URL.

### Private manuscript PDFs

PDF manuscripts are uploaded to `PUT /api/admin/books/:uuid/ebook`. The route:
- requires a valid ILMU365 administrator JWT and active D1 admin record;
- accepts PDF only, checks the `%PDF-` signature and enforces a 25 MB limit;
- writes to the `EBOOKS_BUCKET` R2 binding with private/no-store metadata;
- records only the private object key and upload timestamp in D1;
- never returns a public object URL;
- refuses replacement of an existing manuscript on a published book and rejects all uploads to archived books; a published book that has no manuscript may receive its first PDF.

The Admin Console now lets an administrator create or edit a book and select its cover and PDF in the same save action. The book metadata is saved first to obtain its ID, then each selected asset is uploaded through its separately authenticated endpoint. If an asset upload fails, the error is shown and the book record remains saved so the administrator can retry the asset upload without recreating the book.

Before using these features, the deployment bootstrap must create/reuse the **private** R2 bucket named `ilmu365-private-books` and attach the `EBOOKS_BUCKET` binding to the Worker. Do not enable public bucket access or a public custom domain.

Customer account sign-in, My Library, browser PDF reading and download are implemented. Every read/download request revalidates the authenticated account's paid entitlement; no permanent public download URL is created. A controlled real-money purchase and customer PDF read/download test is still required before the complete purchase journey can be marked production-accepted.

## 7. Automated production bootstrap and deployment

A manual GitHub Actions workflow is available at **Actions → Deploy ILMU 365 API to Cloudflare → Run workflow**. It creates/reuses the dedicated D1 database `ilmu365-db`, creates/reuses the private R2 bucket `ilmu365-private-books`, applies migrations, deploys the Worker, smoke-tests the API, then writes the detected Worker URL into `config.js` and pushes that public endpoint configuration to `main` so GitHub Pages can deploy the live API connection.

Before running it, configure these GitHub repository secrets:

- `CLOUDFLARE_API_TOKEN` — scoped to the intended Cloudflare account with **D1 Write**, **Workers R2 Storage Write**, and **Workers Scripts Edit** permissions.
- `CLOUDFLARE_ACCOUNT_ID` — the 32-character ID of that same account.

Configure these GitHub repository secrets before deployment:

- `ILMU365_JWT_SECRET` — unique random secret (at least 32 characters).
- `ILMU365_ADMIN_BOOTSTRAP_SECRET` — strong one-time secret used to create the first super admin at `/admin`.

The Cloudflare account ID and API token are required. The deployment workflow requires both ILMU365 admin secrets and installs them as Worker Secrets. It must not receive ToyyibPay credentials.

**ToyyibPay credential boundary:** do not add `TOYYIBPAY_SECRET_KEY` or `TOYYIBPAY_CATEGORY_CODE` to GitHub Secrets, repository variables or source code. Configure both directly in the ILMU365 Cloudflare Worker, using the same account values as TerajuWorks:

```bash
npx wrangler secret put TOYYIBPAY_SANDBOX_SECRET_KEY
npx wrangler secret put TOYYIBPAY_PRODUCTION_SECRET_KEY
# Set TOYYIBPAY_SANDBOX_CATEGORY_CODE and TOYYIBPAY_PRODUCTION_CATEGORY_CODE as Worker variables.
# Set TOYYIBPAY_MODE to sandbox or production in Cloudflare Worker settings.
```

Set `TOYYIBPAY_MODE` to `sandbox` for testing, then change it to `production` when ready for live transactions. Deployment does not modify this setting. Never paste credentials into chat or commit them to the repository.

### ILMU365 administrator authentication prerequisite

No Cloudflare Access application is required for the Admin Console. The first owner is created once through the ILMU365 bootstrap screen at `/admin`, using the one-time `ILMU365_ADMIN_BOOTSTRAP_SECRET`. After the first super admin is created, bootstrap is permanently closed.

### Acceptance checks

The workflow must:
1. Run syntax and automated tests.
2. Create/reuse D1 and a private R2 bucket without enabling public bucket access.
3. Apply all D1 migrations remotely using the actual database UUID.
4. Deploy the Worker with routes for `ilmu365.hellogomogie.com/admin*` and `ilmu365.hellogomogie.com/api/*`.
5. Verify `https://ilmu365.hellogomogie.com/api/health` reports `database: connected`.
6. Verify all 30 categories, a valid public books response and `https://ilmu365.hellogomogie.com/admin` returns the Admin Console HTML.
7. Keep the storefront API base on `https://ilmu365.hellogomogie.com` and deploy the Pages site.

A successful API deployment does not by itself prove a complete sale. The account, checkout, order, server-side payment verification, customer entitlement, My Library and private PDF reader/download paths are deployed. A controlled live purchase followed by a successful PDF read/download and a denied cross-account access test remains a production acceptance gate. Email verification and password recovery require an outbound email provider and are not enabled.


## 8. Manuscript version history

Migration `0007_manuscript_version_history.sql` creates the `ebook_versions` table. Existing `books.private_ebook_key` records are backfilled as version 1 so their R2 objects remain referenced. Each subsequent PDF upload creates a new unique private R2 object and a sequential version record, then switches the active pointer in D1. The upload flow never deletes older R2 objects. The Publishing Console shows version number, upload timestamp, file size and uploader; administrators can restore an earlier version. A restore changes the active pointer only and preserves every version object. Uploads and restores are written to the administrator audit log.

Apply migration 0007 to the intended D1 database before deploying the updated Worker. Verify that the R2 bucket remains private. This feature is source-complete but is not active in production until the Cloudflare D1 migration and Worker deployment succeed.



## 9. Manuscript Quality Control

Migration `0008_manuscript_quality_control.sql` adds persisted QC status, report JSON and page count to each manuscript version. Uploads are checked for PDF header, terminal EOF marker, startxref, detectable page objects and file-size limit. Missing title/author metadata is recorded as a warning. JavaScript, automatic-open actions, Launch actions and embedded-file markers trigger manual review; they are not treated as proof of malware. Structural failures are marked failed. Only versions with QC status `passed` can move a book to approved or published. Existing versions are marked `not_checked` and must be uploaded/assessed again before a new approval or publication transition. Automated checks are not a full PDF parser, malware scan, content review or rights verification.



## 10. Editorial Approval & Publishing Readiness

The protected `GET /api/admin/readiness` endpoint powers the Publishing Readiness dashboard. It reports five independent gates per book: rights confirmation, at least one verified editorial source, an active manuscript version with QC status `passed`, editorial approval, and an explicitly set price (including an explicit free price of RM0). The Worker enforces verified-source, QC and price gates on new transitions to Approved or Published; existing rights/editorial transition checks remain in force. Dashboard readiness is operational guidance and does not replace legal review or editorial judgment.


## 11. Single-host routing (ILMU365)

The public storefront remains served by GitHub Pages at `/`. Cloudflare Worker routes on the same hostname forward `/admin*` and `/api/*` to `ilmu365-api`; this avoids separate `admin.ilmu365` and `api.ilmu365` TLS hostnames. In Cloudflare DNS, the existing `ilmu365.hellogomogie.com` CNAME to GitHub Pages must be **Proxied (orange cloud)** so Cloudflare can apply path-based Worker routes. Verify the GitHub Pages site still loads at `/` after enabling proxy. Keep the root `hellogomogie.com` and GomoGie `share.hellogomogie.com` DNS records unchanged. The previous Advanced Certificate custom hostnames are no longer required for the ILMU365 Admin/API paths; remove those old Worker custom domains only after the new same-host routes pass production smoke tests. Do not remove root-domain CAA records as part of this routing change.

## 12. Customer email verification and password recovery

The Worker includes an optional Resend-compatible transactional email adapter. It does not create a paid service, domain, or account automatically. Email delivery remains disabled until the owner configures a verified sender and enables the feature.

Configure the following directly in the intended Cloudflare account:

1. Verify a sending domain and sender address with Resend (or an API-compatible service only after adapting the provider endpoint and request contract).
2. Add the provider API key as a Worker secret; never put it in GitHub, repository variables, frontend configuration, or source code:

```bash
npx wrangler secret put RESEND_API_KEY
```

3. Set `CUSTOMER_EMAIL_FROM` to the verified sender address in `wrangler.jsonc` (or the Worker variables in Cloudflare).
4. Change `CUSTOMER_EMAIL_VERIFICATION` to `"true"` only after the API key and sender are configured, then deploy the Worker.

The adapter calls the Resend email API from the Worker. No provider credential is exposed to the browser. The API key is not synchronized by the GitHub Actions deployment workflow; a secret configured directly in Cloudflare remains separate from repository secrets.

### Account security behaviour

- With verification disabled (the default), existing registration and login behaviour is preserved.
- With verification enabled, new registrations receive a one-time verification link; no customer session is issued until the address is verified.
- Existing accounts without an `email_verified_at` value must verify before login. A successful password check prompts a verification email; the resend form is also available.
- Verification links expire after 24 hours. Password-reset links expire after one hour. Both are random, single-use tokens; only SHA-256 token digests are stored in D1.
- Password reset updates the salted PBKDF2 password hash and increments `session_version`, revoking existing sessions.
- Forgot-password responses do not reveal whether an email address is registered. Verification/resend responses likewise avoid account enumeration.
- Token issuance is limited to three emails per account and purpose per rolling hour. Provider failures do not expose credentials or token values in logs.
- Email verification and password recovery do not prove the legal identity of a customer; they verify control of the mailbox.

The migration `0011_customer_email_security.sql` adds the email verification timestamp and one-time token table. Until the owner supplies a provider key and verified sender, these flows must not be advertised as active in production.
