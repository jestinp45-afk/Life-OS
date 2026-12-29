# LIFE OS

LIFE OS is a local-first AI life-management application with a Central Brain and specialised agents for planning, study, health, finance, wellness, career, spiritual growth, documents and digital wellbeing.

## Combined Phase 1 + Phase 2 implementation

This source includes the Android background-runtime and voice-session lifecycle from Phase 1, plus the Central Brain's user-controlled memory and privacy boundaries from Phase 2.

### Install and run

```bash
npm install
npm test
npm run build
npm run dev
```

### Android build

```bash
npx cap add android   # only the first time
npx cap sync android
bash native/scripts/apply-android-native.sh
```

The GitHub Actions workflow builds a debug APK after tests and the web build complete.

### AI gateway deployment

Deploy `Cloudflare-worker/index.js` to the existing LIFE OS Cloudflare Worker. Configure the existing Supabase and AI provider environment values/secrets in Cloudflare. Do not place provider secrets in the client app.

### Privacy notes

- The local app vault is encrypted. Legacy memories without provenance are private and require confirmation.
- Only confirmed, explicitly shareable memories with remote-use consent can enter the AI request, and only when the Personal goals data group is enabled and the memory is relevant.
- Sensitive and private memories are excluded from online AI context.
- Conversation continuity is limited to turns explicitly shared at creation and still permitted by the enabled data groups.
- The gateway repeats the memory and history checks before forwarding context to the AI provider.

See `docs_PHASE_1_ANDROID_BACKGROUND_IMPLEMENTATION.md` and `docs_PHASE_2_CENTRAL_BRAIN_MEMORY.md` for implementation details and limitations.
