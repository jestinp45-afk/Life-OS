package com.lifeos.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Build;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.JSObject;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "NativeRuntime", permissions = {
    @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
})
public class NativeRuntimePlugin extends Plugin {
    @PluginMethod
    public void startVoiceSession(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "voicePermissionResult");
            return;
        }
        startService(call);
    }

    @PermissionCallback
    private void voicePermissionResult(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("started", false);
            result.put("reason", "Microphone permission was denied. Enable it in Android app settings and start voice mode again.");
            call.resolve(result);
            return;
        }
        startService(call);
    }

    private void startService(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), VoiceForegroundService.class);
            intent.setAction(VoiceForegroundService.ACTION_START);
            ContextCompat.startForegroundService(getContext(), intent);
            JSObject result = new JSObject();
            result.put("started", true);
            call.resolve(result);
        } catch (SecurityException error) {
            JSObject result = new JSObject();
            result.put("started", false);
            result.put("reason", "Android blocked microphone foreground access. Check microphone permission and Android privacy controls.");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to start the Android voice service.", error);
        }
    }

    @PluginMethod
    public void stopVoiceSession(PluginCall call) {
        Intent intent = new Intent(getContext(), VoiceForegroundService.class);
        getContext().stopService(intent);
        call.resolve();
    }

    @PluginMethod
    public void scheduleBackgroundMaintenance(PluginCall call) {
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true)
            .build();
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
            BackgroundMaintenanceWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build();
        WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork(
            "life-os-background-maintenance", ExistingPeriodicWorkPolicy.KEEP, request);
        JSObject result = new JSObject();
        result.put("scheduled", true);
        call.resolve(result);
    }

    @PluginMethod
    public void getNetworkState(PluginCall call) {
        boolean connected = false;
        String type = "none";
        try {
            ConnectivityManager manager = (ConnectivityManager) getContext().getSystemService(android.content.Context.CONNECTIVITY_SERVICE);
            android.net.Network network = manager.getActiveNetwork();
            NetworkCapabilities caps = network == null ? null : manager.getNetworkCapabilities(network);
            connected = caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
            if (connected && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) type = "wifi";
            else if (connected && caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) type = "cellular";
            else if (connected) type = "other";
        } catch (Exception ignored) { }
        JSObject result = new JSObject();
        result.put("connected", connected);
        result.put("type", type);
        call.resolve(result);
    }
}
