#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ANDROID="$ROOT/android"
APP="$ANDROID/app"
PKG="$APP/src/main/java/com/lifeos/app"
mkdir -p "$PKG"
cp "$ROOT/native/android/src/main/java/com/lifeos/app/"*.java "$PKG/"
python3 - "$APP/src/main/AndroidManifest.xml" "$APP/build.gradle" "$APP/src/main/java/com/lifeos/app/MainActivity.java" <<'PY'
import pathlib, sys, re
manifest, gradle, activity = map(pathlib.Path, sys.argv[1:])
s=manifest.read_text()
permissions='''\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n'''
if 'android.permission.FOREGROUND_SERVICE_MICROPHONE' not in s:
    s=s.replace('<application', permissions+'\n    <application', 1)
services='''\n        <service android:name="com.lifeos.app.VoiceForegroundService" android:exported="false" android:foregroundServiceType="microphone" />
'''
if 'VoiceForegroundService' not in s:
    s=s.replace('</application>', services+'    </application>')
manifest.write_text(s)
g=gradle.read_text()
if 'androidx.work:work-runtime' not in g:
    g=re.sub(r'dependencies\s*\{', lambda m:m.group(0)+'\n    implementation "androidx.work:work-runtime:2.9.1"\n', g, count=1)
gradle.write_text(g)
a=activity.read_text()
if 'NativeRuntimePlugin' not in a:
    a=a.replace('import com.getcapacitor.BridgeActivity;', 'import com.getcapacitor.BridgeActivity;\nimport com.lifeos.app.NativeRuntimePlugin;')
    a=a.replace('public class MainActivity extends BridgeActivity {', 'public class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(NativeRuntimePlugin.class);\n        super.onCreate(savedInstanceState);\n    }')
activity.write_text(a)
PY
