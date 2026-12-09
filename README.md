# ILMU 365

**Digital Publishing & E-book Marketplace**  
*Ilmu Baharu Setiap Hari.*

ILMU 365 is a Malaysian digital publishing platform concept focused on discovering, purchasing and reading digital books across multiple fields of knowledge.

## Product direction

The platform is intended to grow from a publisher-owned e-book storefront into a broader publishing ecosystem:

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

The current codebase is a **frontend storefront prototype**:

- Responsive editorial storefront for mobile and desktop.
- 30 subject categories.
- Search across title, author, category and description.
- Curated, latest and free catalogue filters.
- Price and title sorting.
- Book detail dialog.
- Browser-persisted shopping cart with quantity controls.
- Clear account and payment availability states.
- Accessible navigation, dialogs, keyboard controls and empty states.

The sample catalogue is demonstration content. It must not be treated as a real sales ranking, verified reader rating or a published catalogue.

## Not yet implemented

The following require backend services and are not represented as production-ready:

- User registration, authentication and account recovery.
- Order database and payment gateway integration.
- Payment webhook verification and refund handling.
- Secure e-book storage, signed delivery URLs and entitlement checks.
- Reader library, in-browser reader and download history.
- Reviews, moderation and verified-purchase rules.
- Membership plans, subscription billing and access control.
- Affiliate attribution, commission ledger and payout management.
- Publisher onboarding, manuscript submission and royalty accounting.
- Protected publishing console, D1 catalogue API and controlled editorial approval workflow.
- Customer accounts, payment processing, secure e-book delivery and full digital-library features remain future work.
- Audio book playback and multilingual catalogue operations.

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

## GitHub Pages

The deployment workflow is `.github/workflows/pages.yml`. In GitHub repository settings, Pages must use **GitHub Actions** as its deployment source. Confirm the latest Actions run and the published URL before treating a deployment as live.

## Project structure

- `index.html` — storefront structure and dialogs.
- `styles.css` — unified responsive design system.
- `app.js` — catalogue, search, cart and interaction logic.
- `data/books.json` — demonstration book catalogue.
- `data/categories.json` — the 30 proposal categories.
- `.github/workflows/pages.yml` — GitHub Pages deployment workflow.

## Development roadmap

See [Product Roadmap](docs/PRODUCT_ROADMAP.md) for the staged delivery plan and production acceptance requirements.
