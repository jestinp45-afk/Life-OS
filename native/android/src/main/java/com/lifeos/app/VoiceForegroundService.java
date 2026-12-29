package com.lifeos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

public class VoiceForegroundService extends Service {
    public static final String ACTION_START = "com.lifeos.app.voice.START";
    public static final String ACTION_STOP = "com.lifeos.app.voice.STOP";
    private static final String CHANNEL_ID = "life_os_active_voice";
    private static final int NOTIFICATION_ID = 74120;

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Active voice session", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Shown only while you have explicitly started a Life-OS voice session.");
            channel.setSound(null, null);
            manager.createNotificationChannel(channel);
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_STOP : intent.getAction();
        if (ACTION_STOP.equals(action)) { stopForeground(true); stopSelf(); return START_NOT_STICKY; }
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        android.app.PendingIntent content = open == null ? null : android.app.PendingIntent.getActivity(this, 74121, open,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? android.app.PendingIntent.FLAG_IMMUTABLE : 0));
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("LIFE OS voice session active")
            .setContentText("Microphone access is active for the session you started.")
            .setContentIntent(content)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        else startForeground(NOTIFICATION_ID, notification);
        return START_NOT_STICKY; // Never restart microphone access without a fresh user action.
    }

    @Override public void onTaskRemoved(Intent rootIntent) {
        // Do not leave a voice session running after the app task is explicitly dismissed.
        stopForeground(true);
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override public void onDestroy() { stopForeground(true); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
