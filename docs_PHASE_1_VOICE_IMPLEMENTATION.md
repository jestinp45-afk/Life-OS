# Phase 1 — Conversational Voice Engine

## Implemented in this source package

- A user-started, foreground-only voice conversation mode in Central Brain.
- Continuous Web Speech API recognition while the session is active, with automatic restart after the browser ends a recognition segment.
- Interim and final speech result handling, speech-start / speech-end activity callbacks, and a configurable silence window for end-of-turn detection.
- Automatic submission of completed voice turns to the existing Central Brain pipeline; the user no longer needs to press Send for voice input.
- Automatic spoken playback of assistant replies during an active voice session.
- Playback interruption: detected incoming speech stops current text-to-speech playback.
- Script-based output language detection for Tamil, Malayalam and Hindi, with a fallback to the selected/device language.
- Preferred language selector (Auto detect, English, Malayalam, Hindi, Tamil) and adjustable speaking speed.
- Basic voice navigation commands for Home, My Life / Planner, Settings, Intelligence / Central Brain and Insights.
- Existing chat history remains the conversation history store and is still used by the current online context-sharing rules.
- The active voice session is stopped when the app is moved to the background and when the component is unmounted. There is no hidden/background microphone capture.

## Important platform limits

This is a browser/WebView-based Phase 1 implementation, not a dedicated WebRTC duplex audio service. Actual speech recognition availability, installed language packs, Tamil/Hindi/Malayalam accuracy, interruption latency and supported TTS voices depend on the Android WebView, operating system and installed speech services. Script-based language detection can select the correct spoken reply language after a transcript is returned, but it cannot guarantee recognition of an unknown language before the recognizer has understood it. Select the preferred language when automatic recognition is unreliable.

The current implementation uses the browser speech engine's speech activity events and silence timing for voice activity / turn detection. It does not provide provider-grade acoustic echo cancellation, barge-in guarantees or simultaneous full-duplex audio. Those require benchmarking and integrating a real-time WebRTC provider or a self-hosted ASR/TTS stack. No provider credentials or paid service have been assumed or added.

## Verification still required on a physical Android device

1. Test microphone permission and continuous recognition on the target Android WebView.
2. Test English, Malayalam, Tamil and Hindi recognition with the corresponding speech services installed.
3. Test interruption while TTS is playing, including speaker and Bluetooth headset routes.
4. Measure end-of-turn delay, reconnect behaviour, battery use and network-loss recovery.
5. Benchmark WebRTC and self-hosted candidates for quality, latency, language coverage, privacy and actual operating cost before selecting a production real-time provider.

## Privacy boundary

Microphone capture begins only after the user taps **Start voice conversation**. It ends when the user taps **End voice conversation** or Life-OS is moved to the background. Inactive sessions use the app's existing text and notification pathways; they do not listen through the microphone.
