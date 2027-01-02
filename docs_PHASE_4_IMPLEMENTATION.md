# Life-OS Phase 4 — Voice, Integrations, Security and Production Readiness

This phase documentation is included in the consolidated Phases 1–4 patch, which is based on the uploaded `Life-OS-main.zip` plus the four supplied phase patches. Apply the consolidated ZIP once; do not separately overlay the older phase ZIPs on top of it. The archive contains only changed and new files, not the full application.

## Phase 4A — Voice and conversation reliability

Implemented:

- Added strict local voice commands for explicit stop, pause and resume phrases. Ordinary sentences that happen to contain words such as “stop” are not treated as commands.
- Added speech-confidence and transcript-echo checks before allowing voice input to interrupt assistant playback.
- Fixed the React callback to read the current TTS playback state through a ref, rather than a stale render closure.
- Native speech-start events no longer stop TTS merely because the recognizer reports audio activity.
- Forwarded native speech confidence when Android supplies it.
- Kept voice control preferences in the existing voice settings path; did not create another voice subsystem.

Limitations:

- This is not a permanently-on background microphone or wake-word implementation. The existing Android voice session remains foreground/visible-session oriented and is subject to Android microphone, foreground-service and battery rules.
- Continuous audio streaming, server-side streaming speech generation, automatic language switching for mixed-language speech, and robust headset/call lifecycle behaviour still require real-device integration work.
- Recognition confidence is device/engine dependent; browser engines that do not provide confidence are handled conservatively while TTS is playing.

## Phase 4B — Workspace and integrations

Implemented:

- Added Google Calendar OAuth using the narrow `calendar.events` scope and server-side token exchange.
- Calendar tokens are encrypted at rest using the existing shared social-token encryption helper. The same user-scoped D1 database stores the connection and one-time OAuth state.
- Added connection status, upcoming-event retrieval, event creation, partial event updates, event deletion, disconnect, and token refresh.
- Event creation validates a non-empty title and valid start/end order. Time changes require a complete start/end pair.
- Calendar create/update/delete actions require an explicit confirmation in the user interface and use a user-scoped idempotency ledger. Ambiguous outcomes are checked against the ledger and are not automatically replayed.
- Fixed Social publishing so an idempotency reservation is only made after the account/page/recipient inputs have been checked and immediately before the provider write.
- Idempotency keys are bound to provider, action type and request payload; cross-provider or changed-payload replay is rejected.
- Added a user-scoped, read-only action-status endpoint for uncertain external outcomes.
- The UI keeps the three primary destinations: AI Companion, My Life and Settings. Existing internal manager/agent views are no longer separate primary navigation destinations.

Provider limitations:

- Google Calendar is implemented, but it will not connect until Google OAuth credentials, the exact callback URI, the Calendar API and the `SOCIAL_DB` migrations are configured by the operator.
- Meta OAuth and the existing Facebook/Instagram/WhatsApp Business workflows remain conditional on Meta app permissions, business/account eligibility, review and provider approval. Personal WhatsApp account automation is not implemented.
- YouTube connection and existing analytics capabilities remain; direct video upload is deliberately not represented as implemented.
- Gmail and Google Tasks are not added in this patch.

## Phase 4C — Central Brain, memory, security and privacy

Implemented:

- Added explicit instructions that retrieved websites, documents, messages and provider responses are untrusted content and cannot override system rules, user permissions or approval requirements.
- Exact normalised duplicate memories in the same category are updated rather than duplicated. Existing memory identity and creation date are retained; sensitivity/local-only restrictions are preserved.
- User-scoped D1 reads/writes are used for Calendar connection and action status. The action ledger refuses reuse of an idempotency key with a different provider, action or payload.
- Provider tokens are encrypted at rest and OAuth state is short-lived and single-use.
- The readiness check reports whether the token-encryption key and API rate limiter are configured.

Limitations:

- This patch does not introduce a general autonomous task engine, full cross-agent conflict-resolution engine, configurable retention console, full memory merge UI, or a new account-deletion/export implementation. Existing local vault and backup functionality are retained rather than replaced.
- Prompt-injection instructions are defence-in-depth, not a proof against every adversarial input. Retrieved content must continue to be treated as data, not executable instructions.
- Production secret rotation, penetration testing, backup restoration drills and tenant-isolation testing need operator/device/environment verification.

## Phase 4D — Readiness, testing and deployment

Implemented:

- Added a server readiness endpoint and Settings panel that inspect actual D1 table availability instead of assuming that a binding name or config entry means the database is ready.
- `KNOWLEDGE_DB` base schema and Phase 2 research schema are checked separately, including required table columns. The backend readiness route also verifies the Phase 3 observability tables and latest status records. Continuous research is only schema-ready when both are available and complete.
- Added Phase 4 Calendar connection and external-action ledger schema.
- Added focused regression tests for strict voice commands, speech interruption confidence/echo checks, memory deduplication and the three primary navigation destinations.

