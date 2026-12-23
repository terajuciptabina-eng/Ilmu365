# ILMU 365

**Digital Publishing & E-book Marketplace**  
*Ilmu Baharu Setiap Hari.*

ILMU 365 is a Malaysian digital publishing platform focused on discovering, publishing, purchasing and reading digital books across multiple fields of knowledge.

## Current production implementation

### Public storefront
- Responsive editorial storefront for mobile and desktop.
- 30 subject categories aligned with the project proposal.
- Search, category filters, latest/curated/free filters and sorting.
- Book details and shopping cart.
- Custom domain: [ilmu365.hellogomogie.com](https://ilmu365.hellogomogie.com), deployed through GitHub Pages.
- God Mode is the Super Admin’s final publication approval. A book published through God Mode is treated as finally approved; no additional editorial, source-register, manuscript-QC or rights-confirmation approval gate may block its sale. A paid book still needs an explicit price and a private PDF object in R2. Other sample catalogue entries remain demonstration content.

### Publishing backend
- Cloudflare Worker API and D1 production database.
- Public read-only book and category endpoints.
- Protected publishing console at `/admin`, with ILMU365-owned admin authentication.
- Worker routes share the storefront hostname under `/api/*` and `/admin*`.
- Book metadata, editorial states, rights confirmation and administrative audit records.
- Admin Console supports cover image upload (JPEG/PNG/WebP, 8 MB) and PDF manuscript upload in one save flow.
- Cover images remain in the private R2 bucket and are delivered to the storefront through the Worker; internal R2 object keys are not exposed by the public catalogue.
- Private manuscript storage through Cloudflare R2.
- Production health check confirms D1 connectivity; deployment smoke checks verify 30 categories, public catalogue and Admin Console.

### Customer accounts, payments and My Library
- Customer registration, login and logout using ILMU365-owned customer identities and sessions.
- Google and Facebook customer sign-up/sign-in through server-side OAuth callbacks, mapped to the same ILMU365 customer account and My Library (provider credentials and callback setup are required; see [Social Auth Setup](docs/SOCIAL_AUTH_SETUP.md)).
- Optional Resend-based email ownership verification and password recovery, enabled only after the owner configures a verified sender and Worker secret.
- Salted PBKDF2 password hashing, minimum 9-character passwords, signed seven-day sessions and login-attempt throttling.
- Checkout requires a signed-in customer and associates each new order with that customer ID.
- Checkout reads name and email from the authenticated customer profile; phone is requested once when missing and saved for subsequent purchases.
- ToyyibPay payment settlement is verified server-side before an order is marked paid and entitlements are issued. Sandbox and production use separate credentials/category codes, selected by a Cloudflare Worker runtime variable.
- My Library lists purchases belonging to the authenticated customer.
- Super-admin order operations view provides paginated order search, customer/order identifiers, line-item summaries, ToyyibPay Bill Code/payment reference, payment status and aggregate totals. The view is read-only and does not initiate refunds or alter payment records. Super admins can also query ToyyibPay transactions per order to identify database/gateway status, amount or reference mismatches without changing the order or entitlement.
- An in-browser PDF reader and authenticated PDF download are available from My Library.
- Paid PDF delivery is authorized server-side against the customer ID and a paid order entitlement. Files are served from private R2 with private/no-store cache headers; no public R2 URL is exposed.

**Production verification boundary:** customer account, checkout, entitlement and private PDF endpoints are deployed. CI and deployment smoke checks passed, including the D1 migration and same-host Worker route checks. A controlled live purchase and customer PDF download have not yet been completed, so the full real-money customer journey is not yet claimed as verified.

## Not yet production-ready

- Email ownership verification and password recovery are implemented but remain disabled until a transactional email provider key and verified sender are configured in Cloudflare.
- Transactional purchase receipts and account notifications.
- Refund processing and gateway-to-ledger reconciliation (manual finance workflow remains outstanding).
- Bookmarks and reading progress.
- Verified-purchase reviews and moderation.
- Bundles, subscriptions, affiliate attribution and publisher revenue sharing.
- Publisher onboarding, royalty accounting, audiobooks and multilingual editions.
- Legal-reference and citation review may be handled separately; it is not an additional approval gate after God Mode publication.

Existing historic email-only entitlements are preserved but are not automatically assigned to new customer accounts. Do not publish private e-book files or payment credentials in this public repository. Access to paid content must be enforced server-side.

## Mandatory development rules

All contributors and automated coding workflows must follow [DEVELOPMENT_RULES.md](DEVELOPMENT_RULES.md): fix root causes in the original source, do not stack patches or overrides, add regression tests, and verify production behavior before claiming completion.

## Run locally

Serve the repository over HTTP because the catalogue is loaded as JSON:

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

For API development:

```bash
npm install
npm run dev:api
```

See [Backend Setup](docs/BACKEND_SETUP.md) before creating or deploying Cloudflare resources.

## Project structure

- `index.html` — storefront structure and customer dialogs.
- `styles.css` — responsive design system.
- `app.js` — catalogue, cart, customer account and My Library interactions.
- `src/worker.js` — Cloudflare Worker API and protected PDF routes.
- `src/customer-auth.js` — customer authentication and session validation.
- `src/payments.js` — ToyyibPay checkout and server-side settlement verification.
- `src/auth.js` — administrator authentication.
- `src/private-files.js` — private PDF and cover image upload validation.
- `migrations/` — D1 schema and seed data.
- `tests/` — automated validation, Worker, customer commerce and storefront tests.
- `.github/workflows/pages.yml` — quality gate and GitHub Pages deployment.
- `.github/workflows/cloudflare-api.yml` — Worker deployment and production route smoke tests.

See [PROJECT-STATUS.md](PROJECT-STATUS.md) for milestone status and remaining production acceptance checks.
