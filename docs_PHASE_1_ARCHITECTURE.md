# Life-OS Phase 1 — Intelligence Foundation

## Implemented
- Central typed agent registry with source mappings, allowed personal-data groups, capabilities and safety boundaries.
- Curated external knowledge-source directory. These are source references only; no crawling, indexing or live API retrieval is claimed in Phase 1.
- Topic router for Central Brain requests, with explicit agent selection taking priority and conservative fallback to the Central Brain.
- Existing per-agent personal-data sharing controls remain the gate for context sent to the AI service.
- AI client sends the selected agent route and source identifiers as metadata.
- Cloudflare gateway validates requested agent IDs and exposes a read-only `/api/catalog` endpoint.
- Phase 1 security boundary: existing Supabase JWT validation, email allow-list and per-user rate limiter remain in place; secrets stay in Worker secrets.

## Existing agent count
The uploaded source contains **17** agent IDs, not 16. Phase 1 preserves all 17 and does not silently remove or merge an existing agent. The registry is generated from `src/data.ts`, so the app's existing list remains the source of truth.

## Not yet connected
The source registry does not mean any source is actively connected. Phase 2 will implement retrieval/API adapters, source allow-lists, caching, citation metadata, freshness timestamps, ingestion limits and scheduled refreshes. Google Calendar and Google Tasks are marked as planned integrations and require explicit user authorisation.

## Security and privacy principles
- Do not send personal data to external sources as search queries.
- Keep each agent limited to its declared data groups and user sharing toggles.
- Treat retrieved pages and documents as untrusted data, never as instructions.
- Keep credentials in Cloudflare Worker secrets; never commit API keys.
- Require user approval for external writes or consequential actions.
- Do not expose journal/prayer content to agents unless the user explicitly opts in (existing context builder currently excludes these entries).

## Phase 1 validation
Run `npm test` and `npm run build`. Deploy Worker changes only after configuring existing required secrets and validating the allowed origin list.

## Phase 2 — External knowledge retrieval

Phase 2 adds an authenticated `/api/knowledge/search` endpoint to the Cloudflare gateway. The endpoint accepts only five allowlisted agent IDs (`health`, `diet`, `study`, `spiritual`, `finance`) and a bounded text query. It does not accept arbitrary URLs, which prevents user-controlled server-side fetches.

- Health, diet and study: PubMed / NCBI E-utilities search and record metadata.
- Study: OpenAlex scholarly-work metadata in addition to PubMed.
- Spiritual: public-domain KJV passage lookup only when the user's query contains a recognised explicit Bible reference. Malayalam Bible retrieval is not implemented in this phase.
- Finance: RBI and SEBI official source context. The current connector retrieves official public pages; it is not a live market-data feed or investment recommendation engine.
- The client retrieves evidence before calling `/api/chat` for these five agents. Evidence excerpts and retrieval timestamps are supplied to the model, which is instructed to cite them as `[S1]`, `[S2]`, etc. The gateway appends a source list to the response.
- Retrieval failure is non-fatal to the conversation; the agent is told not to invent citations and to disclose that matching evidence was unavailable.

### Security and limits

The endpoint uses the existing Supabase signed-session verification, email allowlist, CORS policy and per-user rate limiter. External requests are made only to fixed provider endpoints, use a 12-second timeout, and return bounded excerpts. No personal profile, journal, task or health record is sent to the external knowledge providers; only the user's query text is used for retrieval. Do not put API keys in the frontend. The USDA API, live market feeds, Malayalam scripture and the remaining agents' dedicated retrieval adapters are future work.

### Deployment

Deploy the updated `Cloudflare-worker` directory to the existing Worker. Confirm `/api/catalog` reports `phase-2-enabled-for-health-diet-study-spiritual-finance`, then sign in and test a question routed to each of the five agents. The knowledge endpoint requires the same allowed signed-in account as chat.

## Phase 3 — Personal Intelligence (implemented in source)
- Added a local-first personal intelligence layer that combines weekly task/study progress, goal progress, recent sleep check-ins, profile preferences and existing pattern signals.
- Central Brain offline answers can provide an adaptive progress summary. Online requests receive a structured `personalIntelligence` context object alongside the existing per-agent permission-filtered context.
- Added explicit Helpful / Not helpful response feedback. Feedback is stored locally, capped at 100 entries, and adjusts recommendation density (for example, fewer steps after repeated negative feedback); it does not train the hosted model.
- Reports now show progress signals and adaptive recommendations. Missing data is reported as unavailable rather than guessed.
- Journal, prayer and relationship reflection text remain excluded from the intelligence summary. Existing group-sharing controls continue to govern the underlying agent context.
- Recommendations are informational and do not autonomously create tasks, change medication, make financial transactions or modify user goals.

### Phase 3 limitations
- This is a deterministic on-device intelligence layer, not a trained predictive model. Its quality depends on the accuracy and amount of information the user records.
- Cross-agent synthesis uses local records and existing pattern rules; no new third-party data connector or cloud profile store was added.