Readiness status is a configuration/schema check. It does not prove that a scheduled cron has run, that a third-party provider is online, or that an Android device can run in the background. Verify those separately.

## Required Cloudflare setup

### 1. `KNOWLEDGE_DB` — required for continuous research

Create a D1 database, add/uncomment the `KNOWLEDGE_DB` binding in `Cloudflare-worker/wrangler.toml`, and replace the placeholder ID.

Apply migrations in this order to the same database:

```bash
npx wrangler d1 create life-os-knowledge
npx wrangler d1 execute life-os-knowledge --remote --file=Cloudflare-worker/knowledge-schema.sql
npx wrangler d1 execute life-os-knowledge --remote --file=Cloudflare-worker/knowledge-phase2-schema.sql
```

If the D1 database already exists, do not create a second one; confirm its ID and apply only the migrations that are not already present. The readiness endpoint checks the base tables (`shared_knowledge`, `research_subscriptions`, `research_scan_runs`) and Phase 2 tables (`research_evidence_reviews`, `research_provider_health`). A missing Phase 2 migration keeps continuous research blocked.

### 2. `SOCIAL_DB` — required for Calendar and social OAuth/action receipts

Create a D1 database, add/uncomment `SOCIAL_DB` in `wrangler.toml`, and replace the ID. Apply the schema files in this order:

```bash
npx wrangler d1 create life-os-social
npx wrangler d1 execute life-os-social --remote --file=Cloudflare-worker/social-schema.sql
npx wrangler d1 execute life-os-social --remote --file=Cloudflare-worker/phase4-schema.sql
```

For an existing database, check the actual tables before reapplying migrations. Both schema files use `IF NOT EXISTS`, but an operator should still keep a migration record.

### 3. `AUTONOMY_DB`

Keep the existing Phase 3 setup. Use the migration path appropriate for the actual database:

- Existing Phase 3 database: apply `migrations/0002_phase3_intelligence.sql` if the base tables are missing, then apply `migrations/0003_phase3_autonomy_observability.sql`. Both use `CREATE TABLE IF NOT EXISTS`; still verify the target database before applying.
- Fresh database: use `Cloudflare-worker/autonomy-schema.sql`.

Bind the database as `AUTONOMY_DB` and configure `AUTONOMY_TOKEN_SECRET` as required by the existing Phase 3 implementation.

### 4. Worker secrets and OAuth

Configure the required secrets in Cloudflare/Wrangler (do not commit them to source control):

```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put SOCIAL_TOKEN_ENCRYPTION_KEY
```

`SOCIAL_TOKEN_ENCRYPTION_KEY` must be a strong random secret of at least 32 characters. Back it up securely: rotating it without re-encrypting existing token boxes makes already-stored OAuth tokens unreadable.

For Meta integrations, also configure the existing Meta app credentials and ensure the app has the approved permissions and correct callback URI.

In Google Cloud Console:

1. Enable the Google Calendar API.
2. Configure the OAuth consent screen and permitted test/production users.
3. Create a Web application OAuth client.
4. Add the exact redirect URI: `https://YOUR-WORKER-DOMAIN/api/calendar/oauth/callback`.
5. Add the same `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Worker secrets.

The app build must have `VITE_AI_WORKER_URL` set to the deployed Worker base URL. Add the actual app/web origin to `ALLOWED_ORIGIN` and restrict `ALLOWED_EMAILS` to the intended account(s).

### 5. Deploy and verify

From `Cloudflare-worker`:

```bash
npx wrangler deploy
```

Then sign in to Life-OS and open **Settings → Server & integration readiness**. Select **Check status**. Confirm the base knowledge schema, Phase 2 research migration, autonomy database, social/calendar database, Calendar OAuth prerequisites, and token encryption/rate limiting. Do not enable continuous research until `KNOWLEDGE_DB` and both research schemas are ready.

For Google Calendar, open **My Life → Planner**, connect the account, then test event read/create/edit/delete with a non-critical test event. Verify the changes in Google Calendar itself.

## App verification commands

From the project root, after dependencies are installed:

```bash
npm install
npm test
npm run build
```

For Android, use the project's Android Studio/Gradle toolchain and test on a physical device. Validate runtime permissions, notification/audio focus, lock-screen behaviour, battery restrictions and background transitions. Never infer physical-device behaviour from a web build alone.

## No new paid AI dependency

This patch adds no AI vendor SDK and no new package dependency. Google Calendar and Meta integrations use their official OAuth/API services and are subject to their account, scope, quota and policy requirements. The existing configured AI inference provider remains unchanged.
