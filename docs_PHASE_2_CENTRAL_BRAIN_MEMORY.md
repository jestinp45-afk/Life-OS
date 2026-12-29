# LIFE OS — Phase 2: Central Brain and User-Controlled Memory

## What Phase 2 adds

- Structured memory metadata: origin, certainty, sensitivity, purpose and confirmation time.
- A safe legacy migration rule: records without provenance are imported as **needs confirmation**, remain private, and cannot be sent to online AI.
- Explicit separation of user-confirmed information, inferred patterns and unknown information.
- Relevance-ranked memory retrieval for the Central Brain.
- Share-scope enforcement: private memories remain local-only; shareable memories are eligible only when Personal goals sharing is enabled.
- Sensitive memories and memories awaiting confirmation are excluded from online context.
- Purpose-scoped memories are sent only when the current request contains a matching purpose term; empty or unmatched purposes are withheld.
- Conversation continuity is limited to the last eight turns that were explicitly marked as shared when created and whose data groups remain enabled for the current agent.
- A second privacy filter at the Cloudflare gateway drops private, sensitive and unconfirmed free-form memory records, and rejects history without explicit sharing metadata.
- The Central Brain is instructed to distinguish facts, inferences and unknowns, and to ask rather than guess when a relevant detail is missing.
- Memory UI labels whether information was stated by the user, suggested and confirmed, imported, inferred, or needs confirmation.
- Existing local encrypted vault, chat history, feedback, specialist routing, and user-approved action flow are preserved.

## Phase 1 + Phase 2 combined patch

This combined patch includes all Phase 1 Android runtime files and all Phase 2 memory/privacy changes. Extract it over the root of the existing `Life-OS-main` project, allowing the included files to replace their matching paths. Do not extract it into a nested `Life-OS-main/Life-OS-main` directory.

### Android setup

After installing dependencies, run:

```bash
npx cap add android
npx cap sync android
bash native/scripts/apply-android-native.sh
```

If the Android platform already exists, skip `npx cap add android` and run the sync and apply commands. The GitHub Actions workflow performs these steps and builds a debug APK.

### Deploy the AI gateway update

Deploy the included `Cloudflare-worker/index.js` to the existing LIFE OS Cloudflare Worker. The app-side memory filter alone is not sufficient; the gateway-side filter is part of the privacy boundary.

## Privacy behaviour

1. Private memories are never included in remote AI requests.
2. Sensitive memories are local-only.
3. Shareable memories are included only when Personal goals sharing is enabled, remote use was explicitly allowed, the memory is confirmed, and it is relevant to the current request.
4. A memory with a stated purpose is withheld unless the current request matches that purpose.
5. Conversation history is reused remotely only when each message was explicitly shared at creation and all associated data groups remain enabled for the current agent.
6. Legacy memories without provenance are private and need confirmation; they are not silently treated as confirmed facts.
7. The gateway independently removes memory text lacking explicit shareable scope and remote-use consent.
8. The assistant must distinguish known facts, inferred patterns and unknown information.

## Phase 1 limitations retained

- The Android foreground service manages a visible voice-session lifecycle; Web Speech API still performs recognition. Android may suspend WebView speech recognition when the app is backgrounded. This is not a native always-on transcription service.
- WorkManager performs a constrained periodic maintenance/health marker task. It is not a background authenticated data-sync queue.
- A real Android Gradle build and device-level microphone/background testing must be completed in GitHub Actions or on an Android device before release.

## Verification status

- Cloudflare Worker JavaScript passed `node --check`.
- Android native apply script passed `bash -n`.
- The combined GitHub Actions workflow runs `npm install`, `npm test`, `npm run build`, Capacitor Android sync, native patch application and Gradle debug APK assembly.
- Local dependency installation timed out in this environment, so a full TypeScript/Vitest/Gradle build could not be completed here. Do not treat this patch as production-certified until the GitHub Actions run and device tests pass.
