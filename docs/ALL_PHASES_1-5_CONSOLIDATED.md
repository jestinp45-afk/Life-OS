# Life-OS combined Phases 1–5 integration guide

## What this patch combines

This patch combines the supplied Phase 1–4 consolidated integration fixes,
Phase 5A–D consent-first guided voice onboarding, and Phase 5E–H structured
profile, progressive profiling, privacy controls and profile-quality review.

It is one patch, not three independent archives. Apply it once at the Life-OS
project root, preserving the relative paths.

## Shared architecture and merge precedence

The shared architecture is retained: one existing agent registry and Central
Brain, the existing encrypted local vault, one Cloudflare Worker for the
research/autonomy/integration routes, and the existing Android native runtime.
The profile implementation extends the existing encrypted `Data` object; it
does not add a second profile or memory database.

Merge precedence used:
1. Consolidated Phases 1–4.
2. Phase 5A–D.
3. Phase 5E–H.

The Phase 5E–H versions of `src/App.tsx`, `src/types.ts`,
`src/onboarding.ts`, `src/agents/memory.ts`, `src/agents/online.ts`, and
`tests/phase5-onboarding.test.ts` are authoritative where present.
Phase 5A–D supplies `src/data.ts`, `src/storage.ts`, and `src/styles.css`.
Phase 1–4 supplies the Worker, Android runtime, voice, autonomy and integration
files not superseded by Phase 5.

## Deployment and data safety

1. Back up the complete project and encrypted local data.
2. Extract this patch at the project root and allow listed files to replace
   matching source files.
3. Do not replace or delete the user's encrypted vault, database contents,
   environment secrets, OAuth credentials or local configuration.
4. Follow the Phase 1–4 deployment guide for D1 provisioning and schema order.
5. Install dependencies and run `npm test` and `npm run build`.
6. Sync and build Android, then test permission prompts, voice input/output,
   interruption/resume and account/profile boundaries on a physical device.

The profile's sensitive-category collection consent is distinct from remote
sharing permission. Guided profile facts remain local unless all required
account, consent, fact, agent, data-group and global sharing checks pass.
Integration-derived facts remain pending until user confirmation.

## Known boundaries

The guided flow does not use an always-on wake word and does not silently
activate the microphone when the app opens. Speech language support depends on
installed Android speech-recognition and TTS language packs. A typed fallback
remains available.

The local encrypted vault is still device-level, not a fully partitioned
multi-user vault. The account boundary limits remote profile/memory context;
it does not isolate every local task, chat or other dataset between people
sharing one installation.

The public research/opportunity source set is finite. Provider availability,
OAuth scopes, database setup and external service approval affect coverage.
