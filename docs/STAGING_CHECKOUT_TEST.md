# ILMU365 staging checkout

Open the staging-only checkout harness at:

`https://ilmu365-api-staging.terajuciptabina.workers.dev/__staging`

The harness is served only when `ILMU365_ENVIRONMENT=staging`. It uses the
staging D1 database and private R2 bucket, and registers real customer accounts
in that isolated database.

## Test flow

1. Register a staging customer with an email address you control and a password
   of at least nine characters. Customer email verification is disabled only
   in this isolated staging Worker.
2. Select the synthetic `ILMU365 Staging Test Book` (RM1.00 fixture price).
3. Create a checkout order. The staging Worker creates a local `TEST-...` bill
   and does not contact ToyyibPay.
4. Select simulated success or failure.
5. Refresh My Library. A successful simulation grants the staging customer
   entitlement; a failed simulation does not.
6. Use **Uji akses PDF** to verify that the private PDF is fetched from the
   staging-only R2 bucket after entitlement is granted.

## Safety boundary

The mock branch requires both `ILMU365_ENVIRONMENT=staging` and
`STAGING_PAYMENT_MODE=mock`. The test settlement endpoint returns 404 unless
both values match. The production Worker does not expose the staging page or
test settlement route. No ToyyibPay credentials are needed for staging tests.
The production payment path remains provider-backed.

The sample book and one-page PDF are synthetic staging fixtures. They are not
copied into the Production catalogue or Production R2.
