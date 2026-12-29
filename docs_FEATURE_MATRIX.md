# Life-OS feature matrix

| Area | Implemented in this source | Requires external configuration / future integration |
|---|---|---|
| Home | Daily dashboard, priorities, progress and shortcuts | None for local summaries |
| Intelligence | Central Brain, 17 unique specialists, local reviews, bounded collaboration and approval-gated suggestions | Online generation requires Supabase Auth, the deployed Cloudflare Worker, an allowed email and provider secret |
| My Life – Plan | Tasks, routines, habits, deadlines, task preparation, conflict review, goal breakdown and approval-gated overdue rescheduling | Background execution while the app is closed and external calendar availability |
| My Life – Wellbeing | Check-ins, meals, medication reminders/taken history, skincare notes, activity, sleep duration/quality and hydration logs | Health Connect, wearables and medical-record imports |
| My Life – Growth | Study/career, finance, spiritual growth, personal wellbeing, research and document notes | Bank sync, live market feeds and full PDF/DOCX extraction |
| My Life – Tools | Savings calculator, finance checklist, private memo, social draft planner and skincare checklist | External account integrations |
| Insights | Daily, weekly, monthly and yearly metrics, progress bars, CSV export and browser/device print-to-PDF | Automated reports sent on a schedule and external analytics sources |
| Account / online mode | Email/password sign-in and registration, sign-out, session-gated online AI toggle | Supabase project URL/public anon key, email policy and Cloudflare Worker configuration |
| Backup / restore | Local AES-GCM encrypted JSON export/import; explicit encrypted cloud backup and restore | Apply `supabase/schema.sql`; manual backup avoids silent multi-device overwrite |
| Privacy / security | Encrypted local vault, encrypted cloud payload, per-category AI sharing, shareable-only memories, private journal/prayer/relationship exclusion, sensitive suggestions require approval | Biometric lock, device/session management and external security review |
| Appearance | Multi-colour gradient system, dark/light modes, desktop sidebar and five-item mobile navigation | None for core theme |

The primary navigation has exactly five destinations: Home, Intelligence, My Life, Insights and Settings. The My Life workspace groups its content into Plan, Wellbeing, Growth and Tools rather than creating extra primary destinations.
