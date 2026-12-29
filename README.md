# LIFE OS

A local-first personal life-management app built with React, TypeScript, Vite and Capacitor.

## Main navigation

Life-OS has exactly five primary destinations:

- **Home** — daily overview, priorities, progress and quick actions.
- **Intelligence** — Central Brain and all 17 specialist agents, with bounded collaboration and approval-first recommendations.
- **My Life** — four grouped workspaces: Plan, Wellbeing, Growth and Tools. Tasks, routines, automation, health, finance, study, spiritual growth, research and personal utilities stay within this destination.
- **Insights** — daily, weekly, monthly and yearly metrics, an activity heatmap, trend bars, CSV export and print-to-PDF.
- **Settings** — account access, online mode, privacy permissions, appearance, notifications and backup/recovery.

The interface uses a multi-colour gradient visual system with dark and light themes. No development stage labels are shown in the app.

## Specialist agents

The 17 agents are Routine & Planner; Study & Assignments; Career & Skills; Health & Fitness; Medication Reminder; Diet & Nutrition; Sleep Intelligence; Mental Wellness; Skin Care; Daily Activities Coach; Finance & Budget; Relationships; Spiritual Growth; Digital Wellbeing & Social Media; Market Research; Document Intelligence; and Privacy & Security Guardian.

The Central Brain is the only cross-agent coordinator. Specialists are bounded, read-only advisors; cross-domain recommendations require user approval.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
npm test
npm run build
```

## Account and online AI

Email/password sign-in and registration are supported when Supabase is configured. Google OAuth is not included. Online AI is activated only when the user has a valid signed-in session, explicitly enables online mode, and the authenticated Cloudflare Worker URL is configured. The Worker also checks the account allowlist and AI provider secret. Follow `docs_ONLINE_MODE_SETUP.md` before deployment.

## Privacy and backup

Life-OS remains local-first. The on-device vault is encrypted with the local vault passphrase. Supabase Auth credentials are stored through that encrypted vault. Local JSON export/import remains available. Manual cloud backups upload only AES-GCM encrypted vault snapshots; they do not upload readable task, health, memory, journal or prayer records. Cloud restore replaces local records only after successful decryption. Cloud backup requires the SQL migration in `supabase/schema.sql` and is deliberately manual to avoid silent multi-device overwrite.

Online AI sends only data groups the user explicitly enables. Private memories and legacy memories without an explicit shareable scope are excluded. Journal, prayer and relationship reflections are not included in remote context. Local fallback replies are not added to remotely shareable chat history. Signing out disables online AI while preserving local records.

## Deployment configuration

1. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_AI_WORKER_URL`.
2. Configure the Cloudflare Worker `AI_PROVIDER_KEY`, allowed account email and allowed app origins.
3. Apply `supabase/schema.sql` before using encrypted cloud backup.
4. Rebuild the web or Android app after changing frontend environment values.

Never place a Supabase service-role key or AI provider key in frontend environment variables.

## Current integration boundaries

- Cloud backup is explicit/manual; it is not live multi-device synchronisation and does not merge concurrent edits.
- Health Connect, wearable feeds, medical-record imports, refill-provider connections, bank feeds, live market data, screen-time access, calendar/mail connectors and full PDF/DOCX extraction are not connected.
- Background task automation while the app is fully closed is not claimed. Current task automation is local and approval-gated.
- Online AI depends on backend/provider configuration; signing in alone does not guarantee AI service availability.
- Health and wellness features do not diagnose or adjust medication. Finance tools do not move money or trade.
- Export backups before changing devices or restoring a cloud snapshot. The local vault passphrase cannot be recovered by a server.

## Project structure

- `src/App.tsx` — five-destination app shell and screens.
- `src/agents/` — Central Brain and the 17 specialist agents.
- `src/LifeModules.tsx` — integrated automation, health and analytics views.
- `src/auth.ts` — Supabase email/password authentication.
- `src/cloudSync.ts` — manual encrypted cloud backup and restore.
- `src/storage.ts` — encrypted local vault and local backup handling.
- `Cloudflare-worker/` — protected AI gateway.
- `supabase/schema.sql` — owner-protected cloud backup table.
- `.github/workflows/main.yml` — Android build workflow.

## Android build signing

The GitHub Actions workflow can build a first-install debug APK without extra secrets. To make later APK builds update an already-installed build, add the GitHub Actions secret `DEBUG_KEYSTORE_BASE64` containing a stable Android debug keystore encoded as base64. Keep it private and do not commit it. A store release needs a proper release key.

## Phase 5 — Social media integrations

The official social-platform workspace is available under **My Life → Tools → Social media**. It includes Meta and YouTube OAuth connection flows, encrypted server-side token storage (Cloudflare D1), local content drafts and planned times, basic platform analytics, and user-confirmed Facebook Page / Instagram photo / WhatsApp Business actions. Direct YouTube video upload and automatic scheduled publishing are not enabled. Complete the Cloudflare and provider setup in `docs_PHASE_5_SOCIAL_MEDIA_INTEGRATIONS.md` before enabling the feature.
