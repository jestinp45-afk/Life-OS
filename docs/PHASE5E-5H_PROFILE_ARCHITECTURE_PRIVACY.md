# Life-OS Phase 5E–H — Profile Architecture, Progressive Profiling, Privacy and Quality

## Patch order

Apply the **Phase 5A–D Guided Voice Onboarding** patch first. Apply this Phase 5E–H patch second, at the Life-OS project root. The ZIP contains incremental replacements only; it is not a standalone project archive.

## 5E — One profile and knowledge architecture

Phase 5E extends the existing encrypted local profile rather than creating another memory database.

The structured profile has:

- Core facts in `personalProfile.facts`.
- Specialist details in `personalProfile.agentProfiles`, keyed by existing agent IDs.
- Selection and consent records, including bounded consent history.
- Pending user-confirmation proposals.
- A bounded, value-free audit trail.
- Source, confirmation state, sensitivity, purpose, permitted specialist agents, permitted data groups, local Central Brain access, remote-use permission, retention, creation/update/review timestamps, and a per-fact revision.

Profile schema version 3 is normalised during the existing encrypted-vault load path. Existing profile data is retained and migrated; expired or session-only facts are excluded by normalisation. Integration-sourced facts default to pending and local-only unless a user confirmation process has explicitly confirmed them. The audit trail stores action metadata, not before/after fact values, and is capped at 200 events.

## 5F — Progressive profiling and conflict handling

- Confirmed facts are treated as already known by the guided onboarding question selector, preventing repeat questions.
- Stale confirmed facts are surfaced for review after 180 days. Reviewing updates the review timestamp without changing the saved value.
- Core facts can be corrected naturally using explicit statements such as “I moved to Chennai” or “My goals are …”.
- Specialist facts can be updated with an explicit command such as “Update my sleep schedule to 10:30 PM”. The parser maps to the existing agent/question field; it does not create a new agent.
- A new fact can be saved when no confirmed fact exists. A change to an existing confirmed fact becomes a proposal, not an overwrite.
- Proposals expire after 30 days. They carry a base fact revision and timestamp; an out-of-date or expired proposal is discarded rather than overwriting a more recent edit.
- Sensitive specialist updates require the corresponding current collection consent. Approval re-checks that consent before saving.
- Existing values remain authoritative until the user approves a proposed change.

The automatic natural-language parser is deliberately explicit and bounded. Other profile corrections remain available through the profile editor; it does not attempt to infer arbitrary fact changes from every conversation.

## 5G — Privacy, consent and account boundary

- Guided facts are local-only by default. Remote use is a separate per-fact permission.
- Remote context requires all applicable gates: an authenticated account matching the profile owner, global Personal sharing, confirmed fact status, Central Brain permission, an allowed specialist-agent scope, a permitted data-group scope, and the matching global data-group sharing setting.
- Sensitive health, finance and relationship facts additionally require current category consent. Granting collection consent does not grant remote processing consent. Denial/revocation immediately disables remote use for facts in that category while keeping their local values until the user deletes them.
- Integration-derived facts are pending by default and cannot grant themselves remote permission.
- Explicitly labelled password, passcode, OTP, token, card and government-ID values are blocked from structured profile storage and from the ordinary message-send path. This is a defensive pattern check, not a guarantee that every possible secret format can be recognised; users should never enter passwords, OTPs, tokens or banking credentials.
- Per-fact permissions can be reviewed and changed in Settings. The user can edit, review, delete and export the structured profile. The export is encrypted.
- Profile deletion removes guided facts, pending proposals and consent records and resets onboarding. It intentionally does not delete tasks, conversations, free-form memories or My Style preferences; those remain separate user-controlled data.
- The first authenticated account is associated with the local profile. A different signed-in account receives neither that profile nor saved personal memories in the online memory packet. Linking the local profile to another account requires an explicit confirmation in Settings.

**Account-isolation limitation:** Life-OS still uses one encrypted device-level vault. This patch prevents the structured profile and saved personal memories from crossing into a different authenticated account's online request, but it does not create separate local vaults or separate task/chat datasets for multiple people sharing one installation. Do not treat a shared device as a multi-user environment.

## 5H — Profile quality and completion checks

The Settings profile view reports:

- Confirmed facts and pending proposals/confirmations.
- Selected agent coverage.
- Skipped and unanswered onboarding questions.
- Facts due for review.
- Sensitive facts blocked by absent or revoked consent.
- Incomplete remote permission scopes.

The user can review stale details, resolve or discard pending proposals, revisit skipped questions, and continue normal conversation after pausing onboarding. Skipped and unanswered items remain visibly incomplete rather than being counted as completed.

## No paid AI dependency

This patch adds no paid AI API, hosted memory service, or new provider requirement. Account matching and profile permission filtering happen in the existing app request-construction path before the existing AI gateway receives context.

## Installation

1. Back up the current Life-OS project and encrypted data.
2. Confirm Phase 5A–D has already been applied.
3. Extract this ZIP into the Life-OS project root and allow the listed source/test replacements to overwrite their matching files.
4. Install the project's declared dependencies, then run `npm test` and `npm run build`.
5. Test profile migration using a copy of a backup first. Verify local-only defaults, consent revocation, account switching, export and deletion before enabling remote profile sharing.

No SQL/D1 schema migration is required by Phase 5E–H. The profile migration is part of the existing local encrypted-vault normalisation path.
