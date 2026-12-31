package com.lifeos.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;

/**
 * Keeps an explicitly started microphone conversation visible to Android users.
 * SpeechRecognizer owns input capture and the selected TTS engine owns output
 * playback. This wrapper intentionally does not force audio focus, audio mode,
 * speaker routing or attach effects to a private recognizer audio session.
 */
public class VoiceForegroundService extends Service {
    public static final String ACTION_START = "com.lifeos.app.voice.START";
    public static final String ACTION_STOP = "com.lifeos.app.voice.STOP";
    public static final String ACTION_APP_SESSION_STOPPED = "com.lifeos.app.voice.SESSION_STOPPED";
    private static final String CHANNEL_ID = "life_os_active_voice";
    private static final int NOTIFICATION_ID = 74120;

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Active voice session", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Visible while you have explicitly started a Life-OS voice session.");
            channel.setSound(null, null);
            channel.enableVibration(false);
            manager.createNotificationChannel(channel);
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_STOP : intent.getAction();
        if (ACTION_STOP.equals(action)) {
            signalAppVoiceStop();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        // This is invoked only after the user explicitly starts voice while the
        // activity is visible. Android 14+ requires the microphone service type.
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        return START_NOT_STICKY; // Never restart microphone access without fresh user action.
    }

    private Notification buildNotification() {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent content = open == null ? null : PendingIntent.getActivity(this, 74121, open,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Intent stop = new Intent(this, VoiceForegroundService.class);
        stop.setAction(ACTION_STOP);
        PendingIntent stopAction = PendingIntent.getService(this, 74122, stop,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("LIFE OS voice session active")
            .setContentText("Microphone is active for your conversation. Use End voice to stop it.")
            .setContentIntent(content)
            .addAction(new NotificationCompat.Action(android.R.drawable.ic_media_pause, "End voice", stopAction))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build();
    }

    private void signalAppVoiceStop() {
        Intent signal = new Intent(ACTION_APP_SESSION_STOPPED);
        signal.setPackage(getPackageName());
        sendBroadcast(signal);
    }

    @Override public void onTaskRemoved(Intent rootIntent) {
        // Do not leave a voice session running after the user dismisses the app task.
        signalAppVoiceStop();
        stopForeground(true);
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override public void onDestroy() {
        stopForeground(true);
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
