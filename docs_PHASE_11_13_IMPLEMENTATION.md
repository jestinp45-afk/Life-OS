# Automation, wellbeing and insights implementation notes

The local-first Life-OS workspace integrates task automation, health/lifestyle records and an analytics dashboard. These tools are presented inside the five-destination app navigation; development stage labels are not shown in the interface. The Central Brain remains the only cross-agent coordinator.

## Automation and smart actions
- Deterministic natural-language task preparation for common dates, times, areas and priority terms.
- Duplicate and same-slot conflict warnings before task creation, with explicit override available to the user.
- Goal decomposition into three starter tasks that remain reviewable before being added.
- Notes/document text extraction from pasted text and small TXT, Markdown or CSV files.
- Conditional overdue-task review suggestions, rule enable/disable controls, approval/dismissal, history and undo for rescheduled items.
- User confirmation before rescheduling. No action is silently executed.

The current local rule engine supports overdue review as its implemented trigger. It does not claim arbitrary external workflows, device-calendar availability, or background execution while the app is fully closed. Cross-domain recommendations continue through Central Brain collaboration and require user approval.

## Health, fitness and lifestyle
- Activity sessions, minutes, dates and notes.
- Sleep duration and optional self-reported quality, with one latest detailed sleep record preferred per date over legacy check-in sleep values.
- Hydration records and summaries.
- Existing meal, medication schedule/taken history, health check-ins and skincare records remain in the canonical My Life wellbeing area.
- Medication records are logs/reminders only; the app does not change prescribed dosage or treatment.

Health Connect, wearable/device sensor ingestion, external medical-record imports, refill-provider connections, nutrition databases/macronutrient calculations and background health sync are not connected in this release. Health summaries use only entered records and are not medical assessments.

## Analytics and life dashboard
- Daily, weekly, monthly and yearly summaries of task, study, activity, sleep, hydration, meal, medication, finance and goal records.
- Activity calendar heatmap and progress trend bars derived from stored entries.
- CSV export and print-to-PDF through the device/browser print dialog.
- Legacy daily check-in sleep values are used only where a detailed sleep record is not present for that date; duplicate same-day detailed records are not counted multiple times.
- No predictive score or projection is displayed when the recorded data does not support it.

## Account, online access and reliability
- Email/password Supabase account registration and sign-in, sign-out, and explicit online-AI opt-in. Google OAuth is not exposed.
- Central Brain sends authenticated requests to the Cloudflare Worker only when a valid session, configured worker URL and user-enabled online mode are all present.
- Private and legacy unscoped memories are excluded from remote context. Journal, prayer and relationship reflections are not included by the online context builder. Local fallback replies are not marked as remotely shareable history.
- Local vault remains AES-GCM encrypted. Local JSON backup/restore remains available. Cloud backup/restore manually uploads/downloads an encrypted snapshot and uses owner-only Supabase row-level security.
- Signing out disables online AI; local features and local records remain available.

## Required deployment configuration
- Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_AI_WORKER_URL` in the frontend build environment.
- Configure the Cloudflare Worker provider secret, allowed account email and allowed origins.
- Apply `supabase/schema.sql` before using encrypted cloud backup.
- Build and test a real Android package after setting the frontend environment values.

## Validation and limitations
- TypeScript/TSX parsing and strict project-source checking with temporary ambient declarations passed.
- Local logic checks cover navigation/agent uniqueness, task parsing, conflicts, goal decomposition, approval scheduling, sleep deduplication, health summaries and analytics exports.
- Cloudflare Worker JavaScript syntax check passed.
- Full `npm run build` and Vitest could not be completed in the implementation environment because the npm install timed out and project dependencies were unavailable. The temporary-stub check does not replace the actual production build.
- Cloud backup is manual, not live multi-device synchronisation. Health Connect, wearables, medical-record imports, biometric lock, device/session management, full PDF/DOCX extraction, external calendar/mail integrations and scheduled background automation are not connected by this source change.
