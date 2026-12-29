# LIFE OS — Phase 3: Proactive Intelligence

## Delivered in this phase

- A local-first proactive assistant dashboard in Central Brain.
- Guided morning check-ins, evening reviews and weekly life reviews.
- Scheduled Android local notifications for each check-in.
- Configurable morning and evening times, weekly day and weekly time.
- Tapping a proactive notification opens Central Brain and starts the corresponding guided conversation.
- Check-in history is stored in the encrypted local LIFE OS dataset.
- The guided prompts use recorded tasks, study items and goals; they distinguish recorded facts from missing information and request approval before changing records.
- Proactive notifications can be paused independently of ordinary task and medication reminders.

## Privacy and operation

- No microphone is activated by a scheduled notification.
- Voice remains limited to an explicitly active foreground voice session.
- Scheduled prompts are Android notifications; they do not silently record or run continuous background conversations.
- Proactive summaries are generated from the local data currently available to the app.
- Notifications require Android notification permission and may be affected by device battery restrictions or OEM policies.
- The app must be opened at least once after changing settings so the local notification schedule can be refreshed.

## Current boundaries

- This phase implements scheduled proactive check-ins and contextual prompts, not a cloud push service or an always-running background AI agent.
- The app does not independently send messages, modify schedules, or make commitments. Suggested changes still require user approval.
- Weekly patterns are based on available local records; missing records are not treated as evidence that an activity did not happen.

## Verification

The Phase 3 test suite covers prompt generation, dashboard counts, notification scheduling and the disabled setting. Run `npm test` and `npm run build`, then test notification permissions and tap-through behaviour on a physical Android device.
