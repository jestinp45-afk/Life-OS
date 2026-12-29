# LIFE OS — Phase 4: Autonomous Life Management

## Delivered in this source package

Phase 4 adds a dedicated **My Life → Manage → Life management** workspace. It provides a permission-classified action queue, approval-gated execution, an encrypted-vault-backed action history, and undo for supported local changes.

### Supported local operations

- Create a local task (autonomous eligibility; still requires the user to initiate or trigger the action in this release).
- Mark a task complete (restricted; approval required).
- Create an assignment or study item (restricted; approval required).
- Mark a study item complete (restricted; approval required).
- Create a goal (restricted; approval required).
- Update goal progress (restricted; approval required).

The existing Study & Career, Health, Finance, Personal, Relationships and Spiritual screens remain the record-management surfaces. Phase 4's action engine adds a governed execution path for the supported operations; it does not silently rewrite those records.

## Permission model

- **Autonomous:** Low-risk, reversible local task creation.
- **Restricted:** Changes to completion state, goal creation or goal progress require explicit approval.
- **Prohibited:** Payments, medication changes/dosage changes, trades and destructive external actions are blocked. Unknown operations are blocked by default.

Every executed action receives a history entry. Undo restores the prior task/study/goal state for supported operations. Action requests and history are stored inside the existing encrypted local data vault; no new backend token or external account permission is introduced.

## Safety and scope limits

- The dashboard does not connect to banks, health providers, messaging accounts or social platforms.
- It does not make payments, change medication, diagnose, prescribe, trade, publish, send messages or delete external content.
- “Autonomous” describes an operation's permitted risk class, not permission to run without a user-configured trigger. This first release executes a prepared task only after the user presses Execute.
- Health and finance records remain user-entered. The system does not infer medical or financial instructions from them.
- External integrations, background execution policies and richer agent-driven action planning require later phases and separate authorisation.

## Files added or changed

- `src/autonomy.ts` — action classification, proposals, execution and undo.
- `src/AutonomousManagement.tsx` — management dashboard, approvals and action history.
- `src/types.ts` and `src/data.ts` — persisted action request/history collections.
- `src/App.tsx` and `src/styles.css` — navigation and workspace UI.
- `tests/core.test.ts` — permission, execution, approval and undo tests.

## Verification

Run `npm install`, `npm test` and `npm run build` in the repository. Test the action queue on Android after a successful web build. No action should be described as completed until the local state update succeeds.
