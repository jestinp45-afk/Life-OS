# LIFE OS — GitHub Android starter

A local-first personal life management app built with React, TypeScript, Vite and Capacitor.

## Included screens
- AI Central Brain: main conversation, local coordination, daily snapshot and coordinated recommendations.
- AI Agents: all 16 specialised agents, individual runs, activity history, filters and findings.
- My Day: timetable, tasks, priorities, routines and habit tracking.
- Health: health check-ins, diet/meal log, sleep, medication reminders and skincare notes.
- Finance: income, expenses, monthly totals and savings goals.
- Study & Career: assignments, learning items and career goals.
- Spiritual Growth: KJV reflection verse, prayer notes, private journal and goals.
- Personal Life: mental wellness check-ins, relationship reflections and digital wellbeing habits.
- Research & Documents: market watchlist and document notes.
- Reports: daily, weekly and monthly snapshots.
- Settings & Privacy: AI mode, sensitive-data consent, notifications preference, theme, profile, JSON backup/restore and clear-data controls.

## 16 agents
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

## AI modes — be aware
Offline mode currently uses deterministic local rules, not a locally running generative LLM. Online mode calls an adapter configured with `VITE_AI_WORKER_URL`. The Cloudflare Worker is a gateway skeleton; implement your provider's exact API format, real token validation, rate limiting, abuse controls and data minimisation before enabling it. Never put provider API keys in frontend code or GitHub.

## Important implementation boundaries
- Local data uses browser/device localStorage and is not encrypted in this starter. Exported JSON backups contain personal information.
- Native recurring alarm scheduling, calendar sync, biometric vault, encrypted health records, Health Connect/wearables, bank integration, live market feeds, Android screen-time access, PDF/DOC extraction and autonomous agent actions need further integration.
- Medication agent only organises reminders based on user-entered prescribed instructions; it must not prescribe or change doses.
- Health and mental wellness functions do not diagnose or replace professional care.
- Finance/market tools are tracking and research only; no bank transactions or trades are executed.
- Online AI sharing should remain disabled until backend security and privacy are verified.

## Project structure
`src/App.tsx` UI; `src/agents/engine.ts` local agent logic; `src/agents/online.ts` cloud adapter; `src/storage.ts` local data/backup; `cloudflare-worker/` gateway skeleton; `supabase/` optional schema; `.github/workflows/android.yml` Android build.

## Stage 2 audit fixes
- Task reminders now respect the notification setting and support one-time, daily and weekly schedules on Android.
- Medication reminders can be scheduled daily and marked taken per day in the Health screen.
- Skincare and relationship entries now receive their own categories; habit creation has a complete form. Monthly category budgets and a dated Bible reading log are included.
- Weekly report metrics use the current Monday-to-date window instead of all-time totals.
- Online AI requests now send a Bearer token, and the Worker validates HS256 JWT signatures and expiry before forwarding requests. Configure `SUPABASE_JWT_SECRET`; never expose it in the frontend. Optional KV rate limiting must be bound as `RATE_LIMIT_KV`.
- The session token field is intentionally memory-only and is not persisted in local storage. Supabase email/password sign-in and automatic session refresh are included when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured. The Worker currently verifies HS256 Supabase JWTs; configure the project legacy JWT secret as a Worker secret. If your Supabase project issues asymmetric signing-key JWTs, replace the HS256 verifier with JWKS verification before deployment.

See [`docs_IMPLEMENTATION_AUDIT.md`](docs_IMPLEMENTATION_AUDIT.md) for implemented items, integration dependencies and validation status.
