#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ANDROID="$ROOT/android"
APP="$ANDROID/app"
PKG="$APP/src/main/java/com/lifeos/app"
MANIFEST="$APP/src/main/AndroidManifest.xml"
GRADLE="$APP/build.gradle"
ACTIVITY="$PKG/MainActivity.java"
SOURCE="$ROOT/native/android/src/main/java/com/lifeos/app"

[[ -d "$ANDROID" ]] || { echo "Android project is missing. Run npx cap add android first." >&2; exit 1; }
[[ -f "$MANIFEST" && -f "$GRADLE" && -f "$ACTIVITY" ]] || { echo "Capacitor Android project is incomplete." >&2; exit 1; }
for file in NativeRuntimePlugin.java VoiceForegroundService.java BackgroundMaintenanceWorker.java AutonomySyncCrypto.java AutonomySyncWorker.java; do
  [[ -f "$SOURCE/$file" ]] || { echo "Missing native source: $SOURCE/$file" >&2; exit 1; }
done
mkdir -p "$PKG"
cp "$SOURCE/"*.java "$PKG/"

python3 - "$MANIFEST" "$GRADLE" "$ACTIVITY" <<'PY'
import pathlib, re, sys
manifest, gradle, activity = map(pathlib.Path, sys.argv[1:])
s = manifest.read_text(encoding="utf-8")
permissions = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.RECORD_AUDIO",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.SCHEDULE_EXACT_ALARM",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MICROPHONE",
    "android.permission.RECEIVE_BOOT_COMPLETED",
    "android.permission.PACKAGE_USAGE_STATS",
    "android.permission.health.READ_STEPS",
    "android.permission.health.READ_SLEEP",
    "android.permission.health.READ_EXERCISE",
    "android.permission.health.READ_HEART_RATE",
    "android.permission.health.READ_NUTRITION",
    "android.permission.health.READ_WEIGHT",
    "android.permission.health.READ_BLOOD_PRESSURE",
]
for permission in permissions:
    if permission not in s:
        s = s.replace("<application", f'    <uses-permission android:name="{permission}" />\n    <application', 1)
service = '''
        <service
            android:name="com.lifeos.app.VoiceForegroundService"
            android:exported="false"
            android:foregroundServiceType="microphone" />
'''
if "com.lifeos.app.VoiceForegroundService" not in s:
    s = s.replace("</application>", service + "    </application>")
else:
    # Keep the service private. It handles onTaskRemoved itself so it can
    # notify the plugin and stop the recognizer before the service exits.
    service_pattern = r'<service\b(?=[^>]*android:name="com\.lifeos\.app\.VoiceForegroundService")[^>]*>'
    match = re.search(service_pattern, s)
    if match:
        tag = match.group(0)
        if 'android:exported=' not in tag:
            tag = tag[:-1] + ' android:exported="false">'
        s = s[:match.start()] + tag + s[match.end():]
queries = '''
    <queries>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
        <intent><action android:name="androidx.health.ACTION_HEALTH_CONNECT_SETTINGS" /></intent>
        <package android:name="com.google.android.apps.healthdata" />
        <package android:name="com.google.android.healthconnect.controller" />
        <package android:name="com.android.healthconnect.controller" />
    </queries>
'''
if "android.speech.RecognitionService" not in s:
    s = s.replace("<application", queries + "\n    <application", 1)
# The encrypted Life-OS vault is the app's intended data store; do not add Android cloud backup.
s = re.sub(r'android:allowBackup="true"', 'android:allowBackup="false"', s)
if "android:allowBackup=" not in s:
    s = s.replace("<application", '<application android:allowBackup="false"', 1)
manifest.write_text(s, encoding="utf-8")

g = gradle.read_text(encoding="utf-8")
if "androidx.work:work-runtime" not in g:
    if re.search(r"dependencies\s*\{", g):
        g = re.sub(r"(dependencies\s*\{)", r'\1\n    implementation "androidx.work:work-runtime:2.9.1"', g, count=1)
    else:
        raise SystemExit("Could not find app dependencies block in build.gradle")
gradle.write_text(g, encoding="utf-8")

a = activity.read_text(encoding="utf-8")
if "import com.lifeos.app.NativeRuntimePlugin;" not in a:
    a = a.replace("import com.getcapacitor.BridgeActivity;", "import com.getcapacitor.BridgeActivity;\nimport com.lifeos.app.NativeRuntimePlugin;")
if "registerPlugin(NativeRuntimePlugin.class)" not in a:
    if "public class MainActivity extends BridgeActivity {" not in a:
        raise SystemExit("MainActivity class declaration not found; native plugin could not be registered")
    a = a.replace(
        "public class MainActivity extends BridgeActivity {",
        "public class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(NativeRuntimePlugin.class);\n        super.onCreate(savedInstanceState);\n    }"
    )
activity.write_text(a, encoding="utf-8")
PY

# Fail the build early if the plugin is copied but not registered or the manifest is missing declarations.
grep -q 'registerPlugin(NativeRuntimePlugin.class)' "$ACTIVITY"
grep -q 'android.permission.RECORD_AUDIO' "$MANIFEST"
grep -q 'android.permission.ACCESS_COARSE_LOCATION' "$MANIFEST"
grep -q 'android.permission.POST_NOTIFICATIONS' "$MANIFEST"
grep -q 'android.permission.PACKAGE_USAGE_STATS' "$MANIFEST"
grep -q 'android.permission.health.READ_STEPS' "$MANIFEST"
grep -q 'android.permission.SCHEDULE_EXACT_ALARM' "$MANIFEST"
grep -q 'VoiceForegroundService' "$MANIFEST"
echo "Life-OS Android native runtime copied, registered and manifest-checked."
