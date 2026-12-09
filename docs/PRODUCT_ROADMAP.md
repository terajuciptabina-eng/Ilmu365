# ILMU 365 — Product Roadmap

This roadmap translates the business proposal into deliverable product stages. A feature is only marked complete after its implementation and acceptance checks are verified.

## Stage 1 — Public storefront

**Status: deployed on GitHub Pages**

- [x] Responsive editorial storefront.
- [x] Browse the 30 subject categories.
- [x] Search title, author, category and description.
- [x] Curated, latest and free catalogue filters.
- [x] Sort by title and price.
- [x] Book detail dialog.
- [x] Persistent local shopping cart and quantity controls.
- [x] Custom domain `https://ilmu365.hellogomogie.com`, DNS verified and HTTPS enforced.
- [ ] Real book preview content and per-book sample permissions.
- [x] Add first real manuscript entry and designed cover (ILM009; editorial review only).
- [x] Reconcile the uploaded editable manuscript's original 18-entry contents table to the 12 actual chapter headings in the body.
- [x] Generate the 35-page A4 working editorial proof v2.1 with 12-chapter contents, section 27 clarification, TTPM jurisdiction note, Quranic verse artwork, JAKIM Malay-translation references and an 18-entry bibliography.
- [ ] Complete qualified Malaysian legal and Quran-text reviews, independent human copy-edit/proofread, rights/licence documentation and final publication QC before release.
- [ ] Replace remaining demonstration catalogue entries with approved, publishable titles.

## Stage 2 — Publishing backend foundation

**Status: source implemented; production deployment pending Cloudflare account configuration**

- [x] Cloudflare Worker API source and public catalogue endpoints.
- [x] D1 schema and 30-category seed migration.
- [x] Protected administrative routes using Cloudflare Access JWT verification.
- [x] Administrator email allow-list.
- [x] Publishing console source for book metadata management.
- [x] Editorial states: draft, review, approved, published, archived.
- [x] Rights confirmation and editorial approval gates.
- [x] Audit records for administrator changes.
- [x] Automated tests for Worker routes, CORS, validation and catalogue integrity.
- [x] Quality checks required before GitHub Pages deployment.
- [ ] Create dedicated production D1 database and configure the real database ID.
- [ ] Configure Cloudflare Access team, application audience and administrator allow-list.
- [ ] Deploy the Worker and test public and protected endpoints.
- [ ] Connect the production API to the storefront and verify published catalogue rendering.

**Acceptance:** public endpoints expose only published books; admin endpoints reject unauthenticated and non-allow-listed users; a book cannot be published without both rights confirmation and editorial approval.

## Stage 3 — Customer accounts and commerce

**Status: not started — requires authentication and payment-provider decisions**

- [ ] Secure registration, login, logout and account recovery.
- [ ] Customer profile and consent/privacy controls.
- [ ] Server-side cart validation and price calculation.
- [ ] Order records with immutable item and price snapshots.
- [ ] Payment gateway integration and signed webhook verification.
- [ ] Idempotent payment processing, refunds and reconciliation.
- [ ] Automatic entitlement grant after verified payment.
- [x] Protected private PDF upload endpoint source (not yet account-configured).
- [ ] Secure customer download delivery with expiring access links and purchase entitlements.
- [ ] Transactional email receipts and order notifications.

**Acceptance:** a customer can complete a verified test payment, see the order in their account, and access only the purchased digital assets. A failed, pending or forged payment event must never grant access.

## Stage 4 — Digital library and reader experience

**Status: not started**

- [ ] Personal library containing owned and entitled titles.
- [ ] Responsive in-browser reader.
- [ ] Resume reading position and bookmarks.
- [ ] Secure download history and device/session controls.
- [ ] Verified-purchase ratings and reviews.
- [ ] Review reporting, moderation and publisher response workflow.

**Acceptance:** entitlements are checked server-side for every read/download request; reading progress is associated with the authenticated user and book.

## Stage 5 — Publishing operations expansion

**Status: foundation implemented; operational capabilities remain incomplete**

