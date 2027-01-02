# Phase 1 verification checklist

Run from the `Life-OS-main` project root.

```bash
npm install
npm test
npm run build
node --check Cloudflare-worker/index.js
```

Recommended focused checks after dependencies are installed:

```bash
npx vitest run tests/phase1-research-connectivity.test.ts tests/phase2-research-network.test.ts tests/phase1b-research-gateway.test.ts
```

Confirm in deployed Worker logs / test requests:

- Each of the 17 `agent` values reports `openalex` and `crossref` among `mappedProviders`; use `providerStatus` to distinguish which providers were actually attempted, responded, or were unavailable.
- `privacy` reports `nist-nvd` and does not report `arxiv`.
- `relationships` reports PubMed/Europe PMC scholarly retrieval.
- `spiritual` reports the KJV passage endpoint only for an explicit Bible reference.
- An Europe PMC record with an eligible PMCID attempts `fullTextXML`; a non-eligible record still returns an abstract or accurately labelled metadata.
- A DOI redirect to an exact approved publisher host can be rechecked; an unknown redirect host is rejected and no fetch is made to that destination.
- User-facing ordinary chat contains no `Manager preliminary review` or `Central Brain gateway source check` string.
- When only metadata is returned, the reply states that the article content was not available and does not summarise unobserved results.

A successful local test/build does not prove external provider availability or deployed Worker configuration. Confirm deployed behaviour with real responses and record the provider/date/content evidence separately.
