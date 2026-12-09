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

**Important:** backend source is merged, but the Worker is not production-deployed. The frontend currently uses demonstration catalogue data.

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
- [ ] Manuscript upload, versioning and file validation
- [ ] Editorial sources, fact-checking and citation records
- [ ] Scheduled publication and advanced audit log views
- [ ] Publisher/author onboarding and rights agreements

## Milestone 05: Marketplace and revenue programmes

- [ ] Bundles, promotions and subscription plans
- [ ] Affiliate attribution, commission ledger and payouts
- [ ] Publisher revenue sharing and royalty statements
- [ ] Audiobook support and multilingual editions

No production customer payments, paid downloads or customer login are claimed as complete.
