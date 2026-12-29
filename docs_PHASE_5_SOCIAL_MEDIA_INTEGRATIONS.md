# LIFE-OS Phase 5 — Social media integrations

## What is included

- A Social media workspace at **My Life → Tools → Social media**.
- Meta and YouTube official OAuth connection flows. OAuth state is single-use and expires after ten minutes.
- A Cloudflare Worker social API. Supabase access tokens are verified by the Worker; the browser never receives provider access or refresh tokens.
- Provider tokens are AES-GCM encrypted before storage in Cloudflare D1.
- Connection list and disconnect operation, scoped to the authenticated Life-OS user.
- Local content drafts and planned publish times, stored in the existing encrypted Life-OS vault.
- Explicit confirmation before Facebook Page text posts, Instagram photo posts, and WhatsApp Business text messages.
- Server-side checks for Page access, linked Instagram professional accounts, HTTPS image URLs, and required WhatsApp identifiers.

## Important limits

- This phase does not create or guarantee approval of Meta/Google developer apps. Provider App Review, business verification, redirect allowlists, scopes, and production access are controlled by those platforms.
- Meta account connection uses the Meta OAuth flow. A connected Meta account is not automatically a WhatsApp Business account; WhatsApp Cloud API setup, a verified business phone number, approved templates where required, and recipient consent are still necessary.
- WhatsApp is limited to the official WhatsApp Business Platform. Personal WhatsApp scraping or unofficial automation is intentionally unsupported.
- Facebook publishing supports text posts to a Page the authorised account can access. Instagram publishing requires the Page ID linked to the intended professional account.
- Instagram publishing supports a single photo post using a publicly accessible HTTPS image URL and a linked professional account. Stories, Reels, carousels, comments and inbox management are not implemented.
- YouTube OAuth connection, automatic token refresh, and basic channel analytics are implemented. Direct video upload is not enabled yet; use YouTube Studio for upload in this phase.
- The content planner stores a planned time locally and lists scheduled drafts in a simple calendar view. It does not auto-publish at that time. No background publishing or unattended external action is enabled.
- The analytics panel requests basic account-level insights from Meta or YouTube for the recent reporting window. Exact metrics depend on API access and platform availability. The workspace does not scrape feeds or collect personal social data. It does not support bulk or unsolicited messaging.

## Cloudflare setup required

1. In the Cloudflare dashboard, create a D1 database named `life-os-social`.
2. Add a D1 binding to the Worker named `SOCIAL_DB`, using the new database ID. Uncomment and fill the `[[d1_databases]]` block in `Cloudflare-worker/wrangler.toml`.
3. Apply `Cloudflare-worker/social-schema.sql` to the remote D1 database. Example from the Worker directory: `wrangler d1 execute life-os-social --remote --file=./social-schema.sql`.
4. Add these Worker secrets (never put them in Vite variables or source files):
   - `META_APP_ID`
   - `META_APP_SECRET`
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `SOCIAL_TOKEN_ENCRYPTION_KEY` — generate a high-entropy random secret of at least 32 characters and keep a secure backup. Losing it makes stored provider tokens unreadable.
5. In the Meta developer app, configure the Facebook Login OAuth redirect URI exactly as `https://YOUR-WORKER-DOMAIN/api/social/oauth/callback`. Request only the permissions your app has been approved to use.
6. In Google Cloud Console, configure the same callback URL as an authorised redirect URI for the OAuth web client. Enable YouTube Data API v3 and request the YouTube scopes shown by the Worker.
7. Confirm `ALLOWED_ORIGIN` includes the actual Life-OS app origin (normally `https://localhost` for the Capacitor WebView and your hosted web origin if used).
8. Deploy the Worker and rebuild the app with `VITE_AI_WORKER_URL` pointing to that Worker. The same gateway URL is used by the AI and social endpoints.

## Security and operational notes

- The D1 tables are keyed by the verified Supabase user ID. OAuth callback state binds the provider response to that user and is deleted after use.
- Tokens are encrypted with AES-GCM at rest in D1. The encryption key must remain a Worker secret.
- Disconnect deletes the stored encrypted token from D1. For high-assurance revocation, also revoke the app from the provider's account-security settings.
- Add Cloudflare rate limits and monitoring before public deployment. Restrict Worker `ALLOWED_EMAILS` to the intended Life-OS account(s).
- Keep the Worker and provider apps private until the platform review and security configuration are complete.

## Verification

The source changes should be syntax-checked and the ZIP integrity checked before use. A successful local source check does not prove that provider credentials, D1, App Review, OAuth redirect configuration, or live publishing will work. Those require the Cloudflare/provider setup and a real authorised test account.
