# Life-OS Phase 3 — Autonomous Intelligence, Personal Context & Android Background Work

## Scope and implementation status

This patch improves the existing autonomy implementation. It does not create a second agent network or upload private Life-OS records.

### 3A — Autonomous monitoring and research

- A manual Global Opportunities scan can run while background monitoring is paused. It uses the user's saved research interests when present; otherwise, it uses default public-opportunity interests without creating or enabling a recurring subscription.
- Scheduled monitoring remains explicitly opt-in. The Cloudflare Worker cron is configured for every two hours UTC and processes a bounded batch of opted-in accounts per invocation.
- Opportunity source discovery records attempted, responding and unavailable official pages independently. A zero-candidate response is not reported as proof that no opportunities exist.
- Redirects are restricted to HTTPS hosts in the official-source allowlist at every hop, with a bounded redirect count.
- Per-account discovery status, per-source health and scheduled-run status are persisted in D1. `/api/autonomy/status` returns these records to both the Companion opportunities panel and the autonomy workspace.
- Existing local saved-opportunity IDs and local deadline reminder records are preserved. The app only schedules a deadline reminder when the source has supplied a parseable future deadline.

### 3B — Personal device context

- Current weather summary and its observed timestamp are passed to online AI only when the user has enabled the existing Personal data-sharing setting.
- Android battery percentage/charging state can be read locally without a new runtime permission. It is sent to online AI only under the same Personal-sharing consent and is never persisted to the research database.
- Digital Wellbeing usage remains behind both the explicit `Share with AI` toggle and Android Usage Access permission. The local app-usage summary is not written to shared research knowledge.
- Exact GPS coordinates, device identifiers, notification content, private calendar events and health records are not uploaded by this patch.
- Direct Android calendar-provider and Health Connect data ingestion are not implemented here. The app's own tasks/reminders remain available locally; external calendar or Health Connect data must not be described as connected until a separate consented provider integration is built and tested.

### 3C — Proactive companion and opportunities UX

- Global Opportunities routes its configuration action to **My Life → Growth → Research**, instead of telling users to hunt through Managers & Agents.
- The scan button starts a manual source scan when the signed-in Worker service is configured, even if recurring monitoring is off.
- The empty state distinguishes never scanned, no candidates, partial source failures and complete source unavailability.
- Monitoring controls and Continuous Research are placed together in the My Life research workspace. Central Brain and specialist-manager internals are no longer primary bottom-navigation destinations.
- Existing local deadline reminder creation/removal and saved-opportunity records remain intact.

### 3D — Android background reliability

- Existing WorkManager periodic alert-sync and maintenance jobs are retained. Their state is shown in the autonomy workspace, including last attempt, last success, HTTP status, pending/manual work state and execution constraints.
- Device sync continues to use a short-scope, read-only alert token encrypted by Android Keystore. Local tasks, medication details, journals, family messages and private memories are not sent to the background worker.
- Android may defer periodic or one-time work because of Doze, battery/network constraints, OEM power management or revoked notification permission. WorkManager is not a real-time scheduler.
- Cloudflare cron is separate from Android polling. A successful Cloudflare scan does not prove that a device notification was delivered.

## Database setup

The migration adds three observability tables:

- `autonomy_discovery_status` — latest account-level scan outcome.
- `autonomy_source_health` — latest check and last-success timestamp per official source.
- `autonomy_scheduler_runs` — durable Cloudflare scheduled invocation history.

### Existing AUTONOMY_DB

From `Cloudflare-worker/`, after confirming this database already has the base autonomy tables (from `autonomy-schema.sql` or the earlier Phase 3 intelligence migration), apply:

```bash
npx wrangler d1 execute life-os-autonomy --remote --file=migrations/0003_phase3_autonomy_observability.sql
```

The migration uses `CREATE TABLE IF NOT EXISTS` and is safe to re-run for these tables.

### Fresh AUTONOMY_DB

```bash
npx wrangler d1 create life-os-autonomy
```

Add the returned database ID to the `AUTONOMY_DB` binding in `wrangler.toml`, then run:

```bash
npx wrangler d1 execute life-os-autonomy --remote --file=autonomy-schema.sql
```

Do not run the base schema against a database containing unrelated data without first verifying its target database name and binding.

## Worker configuration and deployment

1. Confirm the `AUTONOMY_DB` D1 binding in `wrangler.toml` points to the intended database.
2. Configure a random server-only secret of at least 32 characters:

```bash
npx wrangler secret put AUTONOMY_TOKEN_SECRET
```

3. Keep the scheduled trigger configured:

```toml
[triggers]
crons = ["0 */2 * * *"]
```

4. Deploy the Worker:

```bash
npx wrangler deploy
```

5. Confirm the Worker deployment has the expected D1 binding and secret. Do not put `AUTONOMY_TOKEN_SECRET` in app environment variables or source control.

## Android/app build and verification

From the project root:

```bash
npm install
npm test
npm run build
npx cap sync android
```

Open the Android project in Android Studio and build the APK/AAB using the existing project signing configuration. This patch does not change signing keys or application IDs.

## User acceptance path

1. Sign in and open **AI Companion → Global opportunities**.
2. Tap **Scan official sources**. This is an explicit one-off scan and does not turn on background monitoring.
3. Review the source response counts and result state. `unavailable` means sources could not be reached; `partial` means some sources failed; `no-results` means sources responded but no eligible links were extracted. None of these states proves that no opportunity exists globally.
4. Open **My Life → Growth → Research** to save interests and optionally enable recurring discovery.
5. If recurring Android delivery is desired, enable notifications and confirm the device background-work status shows that the worker is configured. Manual sync may still be deferred by Android constraints.
6. Save an opportunity to the local saved list. A reminder is offered only where a future deadline was confirmed from the source.

## Free-AI and provider-cost boundary

- No new AI SDK or paid AI inference dependency is introduced by this phase.
- This patch preserves the project's existing Cloudflare AI/model configuration. The no-new-dependency statement does not mean that an existing Cloudflare account has unlimited free quota.
- Opportunity discovery uses public HTTPS pages from an allowlisted set of official organisations. Network availability, robots/anti-bot controls, JavaScript rendering and page redesigns may affect extraction.
- Source links are discovery leads, not endorsements. A candidate is not automatically verified, open, funded or eligible.

## Rollback

- Keep a copy of the deployed Worker version and Android APK before rollout.
- To roll back application code, redeploy the previously successful Worker and install the previous signed APK.
- Do not drop the Phase 3 D1 tables during rollback. The previous Worker can ignore the additional tables; retaining them preserves audit history.
- If the scheduled service is misbehaving, disable background monitoring in My Life → Growth → Research. Manual scans and locally stored records remain separate.

## Known limitations

- The official-source list is bounded and is not a global index. Portals that render listings only through client-side JavaScript may return no extractable links.
- Cloudflare scheduled runs process a bounded number of opted-in accounts each time; two-hour cron cadence does not mean every account is scanned every two hours.
- Android WorkManager can be delayed by the operating system and device manufacturer. A manual opportunity scan does not require recurring monitoring to be enabled.
- Android system Calendar, notification-listener data and Health Connect data are not integrated by this phase. No UI status should label them as connected.
- Real production status remains unverified until the D1 migration is applied, Worker deployed, account opt-in saved, and a device sync is confirmed on a physical Android device.
