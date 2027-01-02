# Phase 5A–D — Central Brain Guided Voice Onboarding

## Scope

This patch adds a consent-first, one-question-at-a-time user-profile interview to the existing Life-OS Central Brain. It uses the existing speech-recognition and text-to-speech path, existing encrypted local vault, and the existing 17 specialist-agent IDs. It does not add another memory database, a new agent, a paid AI API, or a background wake-word service.

## First-run experience

1. Life-OS opens with the normal time-appropriate greeting (or the configured greeting language).
2. Central Brain speaks an optional-onboarding consent prompt before the ordinary conversation composer is enabled.
3. The user chooses **Begin voice questions**, **Later**, or **No thanks**. The explicit button is the first-run consent action; Life-OS does not turn on the microphone merely because the app opened.
4. After **Begin voice questions**, Life-OS explains why microphone access is needed and requests Android microphone permission when needed.
5. Central Brain speaks one question, then listens for that answer. It does not advance until the current answer is received. A typed answer is available whenever speech input is denied, unavailable, or inconvenient.
6. After an answer, the next question is presented. The preferred-name answer is confirmed before it is saved as the display name. The preferred-language answer updates the speech input and output locale for subsequent questions.
7. When the selected questions are complete, Central Brain gives a short recap and enables the normal conversation.

The ordinary chat composer is guarded both in the UI and in the send handler while onboarding is awaiting consent or in progress. Pausing, deferring, or declining makes the ordinary assistant available.

## Questions and agent coverage

Core questions cover preferred name, preferred language, current location, current study or work, goals, daily responsibilities/routine, interests, and the Life-OS areas the user wants to personalise first.

The agent selector maps directly to these 17 existing IDs: `routine`, `study`, `career`, `health`, `medication`, `diet`, `sleep`, `wellness`, `skincare`, `activity`, `finance`, `relationships`, `spiritual`, `digital`, `market`, `documents`, and `privacy`. Only the areas selected by the user receive their agent-specific question. Selecting all areas does not bypass sensitive-data consent.

## Sensitive information

Health-related questions (including medication, diet, sleep, wellbeing, skincare and activity context), financial goals, and relationship/responsibility context each have separate consent gates. A clear **No** records a denial and prevents the related follow-up. A skipped consent does not count as approval. The questions do not request diagnoses, passwords, OTPs, payment-card details, bank login credentials, or authentication tokens. Life-OS does not infer sensitive attributes from ordinary answers.

## Voice and language behaviour

The guided flow supports English, Malayalam, Hindi and Tamil. It selects the corresponding speech-recognition locale (`en-IN`, `ml-IN`, `hi-IN`, `ta-IN`) and text-to-speech language (`en`, `ml`, `hi`, `ta`). Actual voice availability depends on the device's installed speech-recognition service and TTS language packs. If a language pack is missing, playback or recognition may fall back or be unavailable; the question remains available for typed input.

Microphone access is requested only after the user begins voice onboarding. When permission is denied, permanently denied, or unavailable, the question is still presented with a typed-answer route. Voice audio is not stored by this onboarding code; the recognised answer text and its source (`user_voice` or `user_text`) are stored as profile facts.

## Progress, interruption and returning users

The encrypted onboarding state records the current question, asked/completed/skipped question IDs, consent status and last optional follow-up time. Leaving the app during an interview preserves the current question and completed answers. On reopening, an in-progress interview is announced and can be resumed; the microphone is not silently activated on app launch.

A user can say or choose **Skip**, **Later**, or **Stop onboarding**. `Later` pauses and saves progress; `Stop onboarding` saves completed answers and releases the conversation. A skipped optional question may be offered as one returning-session follow-up, no more than once in 24 hours. Skipping that follow-up dismisses it rather than repeating it on every subsequent launch.

Existing installations with saved chat, memory, profile, or personal records are migrated to **deferred** rather than being forced into onboarding. Previously entered display name, goals, routine, interests, and manual weather city are reused as confirmed profile details so the same questions are not asked again. Such users can explicitly start the interview from the Home entry or Settings.

## Storage and sharing boundary

`personalProfile` and `onboarding` are fields in the existing `Data` object and therefore use the existing encrypted local vault and backup/restore path. The profile records each fact's value, source, confirmation state, sensitivity, consent key and update time. Existing profile facts are reused; no parallel memory store is introduced.

Guided profile facts stay local unless **Share with AI: Personal goals** is enabled. Sensitive agent facts additionally require the matching consent and the corresponding data-group permission (health, money, or personal). Pending facts are never included in Central Brain's remote memory packet. The user's existing per-category sharing settings remain in force. No AI provider or paid API was added.

Users can review and delete individual guided-profile facts or delete all guided-profile data under **Settings → Central Brain profile**. Editing the Settings profile name also updates the guided preferred-name fact.

## Integration and verification

Copy the files from this patch into the Life-OS project root, preserving the paths in the ZIP, and allow the files marked as replacements to overwrite their existing counterparts. Do not replace the encrypted vault or the user's data files.

After installing the project's dependencies, run:

```bash
npm test
npm run build
```

For Android verification, sync the Capacitor project and build/install the Android app using the repository's normal Android workflow. On a device, verify the microphone permission rationale, speech recognition, TTS language packs, app interruption/resume, typed fallback, and the four language selections.

## Known boundaries

- This patch does not implement an always-on “Hey Life-OS” wake word or background microphone capture. Voice listening begins only after the user explicitly starts a voice-answer session.
- The basic extra-fact extractor recognises a small set of clearly signposted English phrases (for example, “I live in …” or “I usually …”). Other answers are still saved against the question asked; there is no claim of multilingual semantic extraction beyond the device speech recogniser's transcript.
- Agent questions are progressive and user-selected, not a compulsory 17-agent interrogation. Optional sections may be skipped or left incomplete.
- A physical Android-device run is required to confirm actual installed Malayalam, Hindi and Tamil speech-engine availability.
