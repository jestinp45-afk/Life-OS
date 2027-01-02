# Life-OS Phase 1 — Research connectivity and conversation corrections

## Scope delivered

### A. Agent-specific source mapping

- Shared OpenAlex and Crossref retrieval is mapped to all 17 specialists.
- Specialist retrieval is explicitly mapped by agent in both the app source registry and the Cloudflare Worker.
- PubMed and Europe PMC are used by health, medication, diet, sleep, wellness, skincare, activity, study and relationships agents; ClinicalTrials.gov is used by the health-related group; openFDA is used for health and medication; arXiv is limited to study, career and document research; NIST NVD is used by privacy/security; Bible API is used only for explicit KJV passage lookups; RBI/SEBI official pages are included for finance and market context.
- Privacy no longer triggers an irrelevant arXiv request. Relationships now has a live scholarly/biomedical retrieval path for psychology and relationship topics.
- `sourceIds` contains the sources relevant to an agent, including vetted references. `availableSourceIds` contains only implemented public-web/API retrieval paths (`public-web` and `api-connected`). `catalog-only`, `api-key-required`, `api-planned` and `device-local` sources remain visible in the source map but are not presented as active cloud research connectors. `device-local` data must be read through Android permission-gated code, not the Cloudflare research Worker.

### B. Shared research and readable source content

- OpenAlex and Crossref are requested for every specialist. Abstracts are labelled as abstracts; records without abstracts remain metadata-only.
- Crossref abstract fields are used when present.
- PubMed abstract extraction accepts shorter but substantive abstracts rather than requiring more than 100 characters.
- Europe PMC now attempts the public `fullTextXML` endpoint for up to two indexed open-access PMCID records per request. When accessible, extracted article text is provided to the model; when it is not available, the workflow falls back to the abstract or metadata and labels the evidence accurately.
- Full text is not claimed for paywalled or otherwise unavailable articles. Europe PMC full text is limited to content the service makes available through that endpoint.
- A live NIST NVD CVE search is added for the Privacy & Security Guardian. Vulnerability descriptions are not treated as proof that the user's device is affected.
- External source redirects are followed manually and checked against the exact HTTPS host allowlist at every hop. Known publisher destinations are explicitly allowlisted; unknown hosts, non-HTTPS destinations, credentials and non-standard ports remain blocked. Focused tests cover both an approved DOI-to-publisher redirect and a blocked untrusted redirect.

### C. Ordinary conversation formatting

- Manager and Central Brain verification workflow text is no longer concatenated onto ordinary chat replies in `src/agents/online.ts`.
- Internal provider/redirect diagnostics remain structured backend evidence and are not meant to be displayed as conversational text.

### D. Central Brain research presentation

- The prompt directs the Central Brain to begin with a readable summary of retrieved content, identify important findings and implications, separate genuinely recent updates from background research, and end with concise source links.
- It must not present a DOI/URL as though the article was read when only metadata was retrieved. It must disclose when the full text was not accessible and must not invent findings or dates.

## Provider capability and evidence limits

| Provider | Agent coverage | Retrieved content | Limitations |
|---|---|---|---|
| OpenAlex | All 17 | Work metadata and indexed abstracts | Abstracts are not full text; some records are metadata-only. |
| Crossref | All 17 | DOI metadata and abstracts when indexed | Usually metadata; full text is not supplied by Crossref. |
| PubMed E-utilities | Health-related agents, study, relationships | Search results, summaries and abstracts | Abstracts may be absent; publication date formats vary. |
| Europe PMC | Same scholarly/health group | Metadata, abstracts and available open-access full text | Full text is available only for eligible PMCID content. |
| ClinicalTrials.gov | Health-related agents | Trial registry records and summaries | A registry entry does not establish safety or efficacy. |
| openFDA | Health and medication | Public drug-label sections | U.S. labelling context; not individual medical advice. |
| USDA FoodData Central | Diet | Food composition and nutrients | Requires `USDA_FDC_API_KEY`; not configured by this patch. |
| arXiv | Study, career, documents | Preprint metadata and abstracts | Preprints may not be peer reviewed. |
| NIST NVD | Privacy | CVE descriptions and timestamps | CVE presence does not prove exploitability on a particular device. Optional API key may improve rate limits. |
| Bible API | Spiritual | Explicit KJV passage text | Public-domain KJV only; no Malayalam/Hindi/Tamil translation integration is added. |
| RBI / SEBI | Finance and market | Official landing-page context | These are not full transactional/market-data APIs; live prices are not supplied. |
| Brave Search | All agents, only when configured | Pre-extracted public webpage snippets | Requires `BRAVE_SEARCH_API_KEY`, is optional, may have third-party usage charges, and is not required for OpenAlex/Crossref or the free public adapters. |
| Google Calendar / Tasks | Routine | No live retrieval in this phase | Marked planned; OAuth integration is not represented as connected. |
| Android Digital Wellbeing | Digital | Local usage data via Android permission | Requires Usage Access and remains local unless the user explicitly enables sharing. |
| Other curated references | Relevant specialist agents | Directory/reference only | Marked `catalog-only`; do not describe them as live connectors. |

## No-paid-AI dependency

This patch introduces no paid AI-model API, no model vendor change, and no required paid search service. OpenAlex, Crossref, PubMed, Europe PMC, ClinicalTrials.gov, openFDA, NIST NVD and Bible API are public endpoints. Brave Search and USDA FoodData Central remain optional external API-key integrations and are not necessary to call the model or use the shared OpenAlex/Crossref path. Check provider terms, quotas and rate limits before production use.

## Deployment notes

1. Replace the files listed in the Phase 1 patch manifest, preserving their project paths.
2. Deploy the updated Worker from `Cloudflare-worker/` using the existing Wrangler environment and bindings. No D1 schema migration is introduced by Phase 1.
3. `NVD_API_KEY` is optional. `BRAVE_SEARCH_API_KEY` and `USDA_FDC_API_KEY` retain their existing optional behaviour.
4. Existing `SUPABASE_URL`, auth secrets, AI provider settings, D1 bindings and cron configuration are unchanged.
5. Run the commands in `docs/PHASE_1_VERIFICATION.md` after installation. Test the Worker against mock responses first; then deploy and verify each configured endpoint from the deployed Worker.

## Explicit non-claims

This phase does not create full-text access to paywalled articles; does not connect planned Google OAuth integrations; does not add multilingual Bible API support; does not make RBI/SEBI pages into a live market-price feed; does not make catalog-only references live connectors; and does not prove a source claim true merely because the source is reachable. Phase 2 owns the expanded test matrix, provider capability documentation, and deployment validation.
