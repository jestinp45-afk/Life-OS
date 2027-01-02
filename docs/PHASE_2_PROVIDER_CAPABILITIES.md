# Life-OS Phase 2B — Provider capabilities and evidence limitations

This document describes the retrieval paths implemented in `Cloudflare-worker/index.js` and the source catalogue in `src/agents/registry.ts`. A source's appearance in the catalogue is not proof that the Worker has an active connector. The app registry's `access` field and the Worker provider map are the operational references.

## What the status fields mean

| Status / field | Meaning |
|---|---|
| `mappedProviders` | Providers assigned to this agent by the Worker. Mapping alone does not mean a network request was made or succeeded. |
| `responded` | The provider request completed and the adapter processed the response. Check each returned source's `evidenceType`; a response may contain only a registry record or metadata. |
| `no-results` | A supported provider request completed but returned no matching records. |
| `unavailable` | A provider request failed, timed out, returned an unsuccessful response, or could not be parsed. |
| `not-configured` | An optional provider needs a credential/configuration that is not present. The provider was not called. |
| `not-applicable` | The provider does not apply to this agent or request (for example, Bible passage lookup without an explicit reference). |
| `not-run` | The adapter has not run for this request. |
| `directEvidence` | The returned excerpt contains source text or a substantive data extract. It does not certify that a conclusion is true or that an original full article was read. |
| `evidenceType` | Identifies whether the returned content is metadata, an abstract, an extract, an official-page context, or a structured record. |

`providerStatus.responded` and `providerStatus.attempted` are aggregate counts over the status-bearing provider entries. They are operational counters, not a quality score or a count of independently verified claims. RBI and SEBI fetch outcomes are now explicitly tracked; their fallback context is not counted as a successful fetch.

## Active provider coverage

The mapping below describes the intended Worker retrieval adapters. OpenAlex and Crossref are shared across all 17 agents.

| Provider | Agent coverage | What is retrieved | Access / configuration | Evidence limits |
|---|---|---|---|---|
| OpenAlex | All 17 | Scholarly work metadata and indexed abstracts, when available | Public API; no app-specific key required | Abstracts are not full text. Records without an indexed abstract are metadata only. |
| Crossref | All 17 | DOI, title, publisher, type, date and abstract when deposited | Public Works API; no app-specific key required | Usually bibliographic metadata; Crossref does not provide the publisher's full article. |
| PubMed E-utilities | Study, health, medication, diet, sleep, wellness, skincare, activity, relationships | Search IDs, summaries and abstract text when supplied | Public NCBI endpoints; `NCBI_API_KEY` is optional for higher throughput and `NCBI_TOOL_EMAIL` may be supplied as contact metadata | Not every PubMed record includes an abstract. A citation or PMID does not mean full text was retrieved. |
| Europe PMC | Study, health, medication, diet, sleep, wellness, skincare, activity, relationships | Core records, abstracts and available PMCID full text | Public REST API; no required app-specific key | Full-text XML is attempted only for PMCID records returned by the service. If unavailable, the adapter falls back to abstract or metadata and labels it accordingly. |
| ClinicalTrials.gov | Health, medication, diet, sleep, wellness, skincare, activity | Trial registry record, brief summary and status | Public API; no app-specific key required | A registry entry is not proof of treatment efficacy, safety, recruitment status at a later date, or suitability for an individual. |
| openFDA drug labels | Health, medication | Public drug-label sections, including indications and warnings when supplied | Public API; no app-specific key required for the current adapter | U.S. regulatory labelling is not an individual prescription or personalised medical advice. |
| USDA FoodData Central | Diet | Food records and nutrient values | Requires `USDA_FDC_API_KEY`; not called without it | Nutrient values depend on the food record, preparation and serving. This is a U.S. dataset and not a complete local food inventory. |
| arXiv | Study, career, documents | Preprint title, date and abstract | Public Atom API; no app-specific key required | Preprints may not be peer reviewed. The adapter does not infer peer-review status. |
| Bible API | Spiritual | KJV text for an explicitly recognised Bible passage reference | Public API; no app-specific key required | KJV passage lookup only. It is not full-Bible semantic search and does not provide Malayalam, Tamil or Hindi translations. |
| NIST NVD | Privacy | CVE descriptions and publication / modification dates | Public NVD API; `NVD_API_KEY` is optional and may improve rate limits | A CVE record does not establish that a user's phone, app or configuration is affected or exploitable. |
| RBI | Finance, market | Official RBI landing-page content where fetchable; otherwise clearly labelled RBI context | Public website retrieval | This is not a structured policy-data feed or a live banking / market API. Returned landing-page context is deliberately marked `directEvidence: false`. |
| SEBI | Finance, market | Official investor-education landing-page content where fetchable; otherwise clearly labelled SEBI context | Public website retrieval | This is not a transactional securities API or live price feed. Returned landing-page context is deliberately marked `directEvidence: false`. |

## Optional web search

| Provider | Coverage | Configuration | Important limitation |
|---|---|---|---|
| Brave Search LLM Context | Any agent, only when explicitly configured | `BRAVE_SEARCH_API_KEY` | Optional; may incur separate provider usage charges. It is not required for the shared OpenAlex/Crossref research path or for the model gateway. It returns extracted snippets rather than guaranteed full-page content. Results are filtered against recognised HTTPS hosts. |

The Worker deliberately does not call Brave when the key is absent. Do not add the key unless the account owner has reviewed current pricing, quotas and terms.

## Not cloud research connectors

| Source / integration | State | What this means |
|---|---|---|
| Google Calendar / Google Tasks | `api-planned` | OAuth and live API integration are not connected by the research patch. Do not report them as connected. |
| Android Digital Wellbeing | `device-local` | Read locally through Android Usage Access only after the user grants it. It is not a Cloudflare Worker provider. |
| WHO, CDC, ICMR-NIN, MedlinePlus, APA, AAD, DermNet, OWASP, CERT-In, NIST Cybersecurity Framework, Coursera, MIT OpenCourseWare, UN, ILO, Bible Gateway, YouVersion, Gottman, NSE, BSE and similar entries | `catalog-only` | Curated references for source discovery and context. No dedicated retrieval adapter is implied by their presence in the catalogue. |

## Evidence handling rules

1. Metadata is never described as an article summary. A DOI, title, author list, publisher or year alone is metadata.
2. An abstract may be summarised as an abstract, not as the full paper.
3. Europe PMC full text may be described as an extract only when the full-text endpoint returned readable body content. It is not assumed for every PMCID or every article.
4. ClinicalTrials.gov records, vulnerability entries and regulatory labels must retain their record type and limitations.
5. RBI / SEBI fallback text is contextual reference material, not proof that the live site was reachable.
6. A fetched page is not necessarily a fact-check. Independent source verification checks reachability and title/content signals; it does not establish that every claim is true.
7. Dates must be attributed to the source field that supplied them. A publication year, page update date, record retrieval date and event date are not interchangeable.
8. When providers fail or return no records, the assistant must say so plainly. It must not fill the gap with invented citations, findings or dates.

## Privacy and outbound data

The research adapter sanitises common direct identifiers, credential-like values and URLs from the topic string before external search. The local vault is not passed to these providers. This is not a guarantee that all personal information is removed from free-form text; users should avoid submitting highly sensitive content as a research query. Only send the minimum topic necessary.
