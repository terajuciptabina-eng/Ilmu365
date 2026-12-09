# Project status — ILMU 365

## Milestone 01: Public storefront

- [x] Standalone project structure and brand direction
- [x] Responsive editorial storefront for mobile and desktop
- [x] Proposal-aligned 30-category data and demonstration catalogue
- [x] Search, category filters, curated/latest/free filters and sorting
- [x] Book detail view and local cart persistence
- [x] GitHub Pages deployment workflow
- [x] Custom domain `ilmu365.hellogomogie.com` configured
- [x] GitHub Pages DNS check successful and Enforce HTTPS enabled
- [x] Latest custom-domain deployment completed successfully
- [x] First real manuscript added to storefront catalogue as editorial review (ILM009)
- [x] Designed cover asset added and rendered in catalogue/detail view
- [x] Metadata corrected against supplied 34-page PDF (title, author, founder, series and subtitle)
- [x] Unapproved title blocked from free filter, price display and cart actions
- [x] Editorial/source audit recorded
- [x] Reconciled contents page to the 12 chapter headings present in the manuscript body
- [x] Retail price confirmed as RM9.90 and reflected in the public catalogue record
- [x] Editorial-review state still blocks add-to-cart and checkout
- [x] Generated and visually checked revised 34-page PDF proof; only page 4 contents table changed
- [ ] Complete citations and current legal-reference review before publication

## Milestone 02: Publishing backend foundation

- [x] Cloudflare Worker API source
- [x] D1 schema and 30-category seed migration
- [x] Public read-only catalogue and category endpoints
- [x] Cloudflare Access JWT verification and admin email allow-list
- [x] Protected publishing console source
- [x] Book metadata create/update and editorial status workflow
- [x] Rights confirmation and editorial approval gates
- [x] Administrative audit records
- [x] Automated tests for validation, Worker routes, CORS and catalogue integrity
- [x] GitHub Actions quality gate before production Pages deployment
- [ ] Create dedicated production D1 database and set its real database ID
- [ ] Configure Cloudflare Access application and administrator allow-list
- [ ] Deploy Worker and verify live health/catalogue/admin protection
- [ ] Connect the deployed API to the public storefront

**Important:** backend source is merged, but the Worker is not production-deployed. The storefront catalogue contains ILM009 as a real manuscript entry in editorial review; other entries remain demonstration data. The Worker is not production-deployed and the storefront currently uses the static JSON catalogue.

## Milestone 03: Customer commerce and digital library

- [ ] Customer registration, authentication and account recovery
- [ ] Server-validated cart, checkout and order records
- [ ] Malaysia payment gateway and signed webhook processing
- [ ] Refunds, reconciliation and transactional notifications
- [ ] Purchase entitlements and secure private e-book delivery
- [ ] Customer library, reader, bookmarks and reading progress
- [ ] Verified-purchase reviews and moderation

## Milestone 04: Publishing operations expansion

- [ ] Full role-based permissions and staff roles
- [x] Protected single-version PDF manuscript upload source and admin UI (private R2 binding required)
- [x] PDF signature and 25 MB upload validation
- [ ] R2 bucket creation/binding and live upload verification
- [ ] Manuscript version history and replacement workflow
- [x] Protected editorial source register API, Publishing Console UI and manual verification workflow\n- [ ] Complete human source verification and citation review for each manuscript
- [ ] Scheduled publication and advanced audit log views
- [ ] Publisher/author onboarding and rights agreements

## Milestone 05: Marketplace and revenue programmes

- [ ] Bundles, promotions and subscription plans
- [ ] Affiliate attribution, commission ledger and payouts
- [ ] Publisher revenue sharing and royalty statements
- [ ] Audiobook support and multilingual editions

No production customer payments, paid downloads or customer login are claimed as complete.
