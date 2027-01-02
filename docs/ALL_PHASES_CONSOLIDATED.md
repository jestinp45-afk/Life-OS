# Life-OS consolidated Phases 1–4 patch

This consolidated patch merges the Phase 1 research-connectivity corrections, Phase 2 provider/test/deployment work, Phase 3 autonomy/Android work and Phase 4 voice/integration/security work onto the uploaded `Life-OS-main.zip` baseline. It does not include the full application; it contains only files that differ from the baseline or are new.

## Integration order and shared infrastructure

- One Cloudflare Worker (`Cloudflare-worker/index.js`) hosts the research, autonomy, Calendar and social routes. Do not deploy separate phase-specific Worker copies.
- The existing 17-agent registry, four internal managers, Central Brain, local encrypted vault and existing Android native runtime are retained. The patches extend these systems rather than creating duplicate agent networks.
- OpenAlex and Crossref remain shared research providers for all 17 agents. The Worker exports the same provider map used by the source registry and tests. Specialist adapters include PubMed/Europe PMC, ClinicalTrials.gov, openFDA, optional USDA FoodData Central, arXiv, KJV Bible passage lookup, RBI/SEBI public pages and NIST NVD CVE records. Optional Brave Search requires its own key and may have provider charges; it is not enabled by default and is not a paid AI inference dependency.
- `KNOWLEDGE_DB` is the shared research D1 database. Apply `knowledge-schema.sql` first and `knowledge-phase2-schema.sql` second. Continuous research remains unavailable until both schemas and required columns are ready.
- `AUTONOMY_DB` stores autonomy preferences, opportunity alerts and monitoring status. For a fresh database, apply `autonomy-schema.sql`. For an existing database, apply `migrations/0002_phase3_intelligence.sql` if the base tables are absent, then `migrations/0003_phase3_autonomy_observability.sql`.
- `SOCIAL_DB` stores social OAuth data and Calendar tokens/action receipts. Apply `social-schema.sql` followed by `phase4-schema.sql` to the same database.
- `supabase/schema.sql` remains the existing cloud backup schema; it is separate from the Cloudflare D1 databases.

## Functional completion rules

- Manual opportunity discovery is a one-off action and does not enable recurring monitoring. Recurring monitoring remains opt-in.
- Discovery now returns and persists attempted/responded/failed source counts, candidate counts, scan counts, per-source health, per-account status and scheduled-run status. `/api/autonomy/status` serves the data consumed by the UI. The manual scan is available even when recurring monitoring is paused.
- Worker and UI contracts are aligned: the opportunity parser helpers are exported for tests, the Worker returns the source-level status fields consumed by the app, and missing observability tables return a clear migration-required response rather than an unhandled database error.
- `KNOWLEDGE_DB` and all Phase 2 research tables/columns are checked before subscription actions and before scheduled research begins. Missing schema prevents the operation and is reported as blocked; the scheduler no longer relies on a binding alone.
- AUTONOMY scheduled work checks both the base schema and Phase 3 observability migration before scanning. The global scheduler status omits account identifiers and account-specific failure details; detailed discovery status remains user-scoped.
- The official source list is finite and cannot guarantee exhaustive global opportunity coverage. No-results is not proof that no opportunity exists. Source-level failures are preserved separately from empty-result scans.
- Calendar and social provider features require real OAuth application setup, D1 bindings, schema installation, provider approvals and user consent. A configured binding is not the same as a connected provider.
- Voice interruption filters rely on speech-engine confidence where available. They do not implement always-on wake-word detection or guarantee microphone availability while the app is dismissed.
- External consequential operations require explicit in-app confirmation and a user-scoped action receipt; uncertain operations are not automatically repeated.

## Deployment sequence

1. Merge this patch into the project root, preserving paths.
2. Install dependencies with `npm install` (the supplied baseline does not contain `package-lock.json`, so `npm ci` is not applicable until a lockfile is generated and committed).
3. Provision and bind the intended D1 databases. Replace Wrangler database IDs with IDs returned by Cloudflare; never deploy literal `REPLACE_WITH_*` values.
4. Apply the relevant schema files in the order above to the correct named databases.
5. Configure the existing AI/Supabase settings and required Worker secrets. Calendar requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a 32+ character `SOCIAL_TOKEN_ENCRYPTION_KEY`. Autonomy device sync requires `AUTONOMY_TOKEN_SECRET`.
6. Deploy the Worker from `Cloudflare-worker/` and set `VITE_AI_WORKER_URL` for the app build.
7. Run `npm test` and `npm run build`; then `npx cap sync android` and build/test the Android app using the existing project toolchain.
8. In the app, open Settings → Server & integration readiness. Confirm the exact bindings/tables/columns are ready. In My Life → Growth → Research, check source/scheduler status. Verify Google Calendar on a test event before using consequential operations.

## Configuration boundary

The D1 binding blocks remain commented in `wrangler.toml` because the actual Cloudflare database IDs belong to the deployment owner and cannot be inferred from source code. The deployment guide identifies each block and schema sequence. The consolidated QA report is authoritative for verification status; earlier phase-specific test claims should not be read as a full application build or production deployment result. Until a binding is provisioned and deployed, readiness correctly reports the service as blocked.
