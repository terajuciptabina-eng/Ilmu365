# ILMU 365 — Backend Foundation

## Architecture

- Frontend: GitHub Pages at `https://ilmu365.hellogomogie.com`.
- API: Cloudflare Worker in `src/worker.js`.
- Database: Cloudflare D1, schema tracked in `migrations/`.
- Admin access: ILMU365-owned login, PBKDF2 password hashes, short-lived HS256 JWT and D1 session-version revocation. No ILMU365 administrator authentication dependency.
- Private e-book content: never store paid manuscripts or e-books in this public GitHub repository. The Worker includes an Access-protected upload route that writes to a private R2 binding when configured; customer delivery remains a later milestone.

The Worker exposes public read-only catalogue endpoints and protected administrative book-management endpoints. This is a backend foundation; it does not yet implement customer accounts, checkout, payment processing, or paid-file delivery.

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

ILMU365 admin access follows the GomoGie Worker pattern and does not depend on ILMU365 administrator authentication. Configure Worker Secrets (never repository variables or source files):

- \`JWT_SECRET\` — random secret, minimum 32 characters, dedicated to ILMU365.
- \`ILMU365_ADMIN_BOOTSTRAP_SECRET\` — one-time owner bootstrap secret. Use it once at \`/admin\`; bootstrap closes permanently after the first super admin is created.
- \`TOYYIBPAY_SECRET_KEY\` and \`TOYYIBPAY_CATEGORY_CODE\` — same ToyyibPay account credentials used by TerajuWorks, stored separately in this Worker.
- \`TOYYIBPAY_MODE\` — Worker variable \`live\` (default) or \`sandbox\`.

Admin passwords are PBKDF2-SHA256 hashed. Tokens expire after eight hours and are checked against the active D1 admin record and session version on every protected request. Logout revokes the current token. Do not share the bootstrap key or paste gateway credentials into chat.

## 3. Configure frontend origins

The committed Worker configuration already allows the production storefront origin:

- `https://ilmu365.hellogomogie.com`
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
- `GET /api/books?q=...&category=...&limit=24&offset=0`
- `GET /api/admin/books` — JWT-authenticated administrator protected.
- `POST /api/admin/books` — protected.
- `PUT /api/admin/books/:uuid` — protected.
- `DELETE /api/admin/books/:uuid` — protected, unpublished records only.
- `GET /api/admin/books/:uuid/versions` — protected manuscript version history.
- `PUT /api/admin/books/:uuid/ebook` — protected upload; each PDF becomes a new private R2 version.
- `POST /api/admin/books/:uuid/versions/:versionId/restore` — protected restore; switches the active version without deleting other objects.

A book can only be published when both rights confirmation and editorial approval are true. Admin changes are written to the audit table. Published books must be archived rather than deleted.

## 5. Deployment

Before deployment:

1. Replace the D1 placeholder with the actual database ID.
2. Configure the Access application, allow-list and allowed origins.
3. Apply remote D1 migrations after verifying the account and database.
4. Deploy using `npm run deploy:api`.
5. Test health, public catalogue and blocked unauthenticated admin requests.
6. Record the Worker API URL in frontend configuration.

## Data contract

Public book prices are integer sen (RM9.90 = 990). `price_set` distinguishes an explicitly free title (`price_minor = 0`, `price_set = 1`) from an editorial record whose price is still pending (`price_set = 0`). Existing published titles and records with a positive legacy price are preserved as priced during migration. A legacy draft with RM0 is deliberately treated as unconfirmed and must be reviewed. A title cannot transition to published until a price is explicitly set. Browser values are never trusted for a future checkout total. Private e-book paths are not exposed by the public API.

## Security boundaries

- Admin routes require a verified ILMU365 administrator authentication JWT and allow-listed email.
- Public routes return published records only.
- SQL statements use bound parameters.
- Request bodies are size-limited and validated.
- Unknown book fields are rejected.
- Paid book assets are not exposed by this API.
- Payment and customer entitlement must be implemented server-side in a later milestone.

## Deployment boundary

The frontend custom domain is configured independently from the API. The API is not production-ready until a real D1 database ID, ILMU365 administrator authentication settings, and a deployed Worker URL have been configured and tested. Do not mark the API live based only on a successful GitHub Pages deployment.

## 6. Private manuscript storage (R2)

The protected admin console can upload a PDF to `PUT /api/admin/books/:uuid/ebook`. The route:
- requires a valid ILMU365 administrator authentication JWT and administrator allow-list membership;
- accepts PDF only, checks the `%PDF-` signature and enforces a 25 MB limit;
- writes to the `EBOOKS_BUCKET` R2 binding with private/no-store metadata;
- records only the private object key and upload timestamp in D1;
- never returns a public object URL and refuses replacement of published/archived files through the basic upload flow.