- [x] Book metadata create/update and editorial state workflow.
- [x] Rights and editorial approval checks before publication.
- [x] Basic administrative audit records.
- [ ] Full role-based permissions and least-privilege staff roles.
- [ ] Category, author and edition management.
- [x] Protected single-version PDF manuscript upload source with file validation (requires private R2 bucket binding).
- [ ] Configure R2 bucket and verify live private upload.
- [ ] Manuscript version history and controlled replacement workflow.
- [x] Protected editorial source register API with source types, publication dates, verification states and audit records.
- [x] Publishing Console UI to add, list and manually verify/reject sources with notes.
- [ ] Complete human source cross-check and fact-checking reports for each manuscript.
- [ ] Human approval gates for sensitive subject areas.
- [ ] Cover and interior file validation.
- [ ] Publishing schedule and audit log viewer.

**Current first-title gate:** ILM009 is listed for discovery but remains non-purchasable. The editable source manuscript has been received and converted to a working DOCX. Its original contents table listed 18 entries while the body contains 12 chapters; a corrected 12-chapter contents table and a 35-page A4 working editorial proof v2.1 with an 18-entry bibliography has been generated. The publisher-confirmed price is RM9.90 and author permission has been confirmed in the project conversation. Qualified Malaysian legal review, qualified Quran-text review of the Arabic artwork against an authorised mushaf and Malay translations, independent human copy-edit/proofread, written rights/licence scope, final manuscript QC, and secure paid-delivery testing remain open. JAKIM sources support the Malay meanings/translations cited; they do not independently authenticate the Arabic artwork. The source manuscript and paid e-book file are not stored in this public repository. See [ILM009 editorial review](editorial-review-ILM009.md).

**Acceptance:** no manuscript can become publicly purchasable without required editorial approval, rights confirmation and publication metadata.

## Stage 6 — Revenue programmes and publisher marketplace

**Status: future expansion**

- [ ] Bundles and promotional pricing.
- [ ] Membership tiers and recurring subscriptions.
- [ ] Subscription entitlement rules and cancellation handling.
- [ ] Affiliate links, attribution windows and fraud controls.
- [ ] Commission ledger, approval and payout records.
- [ ] Publisher and author applications.
- [ ] Identity, ownership and rights verification.
- [ ] Revenue-share agreements and royalty statements.
- [ ] Editorial moderation and takedown process.
- [ ] Dispute, copyright complaint and appeal workflow.

**Acceptance:** discounts, subscription entitlements, affiliate commissions and publisher royalties are calculated and auditable server-side.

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

Production commerce cannot safely be implemented only in browser JavaScript. Before Stage 3, select and document:

1. Authentication provider and account model.
2. Payment gateway for Malaysia and webhook verification.
3. Private object storage and secure e-book delivery.
4. Transactional email provider.
5. Operational ownership, backup and incident procedures.

Do not commit provider secrets or private book files to this public repository.


### ILM009 proof update — 10 December 2026 (v2.1)

- Current working proof: 35-page A4 DOCX/PDF v2.1.
- The near-empty page caused by a section break was removed by continuous reflow; no manuscript paragraphs were removed.
- Catalogue page_count is 35; availability remains editorial_review and the title remains non-purchasable.
- JAKIM references are explicitly described as support for Malay meanings/translations only; Arabic artwork still requires verification against an authorised mushaf by a qualified reviewer.
- Legal review, independent human copy-edit, rights/licence evidence, final art permissions, private R2 upload and paid-delivery acceptance tests remain open.


### ILM009 proof update — v2.2

- The 35-page A4 proof has been updated to v2.2.
- All 18 bibliography access dates are now 10 December 2026.
- Corrected JAKIM source attribution is maintained: the official sources support the cited Malay meanings/translations; Arabic artwork still requires independent review against an authorised mushaf.
- Catalogue page_count remains 35 and availability remains editorial_review.
- Publication gates remain open.


### ILM009 proof update — v2.3

- The 35-page A4 working proof is v2.3.
- Section 27 references now point to the AGC online updated Act 593 text as at 4 July 2023, which itself disclaims authentic-text status until formal reprint. Legal verification remains outstanding.
- Catalogue page_count remains 35 and availability remains editorial_review.
- No manuscript/PDF is committed to the public repository. Release gates remain open.
