# Phase 5 – Controlled Agent Collaboration

## Architecture

The Central Brain is the sole coordinator. It selects relevant specialists, provides each specialist only its permitted data-group scope, collects bounded recommendations, resolves cross-domain tensions, and presents one combined response. The 17 existing agent identities and responsibilities remain unchanged.

Specialists are read-only advisors in this phase. There is no direct agent-to-agent invocation, messaging, shared memory, or write access. A specialist proposal is a recommendation, not an action. Any suggested app action continues to use the existing user approval flow.

## Implementation

- `src/agents/collaboration.ts` defines the collaboration contract, access policy, specialist proposal generation and Central Brain coordinator.
- `src/agents/online.ts` attaches the permission-filtered coordination result to the authenticated Central Brain request for cross-domain prompts. Cross-domain prompts are not routed to one specialist.
- `src/App.tsx` exposes the same collaboration review in offline mode.
- `Cloudflare-worker/index.js` instructs the model to treat the supplied specialist proposals as read-only advice and forbids invented agent-to-agent calls or completed actions.
- `tests/core.test.ts` covers coordinator authority, permission boundaries, read-only behavior and private-note exclusion.

## Governance and limitations

- Existing `settings.share` switches remain authoritative. Disabled groups are not passed into the collaboration coordinator.
- Journal entries, private prayer notes, passwords and relationship reflections are excluded.
- Privacy Agent has no personal data-group access.
- Health, medication and finance proposals are informational only; they cannot trigger clinical or financial actions.
- Conflict resolution is a deterministic coordinator summary, not autonomous negotiation between agents.
- Proposals are rules-based summaries, not independent model executions. This keeps the workflow predictable, auditable and compatible with the current free/low-cost architecture.
- No records are modified by collaboration generation.

## Validation

Run `npm test` and `npm run build` from the repository root after installing dependencies. The Worker syntax can be checked with `node --check Cloudflare-worker/index.js`. Live model behavior requires deploying the updated Worker and configuring the existing environment variables.

## Specialist permission matrix

| Specialist | Permitted data groups |
|---|---|
| Routine & Planner | Tasks |
| Health & Fitness | Health |
| Medication Reminder | Health |
| Diet & Nutrition | Health |
| Sleep | Health |
| Mental Wellness | Health |
| Finance & Budget | Money |
| Study & Assignments | Study, Tasks |
| Career & Skills | Study, Personal |
| Spiritual Growth | Personal (goal/reading metadata only) |
| Relationships | Personal, Tasks (private reflections excluded) |
| Skin Care | Health |
| Daily Activities Coach | Health, Tasks |
| Market Research | Money |
| Digital Wellbeing | Tasks |
| Document Intelligence | Documents |
| Privacy & Security | No personal data groups |

The registry remains the source of truth for each specialist's description, safety boundary, source list and data-group permissions. The collaboration module derives its access map from that registry instead of maintaining a second independently editable permission list.
