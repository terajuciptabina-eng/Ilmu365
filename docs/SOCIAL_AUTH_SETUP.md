# ILMU365 Google and Facebook sign-in setup

This integration is standalone for `https://ilmu365.hellogomogie.com`. It creates or reuses an ILMU365 customer account and issues the existing ILMU365 seven-day HttpOnly customer session. It does not connect to GomoGie accounts, change Admin authentication, alter payment records, or grant author/admin roles.

## Exact OAuth callback URLs

Register these exact HTTPS URLs with each provider:

- Google: `https://ilmu365.hellogomogie.com/api/customer/auth/google/callback`
- Facebook: `https://ilmu365.hellogomogie.com/api/customer/auth/facebook/callback`

Do not use the root `hellogomogie.com`, Folio, TerajuWorks, localhost, or a GitHub Pages URL for production callbacks.

## Google Cloud Console

1. Create or select the Google Cloud project for ILMU365.
2. Configure the OAuth consent screen with the ILMU365 product name and support contact.
3. Add `hellogomogie.com` as an authorized domain and complete any verification Google requires.
4. Create an OAuth client ID of type **Web application**.
5. Add `https://ilmu365.hellogomogie.com` to Authorized JavaScript origins.
6. Add the exact Google callback URL above to Authorized redirect URIs.
7. Keep the client secret private.

Requested scopes are `openid email profile`. Google email must be returned as verified.

## Meta for Developers

1. Create/select the ILMU365 Meta app and add the Facebook Login product.
2. Set the app's website/domain to `https://ilmu365.hellogomogie.com`.
3. In Facebook Login settings, enable **Client OAuth Login** and **Web OAuth Login**.
4. Add the exact Facebook callback URL above to **Valid OAuth Redirect URIs**.
5. Request only `email` and `public_profile`; complete Meta's app review/business verification requirements before public launch if Meta requires them.
6. Keep the App Secret private. The Facebook account must provide an email address for this flow.

## GitHub Actions secrets

Add these four repository secrets in GitHub → Settings → Secrets and variables → Actions:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `FACEBOOK_APP_ID`
- `FACEBOOK_APP_SECRET`

The existing Cloudflare deployment workflow copies configured values into the production Worker as `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FACEBOOK_APP_ID`, and `FACEBOOK_APP_SECRET`. Do not put credentials in `wrangler.jsonc`, source code, or D1.

After adding secrets, the social sign-in implementation is merged into `main`. The production deployment workflow applies migration `0021_customer_social_identities.sql`, configures the four provider secrets on the Worker, and deploys the API. The account dialog calls `/api/customer/auth/providers` and displays only providers whose credentials are configured.

## Account and security behavior

- New social customers receive a normal ILMU365 customer row and a provider identity row.
- A provider identity is unique per provider and provider user ID; one ILMU365 customer can link at most one identity for each provider.
- If the provider returns an email already registered in ILMU365, the identity is linked to that existing customer instead of creating a duplicate account.
- Social login uses the same signed seven-day `__Host-ilmu365_customer_session` cookie as email/password login.
- Google uses OAuth state, PKCE and the Google OpenID Connect user-info endpoint; Facebook uses OAuth state and requests only email/public profile.
- The OAuth state cookie is HttpOnly, Secure, host-only and short-lived. Provider secrets stay server-side.
- Existing email/password login, password reset, My Library, customer entitlements and Admin sessions remain separate and unchanged.

## Acceptance checks

Do not call this production-ready until all checks pass:

1. Google new-account registration, logout, then Google sign-in.
2. Facebook new-account registration, logout, then Facebook sign-in.
3. Existing email/password customer signs in with the same email through each provider and retains the same customer ID and My Library purchases.
4. New and existing users can access My Library and paid PDFs only through their normal ILMU365 customer session and entitlement.
5. Denied/cancelled consent, missing provider email, invalid state and expired state return a safe error without creating an account.
6. Email/password login and checkout still work.
7. Verify on iPhone Safari and desktop browsers.

Provider credentials and provider-console callback configuration are external prerequisites; CI cannot perform real provider sign-in without them.
