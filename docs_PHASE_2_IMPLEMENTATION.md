# Life-OS Phase 2 — Collective Intelligence and Continuous Research

Phase 2 is a patch layered on the Phase 1 implementation. It adds agent-led on-demand research, optional broad web search, specialist research providers, scheduled research subscriptions, shared-cloud evidence provenance, and independent source rechecks.

## Stages

### 2A — Universal agent research
- All 17 registered agents use the authenticated `/api/knowledge/search` gateway.
- Every agent can see the complete approved source catalogue. Per-source agent assignments are relevance hints, not access-control boundaries.
- OpenAlex and Crossref metadata discovery is available to every agent.
- Central Brain selects primary specialists and manager-owned verifier agents for research requests.
- Manager review does not promote metadata-only records to verified evidence.

### 2B — Research providers
- OpenAlex Works API: scholarly work discovery and abstracts when the source supplies an abstract inverted index.
- Crossref REST API: bibliographic metadata and DOI discovery (not full text).
- PubMed E-utilities: search, summaries and abstracts for selected medical and study agents.
- Europe PMC REST API: biomedical abstracts and metadata.
- ClinicalTrials.gov API v2: study-registry records; a trial listing is not proof of efficacy.
- openFDA drug-label endpoint: regulatory label sections; not patient-specific medical advice.
- USDA FoodData Central: optional food-composition retrieval; requires `USDA_FDC_API_KEY`.
- arXiv Atom API: selected technical, study and document research; preprints may not be peer reviewed.
- KJV passage retrieval: explicit Bible references only; topical and Malayalam Scripture discovery remain limited.
- RBI and SEBI pages: official landing-page context, not a complete financial-search API.
- Optional Brave LLM Context search: a universal web-search adapter for all 17 agents. Results are filtered against the recognised HTTPS host allowlist before being used as evidence. It requires `BRAVE_SEARCH_API_KEY` and may incur usage charges.
- Every outbound topic query is length-limited and common direct identifiers (email addresses, phone-number patterns, credential strings and raw URLs) are redacted before retrieval. The query topic itself is still sent to the configured external research providers; do not include secrets or unnecessary personal details in a topic.
- NCBI E-utilities requests use a provider-wide three-requests-per-second gate through the Phase 1 `LIMITER` Durable Object when that binding is deployed. A per-isolate pacing fallback is used if the binding is absent. NCBI's published policy sets a default 3 request/second limit and permits up to 10/second with an API key; Life-OS deliberately uses the conservative default. The Durable Object counter increments within a storage transaction so concurrent requests share an atomic provider-wide quota when the binding is deployed.

### 2C — Continuous research
- The authenticated `/api/knowledge/subscriptions` endpoint seeds one default topic for each of the 17 agents, pauses/resumes subscriptions, accepts custom topics and runs bounded on-demand scans. The Research Center UI can add/remove custom topics and choose 6-hour, 12-hour, 24-hour or 7-day intervals.
- Worker Cron invokes both the existing autonomy scheduler and the research scheduler.
- Each invocation processes up to four due subscriptions; `wrangler.toml` currently schedules every two hours. A full 17-topic pass therefore takes multiple scheduler invocations, not one immediate scan.
- Default subscription interval is 12 hours. The actual scan interval is bounded by the Worker cron cadence, queue depth, provider quotas and Cloudflare execution limits.
- Provider status, scan status, source count and error summaries are persisted to D1.

### 2D — Collective evidence and cross-verification
- On-demand evidence is rechecked by the authenticated Worker and archived with provenance when the Phase 2 D1 migration is installed.
- Scheduled findings are re-fetched by the Worker and saved to the user's shared knowledge workspace.
- Evidence records include agent, topic, source, publisher, evidence type, dates, retrieval time, check status and source-diversity label.
- Source-diversity labels describe the number of publishers and hosts; they are not proof that a claim is true or that publications are fully independent.
- Shared cloud knowledge is scoped to the authenticated user's account. It is not a public cross-user database.
- Private personal records are not published by the shared-knowledge endpoint.

## Cloudflare deployment

Phase 2 uses the same `KNOWLEDGE_DB` D1 binding introduced in Phase 1. Create it once, configure its ID in `Cloudflare-worker/wrangler.toml`, and uncomment the binding. Apply migrations in order:

```bash
npx wrangler d1 create life-os-knowledge
# Put the returned database_id into the KNOWLEDGE_DB binding in wrangler.toml.
npx wrangler d1 execute life-os-knowledge --remote --file=knowledge-schema.sql
npx wrangler d1 execute life-os-knowledge --remote --file=knowledge-phase2-schema.sql
npx wrangler deploy
```

Server-side optional secrets:

```bash
npx wrangler secret put BRAVE_SEARCH_API_KEY
npx wrangler secret put USDA_FDC_API_KEY
npx wrangler secret put NCBI_API_KEY
npx wrangler secret put NCBI_TOOL_EMAIL
```

Only configure keys for services you choose to use. Never put provider secrets in Vite `VITE_*` variables, Android assets, or source control. Brave Search API requires a provider key and an activated plan; review current charges and quota before enabling it. Without Brave, the free scholarly and specialist connectors remain usable, but broad general web search is more limited.

NCBI recommends no more than three E-Utilities requests per second by default. If you expect concurrent research at higher volume, register the LifeOSResearch tool/email with NCBI and configure an NCBI API key; follow NCBI's current usage policy.

## Current limitations (must not be represented as complete integrations)

- The optional Brave connector is inactive until its secret is configured.
- USDA FoodData Central is inactive until its API key is configured.
- RBI/SEBI are official landing-page context and not complete query-specific financial data connectors.
- Bible retrieval currently handles explicit KJV passage references only. Topical passage discovery, Malayalam translation support and translation licensing require additional work.
- arXiv provides preprint records; verify peer-review status separately.
- PubMed/Europe PMC results may be metadata-only if no abstract is supplied.
- The scheduler runs a bounded number of scans per cron invocation. It is continuous periodic monitoring, not an always-on real-time crawler.
- The D1 migration and Worker deployment must be completed by the project owner. This ZIP cannot deploy to the user's Cloudflare account.

## Validation performed

- Worker syntax: `node --check Cloudflare-worker/index.js`.
- D1 migrations: SQLite in-memory schema execution of Phase 1 `knowledge-schema.sql` followed by Phase 2 `knowledge-phase2-schema.sql`.
- TypeScript/TSX parser check: transpile-only syntax check for changed TS/TSX files.
- Unit tests added in `tests/phase2-research-network.test.ts`; actual Vitest execution requires installing the project's npm dependencies.
- A mocked provider smoke test exercised universal OpenAlex/Crossref retrieval, the optional Brave approved-host filter, PubMed abstract retrieval, query redaction and the Durable Object quota path. This verifies gateway logic against mocked responses, not live provider availability.
- A full application production build and Android device/Gradle test must still be run in an environment with the project's dependencies and Android toolchain installed.
