# ILMU365 payment test simulator

The test-only simulator in `tests/test-payment-simulator.js` models bill creation,
success/failure/cancellation, amount validation, settlement and customer-scoped
entitlements entirely in memory. It makes no network calls and does not use
Cloudflare D1/R2 or production data. Its payment URL is localhost-only.

Run with `npm test`. This validates commerce state rules; it does not claim
that the deployed checkout or ToyyibPay API has been exercised.

Keep the existing `TOYYIBPAY_SECRET_KEY`. Do not invent a sandbox key or delete
the existing secret. The production Worker never imports this simulator.
A deployed staging Worker with separate D1 and private R2 resources remains
a separate infrastructure task before staging checkout can be exercised.
