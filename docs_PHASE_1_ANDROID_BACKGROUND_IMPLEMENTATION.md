# Phase 1 — Android voice, background work and recovery

## Added implementation

- `nativeRuntime` Capacitor bridge for Android foreground voice sessions, WorkManager scheduling and network-state queries.
- Native Android microphone foreground service with an ongoing low-importance notification and an app-launch content intent.
- Explicit microphone permission request before starting the service.
- `START_NOT_STICKY` service policy: Android/process recovery never silently reopens microphone access. The user must start a new session.
- WorkManager unique periodic maintenance job, constrained to connected network and non-low-battery conditions. WorkManager persists its schedule across reboot.
- Android manifest permissions and service registration are applied during CI after `cap add android` and `cap sync android`.
- Reminder notification channel, stable task IDs and task/medication navigation metadata.
- App-level online/offline events without continuous polling.

## Important implementation boundary

The foreground service is a session-lifecycle and notification owner. Speech capture/transcription remains provided by the existing Web Speech API in the Android WebView. The service does not independently record or upload audio. Background WebView speech recognition availability varies by Android version, WebView and recognition provider; the notification does not guarantee that transcription continues after the OS suspends the WebView.

The WorkManager worker currently performs a lightweight local maintenance health marker. It does not yet flush a durable authenticated offline-operation queue or synchronize personal records. No bearer token or private payload is persisted in WorkManager input. This is intentional until an authenticated, idempotent queue contract is defined.

Exact reminder timing remains handled by Capacitor Local Notifications. WorkManager is not an exact-alarm replacement and can be delayed by Android battery policies. The Local Notifications plugin's reboot receiver and OEM-specific behaviour must be tested on devices.

## Apply to generated Android project

The repository generates the Android project in CI. After `npx cap add android` and `npx cap sync android`, run:

```bash
bash native/scripts/apply-android-native.sh
```

The script copies native Java sources, adds manifest permissions/service declaration, adds the WorkManager dependency and registers `NativeRuntimePlugin` in `MainActivity`.

## Validation still required

- Build on GitHub Actions with the real Android Gradle toolchain.
- Test microphone denial, one-time permission, permanent denial and revocation in Android Settings.
- Test start/end, screen lock, app minimisation, task dismissal and process kill on physical devices.
- Test Android 13 notification permission and Android 14+ microphone foreground-service restrictions.
- Test reminder delivery and reboot restoration on multiple OEMs, including battery-restricted devices.
- Test exact notification taps and native service notification tap.
- Validate actual speech recognition behaviour while backgrounded; this cannot be proven by TypeScript unit tests.
