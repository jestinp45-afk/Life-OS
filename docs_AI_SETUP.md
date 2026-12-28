# Online AI status

Online AI is intentionally disabled in the current LIFE OS build. The frontend does not include Google OAuth, Supabase email/password sign-in, or another account-authentication flow. The local Central Brain and all specialist-agent rules remain available without an account.

The Cloudflare Worker source is retained as a separately protected backend component, but this frontend does not obtain a signed account token and therefore does not call the authenticated chat or knowledge endpoints. Do not remove the Worker-side access controls merely to make an unauthenticated public AI endpoint; that would expose a costly and potentially sensitive service.

The local vault passphrase is different from account authentication: it encrypts the data stored on this device. Keep it safe because it cannot be recovered by a server.

For the current public integration, the app can request device location permission and retrieve weather from Open-Meteo. No Google account is requested or connected.
