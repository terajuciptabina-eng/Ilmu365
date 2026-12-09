# ILMU 365 — Product Roadmap

This roadmap translates the business proposal into deliverable product stages. A feature is only marked complete after its implementation and acceptance checks are verified.

## Stage 1 — Public storefront

**Status: frontend prototype implemented**

- [x] Responsive editorial storefront.
- [x] Browse the 30 subject categories.
- [x] Search title, author, category and description.
- [x] Curated, latest and free catalogue filters.
- [x] Sort by title and price.
- [x] Book detail dialog.
- [x] Persistent local shopping cart and quantity controls.
- [ ] Real book preview content and per-book sample permissions.
- [ ] Replace demonstration catalogue entries with approved, publishable titles.
- [ ] Verify GitHub Pages deployment and custom domain decision.

## Stage 2 — Customer accounts and commerce

**Status: not started — requires backend and payment-provider decision**

- [ ] Secure registration, login, logout and account recovery.
- [ ] Customer profile and consent/privacy controls.
- [ ] Server-side cart validation and price calculation.
- [ ] Order records with immutable item and price snapshots.
- [ ] Payment gateway integration and signed webhook verification.
- [ ] Idempotent payment processing, refunds and reconciliation.
- [ ] Automatic entitlement grant after verified payment.
- [ ] Secure download delivery with expiring access links.
- [ ] Transactional email receipts and order notifications.

**Acceptance:** a customer can complete a verified test payment, see the order in their account, and access only the purchased digital assets. A failed, pending or forged payment event must never grant access.

## Stage 3 — Digital library and reader experience

**Status: not started**

- [ ] Personal library containing owned and entitled titles.
- [ ] Responsive in-browser reader.
- [ ] Resume reading position and bookmarks.
- [ ] Secure download history and device/session controls.
- [ ] Verified-purchase ratings and reviews.
- [ ] Review reporting, moderation and publisher response workflow.

**Acceptance:** entitlements are checked server-side for every read/download request; reading progress is associated with the authenticated user and book.

## Stage 4 — Publishing operations and editorial CMS

**Status: not started**

- [ ] Admin roles and least-privilege permissions.
- [ ] Book, category, author and edition management.
- [ ] Manuscript upload and version history.
- [ ] Editorial states: draft, review, revision, approved, scheduled, published, archived.
- [ ] Fact-checking, source and citation records.
- [ ] Copyright and licence declarations.
- [ ] Human approval gates for sensitive subject areas.
- [ ] Cover and interior file validation.
- [ ] Publishing schedule and audit log.

**Acceptance:** no manuscript can become publicly purchasable without the required editorial approval, rights confirmation and publication metadata.

## Stage 5 — Revenue programmes

**Status: not started**

- [ ] Bundles and promotional pricing.
- [ ] Membership tiers and recurring subscriptions.
- [ ] Subscription entitlement rules and cancellation handling.
- [ ] Affiliate links, attribution windows and fraud controls.
- [ ] Commission ledger, approval and payout records.
- [ ] Sales, catalogue and cohort reporting.

**Acceptance:** every discount, subscription entitlement and affiliate commission is calculated and auditable on the server; financial records cannot be edited through the browser.

## Stage 6 — Publisher marketplace

**Status: future expansion**

- [ ] Publisher and author applications.
- [ ] Identity, ownership and rights verification.
- [ ] Publisher dashboard and catalogue submissions.
- [ ] Revenue-share agreements and royalty statements.
- [ ] Editorial moderation and takedown process.
- [ ] Dispute, copyright complaint and appeal workflow.

## Stage 7 — Audio, language and regional expansion

**Status: future expansion**

- [ ] Audio editions and accessible playback controls.
- [ ] Multilingual metadata and edition relationships.
- [ ] Localised pricing, tax and payment methods.
- [ ] Regional publishing and distribution compliance.
- [ ] Mobile applications when justified by product demand.

## Cross-cutting requirements

- Security: authentication, authorisation, rate limits, input validation, secret management and audit logging.
- Privacy: data minimisation, clear consent, retention and deletion workflows.
- Content integrity: human editorial review, source verification, plagiarism checks and rights management.
- Reliability: backups, monitoring, error reporting and tested recovery procedures.
- Accessibility: keyboard support, semantic structure, contrast and scalable text.
- Quality: automated tests for critical flows and manual acceptance tests on iOS Safari, Android browsers and desktop.

## Architecture decisions still required

The frontend is currently a static site. Production commerce cannot safely be implemented only in browser JavaScript. Before Stage 2, select and document:

1. Backend/runtime and hosting.
2. Database and migration strategy.
3. Authentication provider and account model.
4. Payment gateway for Malaysia and webhook verification.
5. Private object storage and secure e-book delivery.
6. Transactional email provider.
7. Operational ownership, backup and incident procedures.

Do not commit provider secrets or private book files to this public repository.
