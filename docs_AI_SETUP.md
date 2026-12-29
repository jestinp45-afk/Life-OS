# Online AI and account setup

Online AI is supported by the frontend when the email/password account service and authenticated Cloudflare Worker are configured. Google authentication is not implemented. Local Central Brain rules and all specialist-agent reviews remain available without an account.

See `docs_ONLINE_MODE_SETUP.md` for required frontend environment variables, Cloudflare Worker secrets/origins, Supabase access controls, encrypted cloud backup setup and the boundaries of external integrations.

The local vault passphrase is separate from the account password. It encrypts data stored on this device and the ciphertext used for cloud backups. The passphrase is never sent to Supabase Auth or the AI Worker. Keep it safe because it cannot be recovered by a server.

Do not remove the Worker-side signed-session verification, email allowlist or request limits. The account token is the access boundary for the protected AI service.
