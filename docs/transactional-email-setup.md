# ILMU 365 transactional email setup

## What the application sends

- Buyer receipt / My Library availability confirmation after an order is confirmed as paid.
- Author sale notice for each active author profile assigned to a purchased book.
- Platform sale report for every active `super_admin` and `publisher` account.
- Free-only orders receive a buyer library confirmation. They do not generate a seller-sale notice.
- Author notices use the active `author_profiles` record linked to each book. Platform sale reports are sent to active admin accounts with role `super_admin` or `publisher`; editor and finance roles are not included.

## Delivery provider

Transactional messages use the Zoho Mail REST API. This is separate from the existing Resend-based customer email verification/password-reset code. The ILMU365 transactional sender is `ilmu365@hellogomogie.com` (configured as the Worker `ZOHO_FROM_ADDRESS` variable). Ensure this address is an active mailbox or verified sending alias in the same Zoho Mail account.

Zoho Mail API requires an OAuth client, a refresh token with `ZohoMail.messages.CREATE` scope, and the Mail Account ID. The sender address must belong to the authenticated Zoho account. Zoho's API endpoint is data-center-specific; set the matching `ZOHO_MAIL_API_BASE` and `ZOHO_ACCOUNTS_BASE_URL` values. The default code endpoints are the `.com` data center.

## Cloudflare Worker secrets

Add these GitHub repository Actions secrets. The production deploy workflow copies them to the Worker as secrets when present:

- `ILMU365_ZOHO_CLIENT_ID`
- `ILMU365_ZOHO_CLIENT_SECRET`
- `ILMU365_ZOHO_REFRESH_TOKEN`
- `ILMU365_ZOHO_ACCOUNT_ID`

Optional Worker variables:
- `ZOHO_FROM_ADDRESS` (production is set to `ilmu365@hellogomogie.com`)
- `ZOHO_MAIL_API_BASE` (defaults to `https://mail.zoho.com`)
- `ZOHO_ACCOUNTS_BASE_URL` (defaults to `https://accounts.zoho.com`)

Do not commit credentials or place them in `wrangler.jsonc`. The outbox continues to queue notifications while credentials are absent. Delivery retries every five minutes after configuration, with exponential backoff and a bounded number of attempts.

## Operational notes

- The outbox is idempotent per order, notification type, and recipient.
- Payment settlement and entitlement creation do not fail because an email provider is temporarily unavailable.
- Email delivery status and provider message ID are persisted in `commerce_email_outbox`.
- A `sent` status means Zoho accepted the message, not that the recipient's inbox placement or reading has been confirmed.
- Production email sending remains inactive until the OAuth credentials and account ID are configured in GitHub Actions secrets and a deployment succeeds.