Before using this feature, create a **private** R2 bucket named `ilmu365-private-books` in the intended Cloudflare account and add an R2 binding named `EBOOKS_BUCKET` to the Worker configuration. Do not enable public bucket access or a public custom domain. Apply migrations through `npm run db:remote` only after checking the D1 database ID.

This is private manuscript storage, not paid delivery. No customer download endpoint is enabled until customer identity, verified payment, entitlement checks and expiring delivery authorization are implemented and tested.


## 7. Automated production bootstrap and deployment

A manual GitHub Actions workflow is available at **Actions → Deploy ILMU 365 API to Cloudflare → Run workflow**. It creates/reuses the dedicated D1 database `ilmu365-db`, creates/reuses the private R2 bucket `ilmu365-private-books`, applies migrations, deploys the Worker, smoke-tests the API, then writes the detected Worker URL into `config.js` and pushes that public endpoint configuration to `main` so GitHub Pages can deploy the live API connection.

Before running it, configure these GitHub repository secrets:

- `CLOUDFLARE_API_TOKEN` — scoped to the intended Cloudflare account with **D1 Write**, **Workers R2 Storage Write**, and **Workers Scripts Edit** permissions.
- `CLOUDFLARE_ACCOUNT_ID` — the 32-character ID of that same account.

Configure these GitHub repository variables:

- `ACCESS_TEAM_DOMAIN` — e.g. the ILMU365 administrator authentication team domain, without protocol.
- `ACCESS_AUD` — audience tag from the ILMU365 administrator authentication application.
- `ADMIN_EMAILS` — comma-separated exact administrator email addresses.

The two Cloudflare secrets are required. The three Access variables are optional as a group during initial public API deployment; if left empty, public catalogue endpoints work but all admin endpoints return 503 until Access is configured. Never put API tokens or other secrets in repository variables or source files.

### ILMU365 administrator authentication prerequisite

In the selected Cloudflare account, create Access self-hosted applications for the deployed Worker hostname covering both `/admin*` and `/api/admin/*`. Add an Allow policy for the exact administrator email(s). Configure the same team domain and application audience in the GitHub variables above. Do not protect the public `/api/books`, `/api/categories` or `/api/health` paths with an interactive Access login.

### Acceptance checks

The workflow must:
1. Run syntax and automated tests.
2. Create/reuse D1 and a private R2 bucket without enabling public bucket access.
3. Apply all D1 migrations remotely using the actual database UUID.
4. Deploy the Worker.
5. Verify `/api/health` reports `database: connected`.
6. Verify all 30 categories and a valid public books response.
7. Connect the storefront to the deployed Worker URL and trigger the Pages deployment.

A successful API deployment does not by itself enable sales. Customer identity, payment provider credentials/webhooks, order records, verified entitlements, private PDF upload, and secure time-limited e-book delivery remain separate production acceptance gates.


## 8. Manuscript version history

Migration `0007_manuscript_version_history.sql` creates the `ebook_versions` table. Existing `books.private_ebook_key` records are backfilled as version 1 so their R2 objects remain referenced. Each subsequent PDF upload creates a new unique private R2 object and a sequential version record, then switches the active pointer in D1. The upload flow never deletes older R2 objects. The Publishing Console shows version number, upload timestamp, file size and uploader; administrators can restore an earlier version. A restore changes the active pointer only and preserves every version object. Uploads and restores are written to the administrator audit log.

Apply migration 0007 to the intended D1 database before deploying the updated Worker. Verify that the R2 bucket remains private. This feature is source-complete but is not active in production until the Cloudflare D1 migration and Worker deployment succeed.

\n\n## 9. Manuscript Quality Control\n\nMigration `0008_manuscript_quality_control.sql` adds persisted QC status, report JSON and page count to each manuscript version. Uploads are checked for PDF header, terminal EOF marker, startxref, detectable page objects and file-size limit. Missing title/author metadata is recorded as a warning. JavaScript, automatic-open actions, Launch actions and embedded-file markers trigger manual review; they are not treated as proof of malware. Structural failures are marked failed. Only versions with QC status `passed` can move a book to approved or published. Existing versions are marked `not_checked` and must be uploaded/assessed again before a new approval or publication transition. Automated checks are not a full PDF parser, malware scan, content review or rights verification.\n
\n\n## 10. Editorial Approval & Publishing Readiness\n\nThe protected `GET /api/admin/readiness` endpoint powers the Publishing Readiness dashboard. It reports five independent gates per book: rights confirmation, at least one verified editorial source, an active manuscript version with QC status `passed`, editorial approval, and an explicitly set price (including an explicit free price of RM0). The Worker enforces verified-source, QC and price gates on new transitions to Approved or Published; existing rights/editorial transition checks remain in force. Dashboard readiness is operational guidance and does not replace legal review or editorial judgment.\n