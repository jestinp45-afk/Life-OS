# Life-OS Phase 2 — Tests, provider documentation and deployment readiness

## 2A. Agent source-coverage tests

Added `tests/phase2-provider-coverage.test.ts`. It checks all 17 app specialists against the Worker provider map, validates that every mapped provider has an agent-scoped source-directory entry, and verifies that catalogue-only, planned OAuth, key-required and device-local entries are not mislabeled as always-available connectors. It also covers scope decisions for Privacy, Relationships, Spiritual and Digital agents.

## 2B. Provider capabilities and evidence limitations

Added `docs/PHASE_2_PROVIDER_CAPABILITIES.md`. It documents the provider-to-agent mapping, credentials, what is actually retrieved, evidence types and major limitations. It distinguishes a catalogued reference, mapped provider, configured optional key, completed fetch and readable source content.

## 2C. No-new-paid-AI dependency

No model provider SDK, paid AI endpoint, or mandatory paid search connector was added. Shared OpenAlex/Crossref and the existing public adapters remain usable without a Brave Search key. A regression test rejects the introduction of common vendor-specific paid model SDK packages. Brave Search and USDA remain optional, separately configured integrations; Brave may incur provider charges. The existing AI gateway configuration is retained and its account pricing/quota remains controlled by the existing Cloudflare/provider account; this phase does not claim unlimited free inference.

## 2D. Deployment and verification

Added `docs/PHASE_2_DEPLOYMENT_AND_VERIFICATION.md` with local commands, Cloudflare deployment, optional secrets, GitHub Actions/Android build requirements, deployed smoke tests and rollback guidance.

## Additional correctness fix discovered during validation

Finance/market retrieval previously added RBI and SEBI fallback context when a fetch failed but did not expose per-provider fetch status. Phase 2 adds `providerStatus.rbi` and `providerStatus.sebi`, marks them `responded` only after a successful page fetch, and records `unavailable` when fallback context is used. Their fallback sources remain `directEvidence: false`.
