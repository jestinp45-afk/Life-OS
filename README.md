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
- Settings & Privacy: AI mode, data-sharing consent, notifications preference, theme, profile, JSON backup/restore and clear-data controls.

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

## AI modes
Offline mode uses fixed rules, not a language model.

Online mode calls your Cloudflare Worker, which forwards to an AI provider with an OpenAI-compatible chat completions endpoint. The app sends your message, the last few chat messages, My Style, saved memories and only the data categories you switch on. It works out patterns on the phone (`src/patterns.ts`). The model is not trained on your data by this app; it reads that summary with each request. Suggested tasks and memories are saved only when you approve them.

Journal entries, prayer notes and relationship reflections are never attached. Anything you type in chat is sent.

See `docs_AI_SETUP.md`.

## Signing key
Add the GitHub Actions **secret** `DEBUG_KEYSTORE_BASE64` so that each new APK can update the installed app. Keep it private and do not commit it. This is a debug build; a store release needs a proper release key.

## Limits
- Data is stored unencrypted on the device; exported backups are unencrypted.
- Reminders may arrive some minutes late: Android limits exact alarms and battery saving can delay them.
- No calendar sync, wearables, bank or market feeds, screen-time access, or PDF/DOCX reading.
- Health and wellness features do not diagnose. Finance tools do not move money or trade.

## Project structure
`src/App.tsx` screens; `src/agents/` offline rules and online client; `src/patterns.ts` pattern analysis; `src/reminders.ts` notifications; `src/tasks.ts` repeating tasks; `src/storage.ts` data and backup; `Cloudflare-worker/` server; `supabase/` optional schema (not used by the app yet); `.github/workflows/main.yml` APK build.
