# Life-OS Phase 1 — Foundation implementation

This patch implements the Phase 1 foundation in four implementation stages. It preserves the existing Central Brain, ten manager portfolios, seventeen specialist agents, Supabase authentication, encrypted local vault, and Capacitor Android runtime.

## Stage 1A — Central Brain, managers and agent access

- Kept the Central Brain as the single coordinator.
- Kept all ten managers and their existing fixed agent ownership.
- Added a complete approved-source access list to every agent. The agent-specific source mapping remains a relevance preference, not an access boundary.
- Changed manager research capability metadata to `continuous`.
- Updated planning so a fresh-data request is delegated as external-evidence work without a contradictory `local-only` manager-mode check.
- Changed manager reporting to distinguish a continuous-research preference from an actually executed/healthy provider scan.

## Stage 1B — Universal research gateway

- Enabled the authenticated `/api/knowledge/search` endpoint for all seventeen registered agents.
- Added universal OpenAlex and Crossref scholarly metadata discovery for all agents.
- Kept PubMed retrieval for the medical/health-related specialist set.
- Kept KJV reference lookup for explicit Bible references and RBI/SEBI information for finance/market requests.
- Added provider status and explicit metadata-only limitations. A search result is not automatically direct evidence or verified information.
- Kept the allowlist for independent source rechecks and shared-knowledge publishing.

This is a working baseline gateway, not a claim that every website in the source directory has a dedicated adapter. Additional official APIs and full-text connectors are Phase 2 work.

## Stage 1C — Hybrid cloud knowledge foundation

- Added an account-scoped `/api/knowledge/shared` Worker endpoint supporting `publish`, `search`, and `list`.
- Added `Cloudflare-worker/knowledge-schema.sql` with `shared_knowledge`, `research_subscriptions`, and `research_scan_runs` tables.
- Shared research stores allowlisted public source metadata and bounded excerpts only. It does not accept the raw user prompt, local personal records, private journal entries, credentials, or the encrypted personal vault.
- Shared cloud results are scoped to the authenticated account (`claims.sub`).
- Added a frontend service to publish and retrieve shared research. Archived records are explicitly presented to the model as historical context until freshly retrieved and rechecked.
- Added a separate `continuousResearchEnabled` preference. It does not turn on the existing Global Opportunities/autonomy service.

### Cloud setup required

The D1 binding is deliberately commented in `Cloudflare-worker/wrangler.toml` until a real database ID is created. From `Cloudflare-worker/`:

1. Create the database: `npx wrangler d1 create life-os-knowledge`.
2. Copy the returned database ID into a `KNOWLEDGE_DB` binding in `wrangler.toml` and uncomment that block.
3. Apply the schema: `npx wrangler d1 execute life-os-knowledge --remote --file=knowledge-schema.sql`.
4. Deploy the Worker: `npx wrangler deploy`.

Until the binding and schema are deployed, the shared-knowledge endpoint intentionally returns HTTP 503. Live chat and on-demand retrieval continue; cloud archive save/search is unavailable until configured.

The subscription and scan-run tables are the durable Phase 1 foundation. The continuous scheduler that consumes subscriptions, performs recurring searches, and writes scan-run records is Phase 2 work. Phase 1 enables the continuous-research preference and its storage contract, but does not claim recurring scans are already executing. The UI and manager status do not claim that recurring scans are running just because the preference is enabled.

## Stage 1D — Android permissions and Digital Wellbeing

- Added the Android `UsageStatsManager` reader for aggregate foreground duration and last-used timestamps, with a 1–30 day range.
- Added a Usage Access settings handoff and permission-status detection.
- Added Health Connect provider detection and a settings handoff so the user can open Health Connect and manage Life-OS access.
- Added manifest declarations/package visibility for Usage Access and selected Health Connect record categories to the native Android patch script.
- Expanded the existing Permission Center with Usage Access and Health Connect status, explanation, settings actions, and a seven-day Digital Wellbeing summary.
- Added an explicit `digitalWellbeingShare` opt-in. Usage data stays on-device unless the user enables that setting; the online AI request only receives a bounded summary. It is not copied into shared cloud research.
- Added first-startup permission explanations/requests for microphone, Usage Access and Health Connect on Android, plus notifications when enabled in the user settings. Special Android settings screens are handled one at a time, waiting for the app to resume before the next setup prompt. Microphone permission can be granted during onboarding without silently enabling automatic listening; voice auto-start remains a separate user preference.

Health Connect Phase 1 is a provider/settings foundation only. AndroidX's `PermissionController` permission-result contract and `HealthConnectClient` are the supported route for requesting and inspecting individual category grants; those SDK components and the actual record reader are Phase 2 work. The Health Connect SDK reader and category-specific grant inspection are Phase 2 work. Actual on-device permission prompts and UsageStats data must be verified on a physical Android device.

## Privacy and defaults

- Personal data sharing groups remain disabled by default.
- Digital Wellbeing sharing with the online AI remains disabled by default.
- Continuous research has its own enabled preference for new profiles.
- The existing opportunity/autonomy service remains disabled by default; continuous research does not implicitly activate it.
- Android permissions remain subject to the user's Android consent and can be revoked in system settings.
- Browser/web builds report native-only permissions as unavailable.

## Validation performed in this environment

Passed:

- `node --check Cloudflare-worker/index.js`
- `bash -n native/scripts/apply-android-native.sh`
- The D1 SQL schema parsed and executed in an in-memory SQLite database; all three tables and indexes were created.
- Manual structural checks confirmed the Android plugin methods, permission rows, Worker routes, and frontend wiring are present.

Not completed:

- `npm install --no-audit --no-fund --ignore-scripts` timed out in this environment.
- `npm test` could not start because `vitest` is not installed (`vitest: not found`).
- `tsc -b` cannot complete because React, Capacitor, Vite and other package dependencies/types are absent. The initial compiler pass also exposed a manager-mode comparison incompatible with the new continuous-only type; that comparison has been corrected. A clean dependency-installed TypeScript build is still required.
- No generated `android/` project or Android SDK build environment was available, so Java compilation and physical-device permission flows remain unverified.

Do not mark Phase 1 fully production-verified until dependencies are installed and the app build, test suite, Worker deployment, D1 setup, native Android build and device permission tests pass.
