# Phase 6 — Central Brain Orchestration

## Purpose
Phase 6 builds on Phases 1–5. It turns the existing Central Brain collaboration output and Phase 4 proactive signals into one prioritised, cross-domain review. The 17 specialists remain specialised and read-only; the Central Brain remains the only coordinator.

## Implemented
- `src/agents/orchestration.ts`: combines Phase 5 bounded specialist proposals with Phase 4 proactive signals and existing task/study commitments.
- Priority review across a seven-day horizon, with a bounded selected list and a deferred list.
- Conflict summary carries forward specialist conflicts and schedule-collision signals.
- Explicit safeguards, data-group filtering, and approval-required metadata on every item.
- Offline Central Brain requests recognise orchestration / prioritisation prompts and produce a readable plan.
- Online requests attach `centralOrchestration` context for the Worker model to explain, without granting execution rights.
- Cloudflare Worker prompt explicitly forbids claiming that changes were saved or moving deadlines.
- Tests cover coordinator ownership, approval gating, disabled-group isolation, and no mutation.

## Governance
- No agent-to-agent calls, messages, shared memory, or delegation.
- No task creation, rescheduling, completion, deletion, financial transaction, or medication action occurs during orchestration.
- Only user-enabled data groups are considered. Private journals, prayer notes, passwords, and raw relationship reflections remain excluded.
- Suggestions require the app's existing explicit approval flow before any supported action is saved.

## Limitations
- This is deterministic, local-first decision support, not a trained predictive model.
- Prioritisation is heuristic; it does not know actual calendar availability, travel time, or task duration unless those are recorded.
- The seven-day view does not create calendar events or notifications.
- Online model quality and external API availability depend on the user's Worker configuration and credentials.
