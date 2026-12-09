# ILMU 365

**Digital Publishing & E-book Marketplace**  
*Ilmu Baharu Setiap Hari.*

ILMU 365 is a Malaysian digital publishing platform focused on discovering, publishing, purchasing and reading digital books across multiple fields of knowledge.

## Product direction

The platform is designed to grow from a publisher-owned e-book storefront into a broader publishing ecosystem:

- Discover books by title, category, author and keyword.
- Editorial discovery for new releases and curated selections.
- Book details and sample previews before purchase.
- Secure online payment and automatic digital fulfilment.
- Personal digital library for purchased books.
- Reader ratings and reviews.
- Book bundles, membership and subscription access.
- Affiliate and agent marketing programmes.
- A future multi-publisher marketplace with revenue sharing.
- Future audio editions and multilingual publishing.

## Current implementation

### Public storefront

- Responsive editorial storefront for mobile and desktop.
- 30 subject categories aligned with the project proposal.
- First real ILMU 365 title added: *NGO ATAU POLIS? Siapa Memberikan Mereka Kuasa?* by Sukhairi bin Napiah, with a designed cover and verified manuscript metadata.
- The first title is listed as **Dalam Semakan** at the publisher-confirmed price of **RM9.90**. It remains non-purchasable until editorial/source review and production checkout are complete.
- Search across title, author, category and description.
- Curated, latest and free catalogue filters.
- Price and title sorting.
- Book detail dialog.
- Browser-persisted shopping cart with quantity controls.
- Clear account and payment availability states.
- Accessible navigation, dialogs, keyboard controls and empty states.
- Custom domain: [ilmu365.hellogomogie.com](https://ilmu365.hellogomogie.com), deployed through GitHub Pages.

### Publishing backend foundation

- Cloudflare Worker API source in `src/worker.js`.
- D1 schema and category seed migrations in `migrations/`.
- Public read-only book and category endpoints.
- Cloudflare Access JWT verification and administrator email allow-list.
- Protected publishing console at `https://ilmu365.hellogomogie.com/admin`, served by the Worker route on the storefront hostname.
- API endpoints share the same hostname under `/api/*`; the GitHub Pages storefront remains at `/`.
- Book metadata create/update workflow with editorial states.
- Rights confirmation and editorial approval gates before publication.
- Audit records for administrative book changes.
- Automated tests for validation, Worker routes, CORS and catalogue integrity.
- GitHub Actions quality checks run before Pages deployment.

**Deployment boundary:** the storefront is deployed on GitHub Pages. The production API and Admin Console run on the `ilmu365-api` Worker, routed through the same hostname at `/api/*` and `/admin*`. The `ilmu365` DNS record must be proxied through Cloudflare for path-based Worker routes to execute. Admin authentication is ILMU365-owned and does not require Cloudflare Access.

The catalogue now contains one real manuscript entry in editorial review at RM9.90. The remaining sample titles are demonstration content and must not be treated as real sales rankings, verified reader ratings or published books. See [ILM009 editorial review](docs/editorial-review-ILM009.md) for source checks and publication blockers.

## Not yet implemented

The following are not production-ready:

- Customer registration, login, logout and account recovery.
- Order database and payment gateway integration.
- Payment webhook verification, refunds and reconciliation.
- Private manuscript upload source using a Cloudflare R2 binding (requires account-side bucket configuration).
- Secure customer e-book delivery, signed links and purchase entitlements remain unimplemented.
- Customer digital library, in-browser reader and download history.
- Reviews, moderation and verified-purchase rules.
- Membership plans, subscription billing and access control.
- Affiliate attribution, commission ledger and payout management.
- Publisher onboarding, manuscript upload/versioning and royalty accounting.
- Full role-based publishing permissions and editorial source/citation management.
- Audiobook playback and multilingual catalogue operations.

Do not publish private e-book files or payment credentials in this public repository. Access to paid content must be enforced server-side; hiding a download link in the frontend is not sufficient.

## Design principles

- A coherent visual system; avoid stacked CSS overrides and one-off component styling.
- Editorial hierarchy, restrained colour and purposeful typography.
- Mobile-first layouts with clear touch targets and readable content.
- Every visible action must work or clearly state that the capability is not yet available.
- No fabricated sales numbers, reader reviews, ratings or social proof.
- Human editorial review, source verification, copyright checks and responsible AI assistance before publication.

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

## GitHub Pages

The deployment workflow is `.github/workflows/pages.yml`. In GitHub repository settings, Pages must use **GitHub Actions** as its deployment source. Pull requests run quality checks without publishing a preview over production. Pushes to `main` deploy only after the quality job passes.

## Project structure

- `index.html` — storefront structure and dialogs.
- `styles.css` — unified responsive design system.
- `app.js` — catalogue, search, cart and interaction logic.
- `data/books.json` — storefront catalogue, including ILM009 in editorial review and demonstration placeholders.
- `assets/covers/` — approved-in-progress cover artwork assets.
- `data/categories.json` — the 30 proposal categories.
- `src/worker.js` — Cloudflare Worker API.
- `src/admin.js` — protected publishing console.
- `src/auth.js` — Cloudflare Access identity verification.
- `src/validation.js` — book input and editorial workflow validation.
- `src/private-files.js` — private PDF upload validation.
- `migrations/` — D1 schema and seed data.
- `tests/` — automated validation, Worker and storefront data tests.
- `.github/workflows/pages.yml` — quality gate and GitHub Pages deployment.
- `.github/workflows/cloudflare-api.yml` — Worker deployment and same-host route smoke tests.

## Development roadmap

See [Product Roadmap](docs/PRODUCT_ROADMAP.md) for staged delivery and production acceptance requirements.
