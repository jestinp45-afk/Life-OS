# LIFE OS — GitHub Android starter

A local-first personal life management app built with React, TypeScript, Vite and Capacitor.

## Included screens
- AI Central Brain: main conversation, local coordination, daily snapshot and coordinated recommendations.
- AI Agents: all 17 specialised agents, individual runs, activity history, filters and findings.
- My Day: timetable, tasks, priorities, routines and habit tracking.
- Health: health check-ins, diet/meal log, sleep, medication reminders and skincare notes.
- Finance: income, expenses, monthly totals and savings goals.
- Study & Career: assignments, learning items and career goals.
- Spiritual Growth: KJV reflection verse, prayer notes, private journal and goals.
- Personal Life: mental wellness check-ins, relationship reflections and digital wellbeing habits.
- Research & Documents: market watchlist and document notes.
- Reports: daily, weekly and monthly snapshots.
- Settings & Privacy: AI mode, data-sharing consent, notifications preference, theme, profile, JSON backup/restore and clear-data controls.

## 17 agents
Routine & Planner; Health & Fitness; Medication Reminder; Diet & Nutrition; Sleep Intelligence; Mental Wellness; Finance & Budget; Study & Assignments; Career & Skills; Spiritual Growth; Relationships; Skin Care; Market Research; Digital Wellbeing & Social; Document Intelligence; Privacy & Security Guardian.

## Run
Requires Node.js 20+.
```bash
npm install
npm run dev
npm run build
```

## Android APK through GitHub
1. Create a GitHub repository and upload this project's contents to its root.
2. Push to `main`.
3. Open **Actions → Build LIFE OS Android APK → Run workflow**.
4. Download the `life-os-debug-apk` artifact.

## AI modes
Offline mode uses fixed rules, not a language model.

Online mode calls your Cloudflare Worker, which forwards to an AI provider with an OpenAI-compatible chat completions endpoint. The app sends your message, the last few chat messages, My Style, saved memories and only the data categories you switch on. It works out patterns on the phone (`src/patterns.ts`). The model is not trained on your data by this app; it reads that summary with each request. Suggested tasks and memories are saved only when you approve them.

Journal entries, prayer notes and relationship reflections are never attached. Anything you type in chat is sent.

See `docs_AI_SETUP.md`.

## Signing key
The GitHub Actions workflow can build a first-install debug APK without extra secrets. To make later APK builds update an already-installed build, add the GitHub Actions secret `DEBUG_KEYSTORE_BASE64` containing a stable Android debug keystore encoded as base64. Keep it private and do not commit it. This is a debug build; a store release needs a proper release key.

## Limits
- Data is stored unencrypted on the device; exported backups are unencrypted.
- Reminders may arrive some minutes late: Android limits exact alarms and battery saving can delay them.
- No calendar sync, wearables, bank or market feeds, screen-time access, or PDF/DOCX reading.
- Health and wellness features do not diagnose. Finance tools do not move money or trade.

## Project structure
`src/App.tsx` screens; `src/agents/` offline rules and online client; `src/patterns.ts` pattern analysis; `src/reminders.ts` notifications; `src/tasks.ts` repeating tasks; `src/storage.ts` data and backup; `Cloudflare-worker/` server; `supabase/` optional schema (not used by the app yet); `.github/workflows/main.yml` APK build.

## Intelligence architecture (Phase 1)

Phase 1 adds a typed registry for the existing specialised agents, a curated directory of external knowledge sources, conservative Central Brain topic routing, and server-side validation of agent IDs. See [docs_PHASE_1_ARCHITECTURE.md](docs_PHASE_1_ARCHITECTURE.md).

The source directory is a planning/allow-list layer, not a claim that external sources are already connected. Retrieval, API adapters, scheduled ingestion and citations are Phase 2. The current source contains 17 agent IDs; all are preserved.

The Cloudflare Worker exposes a read-only `GET /api/catalog` endpoint for service metadata. Existing authentication, account allow-list and rate-limiting protections remain required for `POST /api/chat`.



## Phase 3 — Personal Intelligence

Phase 3 adds a local-first intelligence layer to the Central Brain. It summarises weekly task and study progress, goal momentum and recent logged sleep, then surfaces practical next steps in Reports. It uses the existing profile preferences and pattern rules; it does not claim to predict outcomes or diagnose health conditions.

Assistant replies now have Helpful / Not helpful feedback. Feedback is stored on-device (maximum 100 entries) and adjusts recommendation density. The online Central Brain receives a structured intelligence summary only from data groups enabled for the active agent; journal and prayer notes remain excluded.

This phase is implemented in source. Run `npm install`, `npm test` and `npm run build` in an environment with dependencies available before deployment.


## Phase 4 — Proactive Intelligence

The Reports area now includes a local seven-day planning review for overdue work, deadline clusters, possible same-time conflicts, overloaded days, logged recovery patterns and budget thresholds. The Central Brain can explain the same review offline. This is advisory rules-based planning; it does not automatically change records. See `docs_PHASE_4_AUDIT.md` for scope and verification limits.

## Phase 5: controlled collaboration

Life-OS uses the Central Brain as its only multi-agent coordinator. The 17 specialised agents provide bounded, read-only recommendations within the user's enabled data-sharing permissions. Agents do not call or message one another directly. Cross-domain proposals are combined by the Central Brain, conflicts are surfaced, and any app action still requires explicit user approval. See `docs_PHASE_5_COLLABORATION.md`.


## Phase 6 — Central Brain Orchestration

Phase 6 adds a seven-day prioritised review that combines proactive signals, permitted tasks/study commitments, and bounded Phase 5 specialist proposals. The Central Brain remains the only coordinator. The orchestration pass is read-only; all supported changes still require explicit user approval. See `docs_PHASE_6_ORCHESTRATION.md`.
