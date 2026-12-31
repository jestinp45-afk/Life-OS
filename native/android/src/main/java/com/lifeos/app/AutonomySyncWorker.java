package com.lifeos.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.text.TextUtils;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Locale;
import java.text.SimpleDateFormat;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** Fetches only the owner's read-only alert inbox. No personal records are uploaded. */
public class AutonomySyncWorker extends Worker {
    private static final String PREFS = "life_os_autonomy_sync";
    private static final String CHANNEL = "life_os_intelligence";
    public AutonomySyncWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }
    @NonNull @Override public Result doWork() {
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String encrypted = prefs.getString("encrypted_config", null);
        if (TextUtils.isEmpty(encrypted)) return Result.success();
        HttpURLConnection connection = null;
        try {
            JSONObject config = new JSONObject(AutonomySyncCrypto.decrypt(encrypted));
            String base = config.optString("workerUrl", "").replaceAll("/+$", "");
            String token = config.optString("monitorToken", "");
            if (!base.startsWith("https://") || TextUtils.isEmpty(token)) return Result.failure();
            String cursor = prefs.getString("cursor_at", prefs.getString("cursor", ""));
            String cursorId = prefs.getString("cursor_id", "");
            String endpoint = base + "/api/autonomy/briefing" + (TextUtils.isEmpty(cursor)
                ? "?initial=1&limit=40"
                : "?since=" + Uri.encode(cursor) + "&afterId=" + Uri.encode(cursorId) + "&limit=40");
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setRequestMethod("GET"); connection.setConnectTimeout(12000); connection.setReadTimeout(15000);
            connection.setRequestProperty("Authorization", "Bearer " + token); connection.setRequestProperty("Accept", "application/json");
            int status = connection.getResponseCode();
            if (status == 401 || status == 403 || status >= 500) return Result.retry();
            if (status != 200) return Result.failure();
            String response = readAll(connection.getInputStream());
            JSONObject payload = new JSONObject(response);
            if (!payload.optBoolean("enabled", false)) return Result.success();
            JSONArray alerts = payload.optJSONArray("alerts");
            if (alerts == null || alerts.length() == 0) return Result.success();
            if (!canPostNotifications()) return Result.success();
            createChannel();
            String newestCursor = cursor;
            String newestCursorId = cursorId;
            JSONArray unread = new JSONArray();
            for (int i = 0; i < alerts.length(); i++) {
                JSONObject alert = alerts.optJSONObject(i); if (alert == null) continue;
                String createdAt = alert.optString("createdAt", "");
                String id = alert.optString("id", "");
                if (createdAt.compareTo(newestCursor) > 0 || (createdAt.equals(newestCursor) && id.compareTo(newestCursorId) > 0)) {
                    newestCursor = createdAt; newestCursorId = id;
                }
                if (TextUtils.isEmpty(createdAt)) continue;
                if (TextUtils.isEmpty(cursor) && ageHours(createdAt) > 72) continue;
                if (TextUtils.isEmpty(id)) continue;
                // The app inbox may already have been opened before this background
                // sync runs. Advance the cursor but do not alert again for read items.
                if (!TextUtils.isEmpty(alert.optString("readAt", ""))) continue;
                unread.put(alert);
            }
            if (unread.length() > 0) {
                int verified = 0, partial = 0, conflicting = 0, unverified = 0;
                StringBuilder headlines = new StringBuilder();
                for (int i = 0; i < unread.length(); i++) {
                    JSONObject item = unread.optJSONObject(i); if (item == null) continue;
                    String centralStatus = item.optString("centralStatus", "unverified");
                    if ("verified".equals(centralStatus)) verified++;
                    else if ("partially-verified".equals(centralStatus)) partial++;
                    else if ("conflicting".equals(centralStatus)) conflicting++;
                    else unverified++;
                    if (i < 3) {
                        if (headlines.length() > 0) headlines.append(" · ");
                        headlines.append(item.optString("title", "New Life-OS update"));
                    }
                }
                if (unread.length() > 3) headlines.append(" · +").append(unread.length() - 3).append(" more");
                String body = headlines + " | Central review: " + verified + " verified, " + partial + " partial, " + conflicting + " conflicting, " + unverified + " unverified. Open Life-OS for sources and limitations.";
                showNotification("life-os-briefing-" + newestCursor + "-" + newestCursorId, "Life-OS intelligence briefing", body);
            }
            if (!TextUtils.isEmpty(newestCursor)) prefs.edit().putString("cursor_at", newestCursor).putString("cursor_id", newestCursorId).remove("cursor").apply();
            return Result.success();
        } catch (Exception error) {
            return Result.retry();
        } finally { if (connection != null) connection.disconnect(); }
    }
    private boolean canPostNotifications() {
        Context context = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        if (!manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager system = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel channel = system == null ? null : system.getNotificationChannel(CHANNEL);
            if (channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        }
        return true;
    }
    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) getApplicationContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null && manager.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Life-OS intelligence", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Verified and partially verified Life-OS background research updates.");
            manager.createNotificationChannel(channel);
        }
    }
    private void showNotification(String id, String title, String body) {
        Context context = getApplicationContext();
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent pending = null;
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            pending = PendingIntent.getActivity(context, id.hashCode(), launch,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        }
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(context.getApplicationInfo().icon == 0 ? android.R.drawable.ic_dialog_info : context.getApplicationInfo().icon)
            .setContentTitle(title).setContentText(body).setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true).setOnlyAlertOnce(true).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        if (pending != null) builder.setContentIntent(pending);
        try { NotificationManagerCompat.from(context).notify(id.hashCode(), builder.build()); } catch (SecurityException ignored) { }
    }
    private static String readAll(InputStream stream) throws Exception {
        StringBuilder out = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line; while ((line = reader.readLine()) != null && out.length() < 1_000_000) out.append(line);
        }
        return out.toString();
    }
    private static long ageHours(String date) {
        try {
            String normal = date.replaceAll("Z$", "+0000");
            if (normal.length() >= 6 && (normal.charAt(normal.length()-6) == '+' || normal.charAt(normal.length()-6) == '-')) normal = normal.substring(0, normal.length()-6) + normal.substring(normal.length()-5);
            SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSZ", Locale.US);
            format.setTimeZone(TimeZone.getTimeZone("UTC"));
            Date parsed = format.parse(normal);
            return parsed == null ? 999999 : Math.max(0, (System.currentTimeMillis()-parsed.getTime())/3600000L);
        } catch (Exception ignored) { return 999999; }
    }
}
