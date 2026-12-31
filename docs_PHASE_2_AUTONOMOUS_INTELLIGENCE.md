# Life-OS Phase 2 — Autonomous Life Intelligence

## Product model

Life-OS remains one consistent personal assistant with one conversational personality. The Central Brain speaks to the user, chooses the relevant Assistant Manager(s), receives their reports, independently checks externally sourced evidence, and communicates a concise result. The user does not select, supervise, or manually operate specialist agents.

The existing specialist agents and manager groups are retained. The Phase 2 background service adds scheduled work for the Information Manager and Progress & Finance Manager. Daily Life continues to use private local records and Android reminders. Communication remains limited to the provider capabilities and inbound webhook connections actually configured.

## Phase 2 files

- `src/AutonomyCenter.tsx`: Central Brain's Life Intelligence Network controls, report inbox and watchlist review.
- `src/autonomyService.ts`: authenticated requests to the Worker.
- `src/managers/index.ts`: manager status reflects opt-in scheduled research rather than always claiming every external service is unavailable.
- `src/App.tsx`: fetches the user's opt-in external alert inbox on launch, provides read-only findings to the Central Brain, provisions Android background sync, and removes it on sign-out.
- `Cloudflare-worker/index.js`: six-hour scheduled source crawl, manager review, separate Central Brain re-fetch, market watchlist review, authenticated APIs and scoped device tokens.
- `Cloudflare-worker/autonomy-schema.sql`: D1 schema for opt-in research settings and externally sourced alerts only.
- `Cloudflare-worker/wrangler.toml`: Cron schedule and optional D1 binding template.
- `native/android/.../AutonomySyncCrypto.java`: AES-GCM encryption using Android Keystore.
- `native/android/.../AutonomySyncWorker.java`: network-constrained read-only alert inbox sync and Android notification delivery.
- `native/android/.../NativeRuntimePlugin.java`: schedules or cancels the background inbox worker.
- `native/scripts/apply-android-native.sh`: copies and verifies the new native files during Android integration.
- `src/types.ts`, `src/data.ts`, `src/nativeRuntime.ts`, `src/agents/online.ts`, and `src/styles.css`: data, app integration, safe context passing and UI styling.

## What it does

### Information Manager — scheduled opportunity discovery

When the user explicitly enables independent monitoring, the Worker checks a finite allowlist of public source pages:

- United Nations Youth Office — https://www.un.org/youthaffairs/en
- Eurodesk Opportunity Finder — https://programmes.eurodesk.eu/en
- United Nations Volunteers — https://www.unv.org/become-volunteer
- European Youth Portal — https://youth.europa.eu/home_en
- WHO events — https://www.who.int/news-room/events
- International Council of Nurses events — https://www.icn.ch/events

The scanner extracts candidate links from readable HTML. It does not claim to be a general-purpose search engine, and pages rendered only by client-side JavaScript may not yield candidates. Only HTTPS links on the explicit allowlist (including redirect destinations) are fetched.

The Information Manager's first review checks the destination title, source metadata dates, event date, relevance, application state, eligibility signals and fee/funding signals. The Central Brain separately fetches the original source again and checks title/content similarity, publication/update metadata, event-date agreement, application state, eligibility and fees/funding. It can downgrade the result or mark it conflicting. A source page being reachable is not treated as proof that every claim is true.

Because many listing pages omit important fields, most results may appropriately remain partially verified. Life-OS must not claim a registration is open, the user is eligible, or an event is upcoming unless the corresponding source text supports that specific statement.

### Progress & Finance Manager — market watchlist

The user can enter stock symbols in the Life Intelligence Network. Indian NSE symbols normally use the `.NS` suffix, for example `TCS.NS`. The current implementation retrieves historical daily prices from the Yahoo Finance public chart endpoint, estimates one-month and three-month movement, and annualised historical daily volatility. The daily background result is consolidated into one watchlist briefing, not one notification per ticker.

The public chart feed is a single provider and may be delayed, incomplete or unavailable. The Central Brain performs a second retrieval for consistency, but this is not independent-source corroboration. Market alerts therefore remain partially verified unless a real second provider is configured in a future update. This is educational market information only, not a forecast, personalised buy/sell instruction or trade execution.

### Daily Life Manager

Private events, commitments, medication schedules, family reminders, travel preparation, college assignments and personal routines remain in the user's local encrypted application data. They are not uploaded to the autonomous research database. Existing Android/local reminder functionality remains responsible for user-entered schedules.

### Communication Manager

The interface truthfully shows this manager as limited. This Phase 2 patch does not add inbound Gmail, WhatsApp, Instagram or Facebook inbox webhooks. Existing provider OAuth/action support should not be interpreted as permission or technical ability to read every incoming conversation. Inbound communication requires provider-specific webhook registration, permissions and server configuration in a separate integration step.

