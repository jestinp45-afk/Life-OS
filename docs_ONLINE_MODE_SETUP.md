# Account, online AI and encrypted cloud backup setup

Life-OS remains local-first. The local vault passphrase is separate from the account password. The account password is handled by Supabase Auth; the local vault passphrase is never sent to Supabase or the AI worker.

## Frontend configuration

1. Copy `.env.example` to `.env.local` for local builds.
2. Set `VITE_SUPABASE_URL` to the Supabase project URL.
3. Set `VITE_SUPABASE_ANON_KEY` to the project's public anon/publishable key. Never use a service-role key in the app.
4. Set `VITE_AI_WORKER_URL` to the deployed Cloudflare Worker base URL, without a trailing slash.
5. For GitHub Actions Android builds, add repository secrets named `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or repository variables with those exact names). The workflow injects them before `npm run build` and stops with a clear error if either is missing.
6. Rebuild the web or Android app after changing environment values. Existing APKs do not receive newly added values.

The account screen provides email/password sign-in and registration. Google OAuth is not implemented. Supabase email confirmation and password policies remain controlled by the Supabase project settings.

## AI worker configuration

The Cloudflare Worker uses the Supabase project configured in `Cloudflare-worker/wrangler.toml`. Before enabling online AI, configure the `AI_PROVIDER_KEY` secret in Cloudflare and verify the worker's `ALLOWED_EMAILS` and `ALLOWED_ORIGIN` values. Add the app's actual deployed web origin to `ALLOWED_ORIGIN`; the Android WebView origin is already represented by the existing `https://localhost` setting. Do not expose provider keys in frontend environment variables.

The worker deliberately checks the signed Supabase session, the email allowlist and request rate limits. The frontend does not bypass those controls. A successful account sign-in alone does not guarantee online AI availability: the email must be allowed and the worker/provider must be configured.

## Encrypted cloud backup

Run `supabase/schema.sql` in the Supabase SQL editor after reviewing the table and owner-only RLS policy. The SQL migration creates a unique per-user record-type index used by the backup upsert.

Cloud backup is explicit and manual. Life-OS encrypts a snapshot with the local vault key before uploading it. The cloud row contains encrypted ciphertext and metadata, not plaintext tasks, health records, memories, journal entries or prayer notes. Restoring replaces local records only after the snapshot decrypts successfully. If the backup was created on another device with a different vault salt, restore asks for the passphrase used to create that backup.

Cloud backup is not continuous multi-device synchronisation. This design avoids silent last-write-wins data loss. Upload only after deciding the current device has the version you want to preserve; restore only after confirming that local data may be replaced. Export a local backup before major changes.

## Operational boundaries

- Offline/local functions continue to work without account credentials or network access.
- Signing out turns online AI mode off; local encrypted data stays on the device.
- Online AI sends only categories the user has explicitly enabled. Private memories and non-shareable legacy memories are excluded; private prayer, journal and relationship reflections are not included in the remote context builder.
- Health Connect, wearable providers, medical-record imports and automatic background sync are not connected by this change. They require separate Android permissions, provider approval and integration testing; the interface does not claim these integrations are active.
- Cloud backup requires the SQL migration, a configured Supabase project and a signed-in user.
