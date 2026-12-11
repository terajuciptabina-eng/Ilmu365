# Project status — ILMU 365

Last verified: 10 December 2026

## Milestone 01: Public storefront

- [x] Responsive editorial storefront for mobile and desktop
- [x] Proposal-aligned 30-category catalogue
- [x] Search, category filters, curated/latest/free filters and sorting
- [x] Book detail view and local cart persistence
- [x] GitHub Pages deployment on `ilmu365.hellogomogie.com`
- [x] God Mode is the final Super Admin publication approval and publishes directly
- [x] Storefront customer account and My Library UI deployed
- [x] God Mode-published books do not require another approval layer before sale

## Milestone 02: Publishing backend

- [x] Cloudflare Worker API and D1 production database
- [x] 30-category seed migration
- [x] Public read-only catalogue and category endpoints
- [x] Protected Admin Console and ILMU365-owned admin authentication
- [x] Book metadata, editorial workflow, God Mode final publication and audit records
- [x] Private R2 bucket provisioning and private PDF storage binding
- [x] Protected cover image upload to private R2 with Worker-proxied public storefront delivery
- [x] Production health/smoke check verifies the EBOOKS_BUCKET binding is configured
- [x] Worker deployment on the same hostname under `/api/*` and `/admin*`
- [x] Production health check reports D1 connected
- [x] Production smoke test confirms 30 categories, public catalogue and Admin Console HTTP 200

## Milestone 03: Customer commerce and digital library

- [x] Customer registration, login and logout
- [x] Salted PBKDF2 password hashing and minimum 9-character password rule
- [x] Signed seven-day customer sessions with server-side revocation
- [x] Login-attempt throttling
- [x] Checkout requires a signed-in customer
- [x] Checkout pre-fills name and email from the authenticated customer profile
- [x] Customer phone is captured once when missing and reused from the profile on subsequent purchases
- [x] New ToyyibPay orders are bound to customer ID
- [x] Server-side payment verification before paid status and entitlement insertion
- [x] Purchase entitlements linked to customer ID
- [x] My Library lists only books owned by the signed-in customer
- [x] PDF delivery requires an active customer session and paid order entitlement
- [x] PDF served from private R2 with private/no-store response headers
- [x] Email ownership verification and password recovery flows (Resend adapter, single-use hashed tokens, expiry, rate limits, session revocation)
- [ ] Configure Resend API key and verified sender in Cloudflare; enable CUSTOMER_EMAIL_VERIFICATION only after configuration
- [ ] Transactional email receipts and account notifications
- [x] Super-admin read-only order and payment monitoring (search, status filters, pagination, line-item summaries and aggregate totals)
- [x] Read-only per-order ToyyibPay reconciliation checks for successful transaction, amount, payment reference and database status mismatches\n- [ ] Refund processing and automated gateway-to-ledger reconciliation ledger
- [x] In-browser PDF reader and authenticated PDF download from My Library
- [ ] Bookmarks and reading progress
- [ ] Verified-purchase reviews and moderation
- [ ] End-to-end live payment and customer PDF delivery test with a controlled real purchase

**Production boundary:** Customer account, checkout, entitlement and private PDF routes are deployed. GitHub Actions confirmed Worker deployment, D1 migration, Worker route smoke checks and GitHub Pages deployment. Automated tests passed. A real paid transaction and customer PDF download have not yet been executed; do not claim that the live purchase journey has been proven until that controlled test succeeds.

**Identity boundary:** Email verification and password recovery code is implemented. Production sending remains disabled until the owner configures a transactional email provider API key and verified sender in Cloudflare and explicitly enables CUSTOMER_EMAIL_VERIFICATION. Existing historic email-only entitlements are preserved but are not automatically assigned to new customer accounts.

## Milestone 04: Publishing operations expansion

- [x] Protected PDF manuscript upload source and admin UI
- [x] Unified Admin Console save flow for book metadata, cover image and PDF manuscript
- [x] Cover preview, JPEG/PNG/WebP signature validation and 8 MB limit
- [x] Published books without a PDF can receive their first manuscript; existing live PDF replacement and archived uploads are blocked
- [x] PDF signature and 25 MB upload validation
- [x] Private R2 provisioning
- [x] Manuscript version history and restore workflow
- [x] Editorial source register API and manual verification workflow
- [ ] Complete human source verification and citation review for each manuscript
- [ ] Scheduled publication and advanced audit log views
- [ ] Publisher/author onboarding and rights agreements

## Milestone 05: Marketplace and revenue programmes

- [ ] Bundles, promotions and subscription plans
- [ ] Affiliate attribution, commission ledger and payouts
- [ ] Publisher revenue sharing and royalty statements
- [ ] Audiobook support and multilingual editions

## Latest production release

- PR #90 merged: complete book cover and manuscript upload workflow
- Merge commit: `e85088d932b9176cfea299c99a4ef5ee40c6390b`
- Follow-up test corrections on `main`: SQL-comment-aware migration assertions and resilient My Library E2E fixture
- CI: 159/159 automated tests passed
- Production Cloudflare Worker deployment: passed, including private R2 binding health smoke check
- GitHub Pages validation and deployment: passed

### Previous production release

- PR #57 merged to `main`
- Merge commit: `03b7d5138984e68fc34bcf7795d9304d8d4a6e80`
- Pull-request CI and storefront validation: passed
- Production D1 migration: passed
- Cloudflare Worker deployment and same-host route verification: passed
- GitHub Pages deployment: passed after retrying a transient GitHub Pages artifact lookup failure


## Milestone 06: Transactional email notifications

- [x] Zoho Mail REST API sender with OAuth refresh-token support
- [x] Idempotent D1 outbox for buyer receipts and publisher sale notices
- [x] Buyer receipt queued only after a paid order is confirmed and entitlements are created
- [x] Free-only order sends a library-availability confirmation to the buyer
- [x] Seller routing only to active publisher admin accounts matching the book creator email; no guessed seller recipient
- [x] Bounded retries with exponential backoff and five-minute Worker cron
- [x] Delivery status and Zoho message ID persisted in the outbox
- [ ] Configure Zoho OAuth client ID, client secret, refresh token and Mail Account ID as GitHub Actions secrets
- [ ] Confirm Zoho data-center API base URL and sender address against the active Zoho Mail account
- [ ] Controlled buyer and publisher test transactions; verify receipt and sale notice delivery
- [ ] Seller onboarding/ownership mapping for books not created by an active publisher account

**Activation boundary:** The notification code can queue messages now, but live delivery remains inactive until Zoho OAuth credentials and account ID are added to GitHub Actions secrets and the production Worker is redeployed. Existing customer verification/password-reset mail remains on the separate Resend integration.