## Cloudflare setup — required before scheduled monitoring can run

The ZIP contains the Worker and D1 schema, but it cannot create resources in the user's Cloudflare account. Complete these steps in the `Cloudflare-worker` directory:

1. Create the D1 database:

   ```bash
   npx wrangler d1 create life-os-autonomy
   ```

2. In `wrangler.toml`, uncomment the `[[d1_databases]]` block named `AUTONOMY_DB`, then replace `REPLACE_WITH_AUTONOMY_D1_DATABASE_ID` with the ID returned by the command.

3. Apply the schema:

   ```bash
   npx wrangler d1 execute life-os-autonomy --remote --file=autonomy-schema.sql
   ```

4. Create a strong random secret (at least 32 characters) and save it as a Worker secret:

   ```bash
   npx wrangler secret put AUTONOMY_TOKEN_SECRET
   ```

   Paste the generated random value when Wrangler prompts. Do not put this secret in the app, GitHub repository, or `wrangler.toml`.

5. Deploy the Worker:

   ```bash
   npx wrangler deploy
   ```

6. Configure the existing app build variable `VITE_AI_WORKER_URL` to the deployed Worker URL, then build and install a fresh Android APK.

7. Sign in to Life-OS. Open **Intelligence → Central Brain → Life Intelligence Network**, enter the research topics and stock symbols you actually want monitored, and enable **Independent monitoring**. The app provisions an Android-scoped, read-only alert token after the setting is saved.

The Cron expression `0 */6 * * *` runs at 00:00, 06:00, 12:00 and 18:00 UTC. Cloudflare scheduled executions and Android WorkManager execution are best-effort within platform limits; do not treat them as exact-time alarms.

## Android build and native integration

From the project root:

```bash
npm install
npm run test
npm run build
npx cap sync android
bash native/scripts/apply-android-native.sh
cd android && ./gradlew assembleDebug
```

The native patch uses WorkManager with network and battery constraints. Its six-hour periodic work is not guaranteed to run at the exact six-hour boundary and can be deferred by Android Doze, app standby, battery optimisation, or vendor-specific task management. It fetches only the user's alert inbox using an `alerts:read` token; the token is encrypted at rest with Android Keystore AES-GCM. No local tasks, medicine schedules, private reflections, journals, family messages, refresh tokens or encrypted vault are uploaded by the sync worker.

The app renews the short-scope device token when it opens and the user is signed in. The token expires after 90 days. The server checks that the user still has monitoring enabled before returning alerts.

## What is deliberately not claimed as complete

- Always-on wake phrase such as “Hey Life-OS” while the app is closed. This needs a real Android system-assistant/VoiceInteractionService and wake-word implementation with user-selected assistant role and device testing. The background sync worker does not access the microphone.
- Continuous background voice conversation. Phase 1 foreground voice remains user-authorised; Android restricts background microphone service starts.
- Inbound message inbox monitoring for Gmail, WhatsApp, Instagram or Facebook. Those provider webhooks and permissions are not configured here.
- Whole-market stock discovery. Market monitoring reviews only the user's saved watchlist symbols.
- A general internet search engine. Opportunity discovery currently scans a defined list of official/public sources and can miss JS-rendered or unlisted items.
- Guaranteed background execution at a specific time. Cloudflare Cron and Android WorkManager are scheduled/best-effort systems.

## Privacy and consent

Background opportunity/market monitoring is off by default. When enabled, the Worker receives only the user's chosen topics, regions and stock symbols. D1 stores these settings and public-source alert records. It does not store medication schedules, family details, private reflections, journals, personal task lists or the encrypted local vault. The Android background token can only read that user's alert inbox and is encrypted using Android Keystore. Turning monitoring off cancels the Android inbox worker. External messages, publishing, applications, payments and trades are not autonomously performed.

## Verification checklist

- [ ] Create and bind the D1 database and apply `autonomy-schema.sql`.
- [ ] Configure `AUTONOMY_TOKEN_SECRET`, deploy the Worker and confirm its Cron Trigger is visible.
- [ ] Sign in and enable background monitoring in the app.
- [ ] Run a manual scan and inspect original links and verification reasons.
- [ ] Confirm no result labelled fully verified is missing a future event date, application status, eligibility, fee/funding evidence, manager review and independent Central Brain re-check.
- [ ] Add a small watchlist and verify the summary is labelled as single-provider/partially verified.
- [ ] Build/install the APK and grant notification permission.
- [ ] Confirm Android Keystore configuration, WorkManager scheduling, alert fetch and notification delivery on a physical device.
- [ ] Turn monitoring off and confirm the Worker stops returning alerts and Android WorkManager is cancelled.
- [ ] Confirm the app remains usable offline and that no private local records are uploaded to D1.
