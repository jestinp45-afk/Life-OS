package com.lifeos.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.audiofx.AcousticEchoCanceler;
import android.media.audiofx.AutomaticGainControl;
import android.media.audiofx.NoiseSuppressor;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.BackoffPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "NativeRuntime", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION }),
    @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class NativeRuntimePlugin extends Plugin {
    private static final String PREFS = "life_os_permission_state";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer speechRecognizer;
    private boolean speechRecognitionActive = false;
    private String speechLanguage = "en-IN";
    private long lastSpeechRmsEventAt = 0L;
    private BroadcastReceiver voiceSessionReceiver;

    @Override
    public void load() {
        super.load();
        voiceSessionReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                mainHandler.post(() -> {
                    speechRecognitionActive = false;
                    stopRecognizerInternal();
                    if (intent != null && VoiceForegroundService.ACTION_APP_SESSION_PAUSED.equals(intent.getAction())) {
                        notifyListeners("voiceSessionPaused", new JSObject().put("reason", "Voice was paused from the Android foreground notification."));
                    } else {
                        notifyListeners("voiceSessionStopped", new JSObject().put("reason", "The Android voice session was ended from its foreground notification or because the app task was removed."));
                    }
                });
            }
        };
        try {
            IntentFilter filter = new IntentFilter();
            filter.addAction(VoiceForegroundService.ACTION_APP_SESSION_STOPPED);
            filter.addAction(VoiceForegroundService.ACTION_APP_SESSION_PAUSED);
            ContextCompat.registerReceiver(getContext(), voiceSessionReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (Exception ignored) { voiceSessionReceiver = null; }
    }

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        String permission = call.getString("permission", "");
        PermissionInfo info = permissionInfo(permission);
        resolvePermission(call, info);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        String permission = call.getString("permission", "");
        PermissionInfo info = permissionInfo(permission);
        if ("usage-stats".equals(permission)) {
            try {
                getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("requested_usage-stats", true).apply();
                Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                resolvePermission(call, new PermissionInfo(null, hasUsageStatsAccess() ? "granted" : "denied", true,
                    "Android Usage Access settings opened. Enable Life-OS, return to the app and refresh. Access is used only to calculate app-usage duration and frequency."));
            } catch (Exception error) { call.reject("Could not open Android Usage Access settings.", error); }
            return;
        }
        if ("health-connect".equals(permission)) {
            try {
                getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("requested_health-connect", true).apply();
                if (!isHealthConnectAvailable()) {
                    call.resolve(permissionResult(new PermissionInfo(null, "unavailable", false, "Health Connect is not installed or available on this device. Install or enable Android Health Connect, then refresh.")));
                    return;
                }
                Intent intent = new Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS");
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                    intent = getContext().getPackageManager().getLaunchIntentForPackage("com.google.android.apps.healthdata");
                    if (intent == null) {
                        call.resolve(permissionResult(new PermissionInfo(null, "unavailable", false, "Health Connect is installed but its settings activity could not be opened on this Android version.")));
                        return;
                    }
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                }
                getContext().startActivity(intent);
                resolvePermission(call, new PermissionInfo(null, "available", true,
                    "Health Connect settings opened. Use App permissions / Manage access to choose data categories for Life-OS. Phase 1 provides the settings handoff; the Phase 2 SDK adapter will request and inspect each category grant."));
            } catch (Exception error) { call.reject("Could not open Health Connect permissions.", error); }
            return;
        }
        if (info.alias == null) { resolvePermission(call, info); return; }
        if ("granted".equals(info.status)) { resolvePermission(call, info); return; }
        SharedPreferences preferences = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int attempts = preferences.getInt("request_count_" + permission, preferences.getBoolean("requested_" + permission, false) ? 1 : 0);
        preferences.edit().putBoolean("requested_" + permission, true).putInt("request_count_" + permission, attempts + 1).apply();
        requestPermissionForAlias(info.alias, call, "permissionRequestResult");
    }

    @PermissionCallback
    private void permissionRequestResult(PluginCall call) {
        String permission = call.getString("permission", "");
        resolvePermission(call, permissionInfo(permission));
    }

    private static class PermissionInfo {
        String alias;
        String status;
        boolean canAskAgain;
        String explanation;
        PermissionInfo(String alias, String status, boolean canAskAgain, String explanation) {
            this.alias = alias; this.status = status; this.canAskAgain = canAskAgain; this.explanation = explanation;
        }
    }

    private boolean hasUsageStatsAccess() {
        try {
            AppOpsManager appOps = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
            return appOps != null && appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName()) == AppOpsManager.MODE_ALLOWED;
        } catch (Exception ignored) { return false; }
    }

    private boolean isHealthConnectAvailable() {
        PackageManager pm = getContext().getPackageManager();
        try { pm.getApplicationInfo("com.google.android.apps.healthdata", 0); return true; }
        catch (PackageManager.NameNotFoundException ignored) { }
        try { pm.getApplicationInfo("com.android.healthconnect.controller", 0); return true; }
        catch (PackageManager.NameNotFoundException ignored) { }
        return pm.resolveActivity(new Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS"), PackageManager.MATCH_DEFAULT_ONLY) != null;
    }

    private JSObject permissionResult(PermissionInfo info) {
        JSObject result = new JSObject();
        result.put("status", info.status);
        result.put("canAskAgain", info.canAskAgain);
        result.put("explanation", info.explanation);
        return result;
    }

    private PermissionInfo permissionInfo(String permission) {
        if ("usage-stats".equals(permission)) {
            boolean granted = hasUsageStatsAccess();
            boolean requested = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("requested_usage-stats", false);
            return new PermissionInfo(null, granted ? "granted" : requested ? "denied" : "not-requested", true,
                granted ? "Usage Access is enabled. Life-OS can read app foreground-duration summaries; it does not read screen contents or notification contents." : "Usage Access is a special Android setting. Enable Life-OS under Settings → Usage Access, then return and refresh.");
        }
        if ("health-connect".equals(permission)) {
            boolean available = isHealthConnectAvailable();
            boolean requested = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("requested_health-connect", false);
            return new PermissionInfo(null, !available ? "unavailable" : requested ? "available" : "not-requested", available,
                available ? "Health Connect is available. Data-category grants must be checked through the Health Connect SDK before records can be read; use Manage access to open its permission screen." : "Health Connect provider is not available on this device.");
        }
        if (!"microphone".equals(permission) && !"location".equals(permission) && !"notifications".equals(permission)) {
            return new PermissionInfo(null, "unavailable", false, "This Android permission is not supported by this build.");
        }
        if ("notifications".equals(permission)) {
            boolean enabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
            NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager != null) {
                NotificationChannel channel = manager.getNotificationChannel("life_os_reminders");
                if (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) enabled = false;
            }
            if (Build.VERSION.SDK_INT < 33) return new PermissionInfo(null, enabled ? "granted" : "denied", false, enabled ? "Android notification access is enabled. Reminder delivery can still be affected by battery settings." : "Android notifications or the Life-OS reminder channel are disabled. Open app notification settings to enable them.");
            boolean runtimeGranted = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
            if (runtimeGranted && !enabled) return new PermissionInfo(null, "denied", false, "Android notification access or the Life-OS reminder channel is disabled in app settings.");
            return permissionState(permission, "notifications", Manifest.permission.POST_NOTIFICATIONS, runtimeGranted && enabled, "Notifications are needed for scheduled reminders.");
        }
        if ("microphone".equals(permission)) {
            boolean granted = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            return permissionState(permission, "microphone", Manifest.permission.RECORD_AUDIO, granted, "Microphone access is used only for voice conversations that you enable.");
        }
        boolean fine = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        return permissionState(permission, "location", Manifest.permission.ACCESS_FINE_LOCATION, fine || coarse, "Location is used only when you request automatic local weather. Manual city weather is available without it.");
    }

    private PermissionInfo permissionState(String key, String alias, String manifestPermission, boolean granted, String purpose) {
        if (granted) return new PermissionInfo(alias, "granted", true, purpose);
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int attempts = prefs.getInt("request_count_" + key, prefs.getBoolean("requested_" + key, false) ? 1 : 0);
        boolean rationale = false;
        if (Build.VERSION.SDK_INT >= 23 && getActivity() != null) {
            if ("location".equals(key)) {
                rationale = androidx.core.app.ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.ACCESS_COARSE_LOCATION)
                    || androidx.core.app.ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.ACCESS_FINE_LOCATION);
            } else {
                rationale = androidx.core.app.ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), manifestPermission);
            }
        }
        // Android does not reliably expose a first-time "Don't ask again" choice.
        // A single denial remains retryable; repeated denial without rationale is treated as settings-only.
        if (attempts >= 2 && !rationale) return new PermissionInfo(alias, "permanently-denied", false, purpose + " Android no longer offers the permission prompt; open app settings to allow it.");
        return new PermissionInfo(alias, attempts > 0 ? "denied" : "not-requested", true, purpose + (attempts > 0 ? " You can retry the Android permission prompt." : ""));
    }

    private void resolvePermission(PluginCall call, PermissionInfo info) {
        call.resolve(permissionResult(info));
    }

    @PluginMethod
    public void getDigitalWellbeingUsage(PluginCall call) {
        if (!hasUsageStatsAccess()) {
            call.reject("Usage Access is not granted. Enable Life-OS in Android Settings → Usage Access first.");
            return;
        }
        int days = Math.max(1, Math.min(30, call.getInt("days", 7)));
        long end = System.currentTimeMillis();
        long start = end - TimeUnit.DAYS.toMillis(days);
        UsageStatsManager manager = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        if (manager == null) { call.reject("Android UsageStatsManager is unavailable."); return; }
        try {
            List<UsageStats> stats = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, end);
            java.util.Map<String, long[]> totals = new java.util.HashMap<>();
            if (stats != null) for (UsageStats row : stats) {
                String packageName = row.getPackageName();
                if (packageName == null || packageName.equals(getContext().getPackageName())) continue;
                long[] value = totals.computeIfAbsent(packageName, key -> new long[2]);
                value[0] += Math.max(0L, row.getTotalTimeInForeground());
                value[1] = Math.max(value[1], row.getLastTimeUsed());
            }
            List<java.util.Map.Entry<String, long[]>> sorted = new ArrayList<>(totals.entrySet());
            sorted.sort((a, b) -> Long.compare(b.getValue()[0], a.getValue()[0]));
            JSArray apps = new JSArray();
            long totalForeground = 0L;
            int included = 0;
            PackageManager pm = getContext().getPackageManager();
            for (java.util.Map.Entry<String, long[]> entry : sorted) {
                long foreground = entry.getValue()[0];
                if (foreground <= 0 || included >= 50) continue;
                totalForeground += foreground;
                String label = entry.getKey();
                try {
                    android.content.pm.ApplicationInfo app = pm.getApplicationInfo(entry.getKey(), 0);
                    label = String.valueOf(pm.getApplicationLabel(app));
                } catch (PackageManager.NameNotFoundException ignored) { }
                JSObject app = new JSObject();
                app.put("packageName", entry.getKey());
                app.put("appName", label);
                app.put("foregroundMs", foreground);
                app.put("lastUsedAt", entry.getValue()[1]);
                apps.put(app);
                included++;
            }
            JSObject result = new JSObject();
            result.put("days", days);
            result.put("periodStart", start);
            result.put("periodEnd", end);
            result.put("totalForegroundMs", totalForeground);
            result.put("apps", apps);
            result.put("appCount", included);
            result.put("source", "Android UsageStatsManager");
            result.put("limitations", "Foreground duration summaries only. Android may aggregate or omit some usage records; screen contents, keystrokes and notification contents are not collected.");
            call.resolve(result);
        } catch (SecurityException error) {
            call.reject("Android denied UsageStatsManager access. Recheck Usage Access settings.", error);
        } catch (Exception error) {
            call.reject("Could not read Android app-usage summaries.", error);
        }
    }

    @PluginMethod
    public void getVoiceAudioCapabilities(PluginCall call) {
        boolean aec = false;
        boolean noiseSuppressor = false;
        boolean agc = false;
        try { aec = AcousticEchoCanceler.isAvailable(); } catch (Throwable ignored) { }
        try { noiseSuppressor = NoiseSuppressor.isAvailable(); } catch (Throwable ignored) { }
        try { agc = AutomaticGainControl.isAvailable(); } catch (Throwable ignored) { }
        JSObject result = new JSObject();
        result.put("platform", "android");
        result.put("recognizerAvailable", SpeechRecognizer.isRecognitionAvailable(getContext()));
        result.put("echoCancellerAvailable", aec);
        result.put("noiseSuppressorAvailable", noiseSuppressor);
        result.put("automaticGainControlAvailable", agc);
        result.put("captureLevelMeter", SpeechRecognizer.isRecognitionAvailable(getContext()) ? "native-rms" : "unavailable");
        result.put("processingOwner", SpeechRecognizer.isRecognitionAvailable(getContext()) ? "android-speech-service" : "unavailable");
        result.put("note", "Android SpeechRecognizer owns its private audio-capture session. Device audio effects are reported as hardware/OS capabilities; Life-OS cannot attach or force them onto that private session. Android speech services may apply their own processing.");
        call.resolve(result);
    }

    @PluginMethod
    public void getSpeechRecognitionStatus(PluginCall call) {
        boolean available = SpeechRecognizer.isRecognitionAvailable(getContext());
        JSObject result = new JSObject();
        result.put("available", available);
        result.put("explanation", available
            ? "An Android speech-recognition service is installed. Language availability depends on that service and its installed language packs."
            : "No Android speech-recognition service is installed or enabled. Install or enable a supported speech service to use spoken input.");
        call.resolve(result);
    }

    @PluginMethod
    public void getExactAlarmStatus(PluginCall call) {
        boolean required = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S;
        boolean granted = true;
        if (required) {
            AlarmManager alarmManager = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            granted = alarmManager != null && alarmManager.canScheduleExactAlarms();
        }
        JSObject result = new JSObject();
        result.put("required", required);
        result.put("granted", granted);
        result.put("explanation", required && !granted
            ? "Android special access for exact alarms is off. Reminder delivery may be delayed until you enable Alarms & reminders for Life-OS."
            : "Exact alarm access is available or is not required on this Android version.");
        call.resolve(result);
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, android.net.Uri.parse("package:" + getContext().getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getContext().getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not open Android Alarms & reminders settings.", error);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) { call.reject("Could not open Android app settings.", error); }
    }

    @PluginMethod
    public void getCurrentLocation(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Location permission is not granted. Request it from Permissions & External Access or enter a city manually.");
            return;
        }
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (manager == null) { call.reject("Android location service is unavailable."); return; }
        try {
            Location best = null;
            for (String provider : manager.getProviders(true)) {
                try {
                    Location candidate = manager.getLastKnownLocation(provider);
                    if (candidate != null && (best == null || candidate.getTime() > best.getTime())) best = candidate;
                } catch (SecurityException ignored) { /* Fine-location-only providers may be unavailable with coarse access. */ }
            }
            if (best != null && System.currentTimeMillis() - best.getTime() < 10 * 60 * 1000) { resolveLocation(call, best); return; }
            call.setKeepAlive(true);
            final boolean[] finished = { false };
            final LocationListener listener = new LocationListener() {
                @Override public void onLocationChanged(Location location) {
                    if (finished[0]) return; finished[0] = true;
                    try { manager.removeUpdates(this); } catch (Exception ignored) { }
                    mainHandler.removeCallbacksAndMessages(call);
                    resolveLocation(call, location);
                    call.setKeepAlive(false);
                }
                @Override public void onProviderEnabled(String provider) { }
                @Override public void onProviderDisabled(String provider) { }
                @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
            };
            boolean requested = false;
            for (String provider : manager.getProviders(true)) {
                try { manager.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper()); requested = true; } catch (SecurityException ignored) { }
            }
            if (!requested) { call.setKeepAlive(false); call.reject("No Android location provider is enabled. Turn on Location or enter a city manually."); return; }
            mainHandler.postAtTime(() -> {
                if (finished[0]) return; finished[0] = true;
                try { manager.removeUpdates(listener); } catch (Exception ignored) { }
                call.reject("Android could not obtain a location fix. Try again outdoors or enter a city manually.");
                call.setKeepAlive(false);
            }, call, android.os.SystemClock.uptimeMillis() + 15000);
        } catch (SecurityException error) { call.reject("Android denied location access. Check the app's location permission.", error); }
        catch (Exception error) { call.reject("Unable to read the current Android location.", error); }
    }

    private void resolveLocation(PluginCall call, Location location) {
        JSObject result = new JSObject();
        result.put("latitude", location.getLatitude()); result.put("longitude", location.getLongitude());
        result.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : -1);
        result.put("timestamp", location.getTime());
        call.resolve(result);
    }

    @PluginMethod
    public void startVoiceSession(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("started", false).put("reason", "Microphone permission is not granted. Enable automatic voice in Life-OS Settings first."));
            return;
        }
        try {
            Intent intent = new Intent(getContext(), VoiceForegroundService.class);
            intent.setAction(VoiceForegroundService.ACTION_START);
            ContextCompat.startForegroundService(getContext(), intent);
            call.resolve(new JSObject().put("started", true));
        } catch (SecurityException error) {
            call.resolve(new JSObject().put("started", false).put("reason", "Android blocked the visible microphone service. Check microphone access and Android privacy controls."));
        } catch (Exception error) { call.reject("Unable to start the visible Android voice session.", error); }
    }

    @PluginMethod
    public void stopVoiceSession(PluginCall call) {
        speechRecognitionActive = false;
        mainHandler.post(this::stopRecognizerInternal);
        getContext().stopService(new Intent(getContext(), VoiceForegroundService.class));
        call.resolve();
    }

    @PluginMethod
    public void pauseVoiceSession(PluginCall call) {
        speechRecognitionActive = false;
        mainHandler.post(this::stopRecognizerInternal);
        try {
            Intent intent = new Intent(getContext(), VoiceForegroundService.class);
            intent.setAction(VoiceForegroundService.ACTION_PAUSE);
            getContext().startService(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Android could not pause the visible voice session.", error);
        }
    }

    @PluginMethod
    public void startSpeechRecognition(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("started", false).put("reason", "Microphone permission is not granted.")); return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.resolve(new JSObject().put("started", false).put("reason", "No Android speech-recognition service is installed or available. Install or enable a supported speech service, then retry.")); return;
        }
        speechLanguage = call.getString("language", "en-IN");
        mainHandler.post(() -> {
            try {
                stopRecognizerInternal();
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                speechRecognitionActive = true;
                configureRecognizer();
                startRecognizerNow();
                call.resolve(new JSObject().put("started", true));
            } catch (Exception error) {
                speechRecognitionActive = false; stopRecognizerInternal();
                call.resolve(new JSObject().put("started", false).put("reason", "Android could not initialise speech recognition: " + error.getMessage()));
            }
        });
    }

    private void configureRecognizer() {
        if (speechRecognizer == null) return;
        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) { notifyListeners("speechReady", new JSObject()); }
            @Override public void onBeginningOfSpeech() { notifyListeners("speechStart", new JSObject()); }
            @Override public void onRmsChanged(float rmsdB) {
                long now = android.os.SystemClock.elapsedRealtime();
                if (now - lastSpeechRmsEventAt < 70L) return;
                lastSpeechRmsEventAt = now;
                JSObject payload = new JSObject(); payload.put("rmsDb", rmsdB);
                notifyListeners("speechRms", payload);
            }
            @Override public void onBufferReceived(byte[] buffer) { }
            @Override public void onEndOfSpeech() {
                JSObject payload = new JSObject(); payload.put("rmsDb", -40.0);
                notifyListeners("speechRms", payload);
            }
            @Override public void onError(int error) {
                if (!speechRecognitionActive) return;
                if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                    scheduleRecognizerRestart(error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ? 650 : 250);
                    return;
                }
                boolean fatal = error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS
                    || error == SpeechRecognizer.ERROR_CLIENT
                    || error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED
                    || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE;
                JSObject payload = new JSObject(); payload.put("error", speechErrorMessage(error)); payload.put("fatal", fatal); notifyListeners("speechError", payload);
                if (fatal) speechRecognitionActive = false;
                else scheduleRecognizerRestart(700);
            }
            @Override public void onResults(Bundle results) { emitSpeechResults(results, true); scheduleRecognizerRestart(300); }
            @Override public void onPartialResults(Bundle partialResults) { emitSpeechResults(partialResults, false); }
            @Override public void onEvent(int eventType, Bundle params) { }
        });
    }

    private void emitSpeechResults(Bundle bundle, boolean isFinal) {
        ArrayList<String> values = bundle == null ? null : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (values == null || values.isEmpty()) return;
        JSObject result = new JSObject(); result.put("text", values.get(0)); result.put("isFinal", isFinal); result.put("language", speechLanguage);
        if (isFinal && bundle != null) {
            float[] confidence = bundle.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
            if (confidence != null && confidence.length > 0 && Float.isFinite(confidence[0])) result.put("confidence", Math.max(0d, Math.min(1d, confidence[0])));
        }
        notifyListeners("speechResult", result);
    }

    private void startRecognizerNow() {
        if (!speechRecognitionActive || speechRecognizer == null) return;
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechLanguage);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, speechLanguage);
        intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { speechRecognizer.startListening(intent); }
        catch (Exception error) {
            JSObject payload = new JSObject(); payload.put("error", "Android speech service could not start listening: " + error.getMessage()); notifyListeners("speechError", payload);
            scheduleRecognizerRestart(900);
        }
    }

    private void scheduleRecognizerRestart(long delayMs) {
        mainHandler.postDelayed(() -> { if (speechRecognitionActive) startRecognizerNow(); }, delayMs);
    }

    private String speechErrorMessage(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_AUDIO: return "Android could not access the microphone audio stream.";
            case SpeechRecognizer.ERROR_NETWORK: return "Speech recognition needs a working network connection or an installed offline language model.";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "Android speech recognition timed out while connecting to its service.";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "Microphone permission is missing. Allow it in Android Settings.";
            case SpeechRecognizer.ERROR_SERVER: return "The Android speech-recognition service returned an error.";
            case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED: return "This speech-recognition service does not support the selected language.";
            case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE: return "The selected speech language is not installed or currently available.";
            default: return "Android speech recognition stopped (error " + error + "). Check the speech service and try again.";
        }
    }

    @PluginMethod
    public void stopSpeechRecognition(PluginCall call) {
        mainHandler.post(() -> { speechRecognitionActive = false; stopRecognizerInternal(); call.resolve(); });
    }

    private void stopRecognizerInternal() {
        if (speechRecognizer != null) {
            try { speechRecognizer.cancel(); } catch (Exception ignored) { }
            try { speechRecognizer.destroy(); } catch (Exception ignored) { }
            speechRecognizer = null;
        }
    }

    @PluginMethod
    public void scheduleBackgroundMaintenance(PluginCall call) {
        // WorkManager persists unique periodic work across normal process death and reboot.
        // Six-hour health maintenance is deliberately inexact and battery/network constrained.
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true).build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
            BackgroundMaintenanceWorker.class, 6, TimeUnit.HOURS, 1, TimeUnit.HOURS)
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 2, TimeUnit.MINUTES)
            .addTag("life-os-background")
            .build();
        WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork(
            "life-os-background-maintenance", ExistingPeriodicWorkPolicy.KEEP, request);
        call.resolve(new JSObject().put("scheduled", true).put("intervalHours", 6)
            .put("rebootRecovery", "WorkManager persisted schedule"));
    }

    @PluginMethod
    public void configureAutonomySync(PluginCall call) {
        String workerUrl = call.getString("workerUrl", "").replaceAll("/+$", "");
        String monitorToken = call.getString("monitorToken", "");
        if (!workerUrl.matches("^https://[A-Za-z0-9.-]+(?::443)?$") || monitorToken.length() < 80) {
            call.reject("A valid HTTPS Worker origin and scoped background monitor token are required."); return;
        }
        try {
            org.json.JSONObject config = new org.json.JSONObject();
            config.put("workerUrl", workerUrl); config.put("monitorToken", monitorToken);
            String encrypted = AutonomySyncCrypto.encrypt(config.toString());
            getContext().getSharedPreferences("life_os_autonomy_sync", Context.MODE_PRIVATE)
                .edit().putString("encrypted_config", encrypted).putString("last_sync_status", "scheduled").apply();
            Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .setRequiresBatteryNotLow(true).build();
            PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                AutonomySyncWorker.class, 6, TimeUnit.HOURS, 1, TimeUnit.HOURS)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 2, TimeUnit.MINUTES)
                .addTag("life-os-background")
                .addTag("life-os-autonomy")
                .build();
            // UPDATE changes the token/configuration without resetting the existing periodic schedule.
            WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork(
                "life-os-autonomy-alert-sync", ExistingPeriodicWorkPolicy.UPDATE, request);
            call.resolve(new JSObject().put("scheduled", true).put("intervalHours", 6)
                .put("networkRequired", true).put("batteryNotLowRequired", true)
                .put("security", "Android Keystore encrypted, read-only alerts token"));
        } catch (Exception error) { call.reject("Could not securely configure background intelligence sync.", error); }
    }

    @PluginMethod
    public void runAutonomySyncNow(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences("life_os_autonomy_sync", Context.MODE_PRIVATE);
        if (prefs.getString("encrypted_config", null) == null) {
            call.reject("Background intelligence is not configured. Enable it while signed in first."); return;
        }
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true).build();
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(AutonomySyncWorker.class)
            .setConstraints(constraints)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 2, TimeUnit.MINUTES)
            .addTag("life-os-background")
            .addTag("life-os-autonomy-manual")
            .build();
        WorkManager.getInstance(getContext()).enqueueUniqueWork(
            "life-os-autonomy-alert-sync-manual", ExistingWorkPolicy.KEEP, request);
        call.resolve(new JSObject().put("scheduled", true).put("mode", "network-and-battery-constrained"));
    }

    @PluginMethod
    public void getBackgroundWorkStatus(PluginCall call) {
        call.setKeepAlive(true);
        new Thread(() -> {
            try {
                WorkManager manager = WorkManager.getInstance(getContext());
                List<WorkInfo> maintenance = manager.getWorkInfosForUniqueWork("life-os-background-maintenance").get(6, TimeUnit.SECONDS);
                List<WorkInfo> autonomy = manager.getWorkInfosForUniqueWork("life-os-autonomy-alert-sync").get(6, TimeUnit.SECONDS);
                List<WorkInfo> manual = manager.getWorkInfosForUniqueWork("life-os-autonomy-alert-sync-manual").get(6, TimeUnit.SECONDS);
                SharedPreferences prefs = getContext().getSharedPreferences("life_os_autonomy_sync", Context.MODE_PRIVATE);
                JSObject result = new JSObject();
                result.put("maintenanceState", latestState(maintenance));
                result.put("autonomyState", latestState(autonomy));
                result.put("manualState", latestState(manual));
                result.put("lastSyncStatus", prefs.getString("last_sync_status", "not_run"));
                result.put("lastSyncMessage", prefs.getString("last_sync_message", ""));
                result.put("lastAttemptAt", prefs.getLong("last_attempt_ms", 0));
                result.put("lastSuccessAt", prefs.getLong("last_success_ms", 0));
                result.put("lastAlertCount", prefs.getInt("last_alert_count", 0));
                result.put("lastHttpStatus", prefs.getInt("last_http_status", -1));
                result.put("configured", prefs.getString("encrypted_config", null) != null);
                result.put("executionModel", "WorkManager periodic work; Android may defer execution for Doze and battery constraints.");
                call.setKeepAlive(false);
                call.resolve(result);
            } catch (Exception error) {
                call.setKeepAlive(false);
                call.reject("Could not read Android background-work status.", error);
            }
        }, "life-os-work-status").start();
    }

    private String latestState(List<WorkInfo> infos) {
        if (infos == null || infos.isEmpty()) return "not_scheduled";
        return infos.get(0).getState().name().toLowerCase(java.util.Locale.US);
    }

    @PluginMethod
    public void stopAutonomySync(PluginCall call) {
        WorkManager manager = WorkManager.getInstance(getContext());
        manager.cancelUniqueWork("life-os-autonomy-alert-sync");
        manager.cancelUniqueWork("life-os-autonomy-alert-sync-manual");
        getContext().getSharedPreferences("life_os_autonomy_sync", Context.MODE_PRIVATE).edit()
            .remove("encrypted_config").remove("cursor_at").remove("cursor_id").remove("cursor")
            .putString("last_sync_status", "stopped").putString("last_sync_message", "Monitoring was paused by the user.").apply();
        call.resolve();
    }

    @PluginMethod
    public void getNetworkState(PluginCall call) {
        boolean connected = false; String type = "none";
        try {
            ConnectivityManager manager = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            Network network = manager == null ? null : manager.getActiveNetwork();
            NetworkCapabilities caps = network == null || manager == null ? null : manager.getNetworkCapabilities(network);
            connected = caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
            if (connected && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) type = "wifi";
            else if (connected && caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) type = "cellular";
            else if (connected) type = "other";
        } catch (Exception ignored) { }
        call.resolve(new JSObject().put("connected", connected).put("type", type));
    }

    @Override protected void handleOnDestroy() {
        speechRecognitionActive = false;
        stopRecognizerInternal();
        if (voiceSessionReceiver != null) {
            try { getContext().unregisterReceiver(voiceSessionReceiver); } catch (Exception ignored) { }
            voiceSessionReceiver = null;
        }
        mainHandler.removeCallbacksAndMessages(null);
        super.handleOnDestroy();
    }
}
