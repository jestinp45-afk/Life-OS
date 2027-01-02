# Life-OS Phase 2D — Deployment and verification guide

This guide deploys the Phase 1 research corrections plus Phase 2 validation changes. Commands run from the `Life-OS-main` project root unless stated otherwise.

## 1. Apply the patch

1. Keep a copy of the current project ZIP and export any user data before replacing source files.
2. Extract the Phase 2 patch into the project root, preserving the folder paths. Allow the manifest-listed files to replace their counterparts.
3. Do not delete existing database files, local app storage, Supabase tables or Cloudflare bindings. This patch does not add a database migration.
4. Confirm the Phase 1 files are present: `src/agents/registry.ts`, `src/agents/online.ts`, and `Cloudflare-worker/index.js`.

## 2. Local code verification

Use a supported Node.js LTS release (the existing GitHub workflow uses Node 22). The repository currently has no committed package lockfile, so `npm install` is the existing workflow's dependency-resolution step.

```bash
npm install
npm test
npm run build
node --check Cloudflare-worker/index.js
```

Run the focused research checks separately when investigating a failure:

```bash
npx vitest run \
  tests/phase1-research-connectivity.test.ts \
  tests/phase2-research-network.test.ts \
  tests/phase2-provider-coverage.test.ts
```

Expected result: the test command exits successfully, TypeScript/Vite build completes, and Node reports no Worker syntax error. Do not treat mocked provider tests as proof that the public services are currently reachable.

## 3. Cloudflare Worker configuration

The existing Worker entry point is `Cloudflare-worker/index.js`, with configuration in `Cloudflare-worker/wrangler.toml`. Sign in to the Cloudflare account that owns the existing Worker before deploying:

```bash
npx wrangler login
npx wrangler whoami
```

Review the existing `name`, `main`, `compatibility_date`, `ALLOWED_ORIGIN`, `ALLOWED_EMAILS`, `SUPABASE_URL`, AI provider URL/model settings, Durable Object binding and migrations. Keep the existing production values; do not replace them with sample values.

The existing Worker runtime expects its configured AI provider credentials to remain server-side. Check secret names without printing their values:

```bash
npx wrangler secret list --config Cloudflare-worker/wrangler.toml
```

Set or update a secret only when the existing deployment is missing it and you have verified the intended value. Never paste secrets into source control, screenshots, chat or the app's `VITE_` variables.

Optional research credentials:

- `NCBI_API_KEY`: optional, for higher NCBI request throughput.
- `NCBI_TOOL_EMAIL`: optional contact metadata for NCBI requests.
- `NVD_API_KEY`: optional NIST NVD key.
- `USDA_FDC_API_KEY`: required only to enable the diet-agent FoodData Central adapter.
- `BRAVE_SEARCH_API_KEY`: optional web-search connector; it may incur separate provider charges. Do not configure it unless pricing and quota are accepted.

OpenAlex, Crossref and the public adapters documented in `docs/PHASE_2_PROVIDER_CAPABILITIES.md` do not require a paid model API key. Do not add new AI-provider SDKs or paid model API dependencies as part of this phase.

## 4. Deploy the Worker

From the project root:

```bash
npx wrangler deploy --config Cloudflare-worker/wrangler.toml
```

Review the deployment output for the Worker name, version and deployed URL. Keep the deployed URL aligned with the app's existing `VITE_AI_WORKER_URL` configuration. A Worker deploy does not automatically rebuild the Android app.

No D1 migration is required for this Phase 2 patch. The optional D1 bindings shown as comments in `wrangler.toml` should remain disabled unless the corresponding database was already provisioned and the relevant schema was applied. Do not create a new database merely to enable on-demand OpenAlex/Crossref retrieval.

## 5. GitHub Actions / Android build

The repository's existing workflow runs tests and the web build, then creates and builds the Android project. It requires the existing GitHub Actions Variables or Secrets:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_AI_WORKER_URL` (Actions variable)

The Supabase URL and anon key are public client configuration values, not service-role credentials. Never put a Supabase service-role key in the Android app. The Worker AI/provider secrets remain in Cloudflare.

After pushing the patch to the configured branch, open **GitHub → Actions → Build LIFE OS Android APK** and confirm the test, build, Capacitor/native-runtime and Gradle steps finish. Download the APK artifact only after the workflow succeeds. This Phase 2 patch does not change Android permissions or native plugins.

## 6. Deployed smoke verification

Use a signed-in, allowlisted test account and the app's normal authenticated research flow. Do not expose user tokens in logs or screenshots.

Verify at least:

1. A routine/planning query reaches OpenAlex and Crossref without a Brave key.
2. A privacy/security query maps NIST NVD and does not map arXiv.
3. A study or health query can return PubMed / Europe PMC records where available.
4. When a Europe PMC PMCID full-text endpoint is readable, the evidence type identifies an open-access full-text extract; otherwise the result is labelled abstract or metadata.
5. Finance/market provider status reports RBI and SEBI fetch success or unavailability independently. A fallback official link must not be counted as a live fetch or direct evidence.
6. A metadata-only result is not summarised as though the article body had been read.
7. An unknown or unapproved redirect host is rejected before that destination is fetched.
8. Ordinary chat does not display internal `Manager preliminary review` or `Central Brain gateway source check` diagnostic text.

Inspect only redacted operational logs. Provider status, HTTP result and evidence type are more useful than copying raw user queries or personal context into logs.

## 7. Troubleshooting

| Symptom | Check |
|---|---|
| Local tests fail but the Worker syntax check passes | Check Vitest output first; confirm Phase 1 source files and the Phase 2 test files were extracted to their exact paths. |
| `npm install` fails | Check Node/npm version and network/package registry access. Because no lockfile is committed, do not claim a reproducible lockfile install. |
| TypeScript build fails | Run `npm run build`; resolve the first TypeScript diagnostic before investigating later cascades. |
| Worker deploy fails | Confirm Wrangler account, Worker name, config path, secret bindings and current Cloudflare deployment permissions. |
| OpenAlex/Crossref unavailable in production | Check outbound Worker access and the provider's current public API status; distinguish provider failure from an empty search result. |
| Brave status is `not-configured` | This is expected when `BRAVE_SEARCH_API_KEY` is absent; universal OpenAlex/Crossref retrieval remains available. |
| USDA FoodData status is `not-configured` | Expected until `USDA_FDC_API_KEY` is configured. The diet agent must not claim USDA data was retrieved. |
| A source is mapped but not live | Check its `access` field and its presence in `availableSourceIds`. `catalog-only`, `api-planned`, `api-key-required` and `device-local` do not mean always-connected. |
| Article content is unavailable | Use the returned evidence type. Do not infer article findings from its DOI/title. |

## 8. Rollback

If production behaviour regresses, stop further deployments and use Cloudflare's deployment history to restore the last known-good Worker version. For the app, revert the specific Phase 2 files from the saved baseline/patch archive and rerun tests/build. Do not roll back user data, local vault contents or database schemas; this patch does not migrate them.

## 9. Completion record

Record the actual UTC deployment timestamp, Worker version, Git commit, test result, build result and at least one redacted provider-status example. Mark an integration verified only after the deployed request has returned the expected provider and evidence fields. A passing mock test or a configured URL alone is not production verification.
