# ILMU 365

**Digital Publishing & E-book Marketplace** — *Ilmu Baharu Setiap Hari.*

ILMU 365 is a mobile-first digital publishing storefront prototype based on the supplied business proposal. It is a standalone project and does not modify any other repository.

## Current implementation

- Editorial storefront with responsive mobile/desktop layouts
- Searchable book catalogue with Popular / New / Free filters and sorting
- 30 proposal categories (first 10 shown by default; expand to view all)
- Book detail dialog and sample catalogue data
- Shopping cart persisted in browser local storage
- Newsletter UI placeholder
- GitHub Pages deployment workflow

## Important prototype boundaries

This first milestone is a **frontend prototype**. The catalogue entries are demonstration content, not published books. Authentication, secure e-book delivery, real order records, payment processing, subscription billing, affiliate commissions, author onboarding, reviews and admin publishing workflows require a backend and are not represented as working production features. Checkout and newsletter actions explicitly identify their demo status.

## Run locally

Because the app loads JSON with `fetch`, serve the directory over HTTP rather than opening `index.html` directly:

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Deploy to GitHub Pages

1. Push this project to the repository's `main` branch.
2. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build/deployment source.
3. The included workflow deploys the static site on every push to `main`.

The resulting default URL will be `https://<github-owner>.github.io/Ilmu365/` (case and repository settings may affect the final URL).

## Suggested production architecture

Keep this static storefront as the presentation layer. Add a separately secured API/backend for accounts, catalogue administration, orders, payment webhooks, entitlements and signed/private e-book downloads. Do not store payment secrets or private book files in this public repository. Payment provider and backend choice remain to be confirmed before implementation.

## Proposal alignment

The initial 30 subject categories and positioning follow the supplied ILMU 365 business proposal. The proposal's target of up to three titles per day is a publishing target, not a promise that AI-generated drafts can be published without human editorial review. Sensitive subject areas require qualified human review and source verification.
