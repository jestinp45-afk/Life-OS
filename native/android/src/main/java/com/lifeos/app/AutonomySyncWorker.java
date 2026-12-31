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

/**
 * Fetches only the authenticated user's read-only public-research alert inbox.
 * It never uploads local tasks, journals, medication records or vault contents.
 */
public class AutonomySyncWorker extends Worker {
    private static final String PREFS = "life_os_autonomy_sync";
    private static final String CHANNEL = "life_os_intelligence";
    private static final int MAX_RESPONSE_CHARS = 1_000_000;

    public AutonomySyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull @Override public Result doWork() {
        SharedPreferences prefs = getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        writeStatus(prefs, "running", "", 0, -1, 0);
        String encrypted = prefs.getString("encrypted_config", null);
        if (TextUtils.isEmpty(encrypted)) {
            writeStatus(prefs, "not_configured", "Background sync has no saved configuration.", 0, -1, 0);
            return Result.success();
        }

        HttpURLConnection connection = null;
        try {
            JSONObject config = new JSONObject(AutonomySyncCrypto.decrypt(encrypted));
            String base = config.optString("workerUrl", "").replaceAll("/+$", "");
            String token = config.optString("monitorToken", "");
            if (!base.startsWith("https://") || TextUtils.isEmpty(token)) {
                writeStatus(prefs, "invalid_configuration", "The saved Worker URL or read-only token is invalid.", 0, -1, 0);
                return Result.success();
            }

            String cursor = prefs.getString("cursor_at", prefs.getString("cursor", ""));
            String cursorId = prefs.getString("cursor_id", "");
            String endpoint = base + "/api/autonomy/briefing" + (TextUtils.isEmpty(cursor)
                ? "?initial=1&limit=40"
                : "?since=" + Uri.encode(cursor) + "&afterId=" + Uri.encode(cursorId) + "&limit=40");

            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(15000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Cache-Control", "no-cache");
            int httpStatus = connection.getResponseCode();

            if (httpStatus == 401 || httpStatus == 403) {
                writeStatus(prefs, "authentication_required", "The background read-only token was rejected. Open Life-OS while signed in to refresh it.", 0, httpStatus, 0);
                return Result.success();
            }
            if (httpStatus == 408 || httpStatus == 425 || httpStatus == 429 || httpStatus >= 500) {
                writeStatus(prefs, "retry_scheduled", "The research service is temporarily unavailable. Android will retry with backoff.", 0, httpStatus, 0);
                return Result.retry();
            }
            if (httpStatus != 200) {
                writeStatus(prefs, "server_error", "The research service returned HTTP " + httpStatus + ". Check the Worker deployment.", 0, httpStatus, 0);
                return Result.success();
            }

            JSONObject payload = new JSONObject(readAll(connection.getInputStream()));
            if (!payload.optBoolean("enabled", false)) {
                writeStatus(prefs, "paused", "Background research is paused in your Life-OS settings.", 0, httpStatus, 0);
                return Result.success();
            }

            JSONArray alerts = payload.optJSONArray("alerts");
            if (alerts == null) alerts = new JSONArray();
            String newestCursor = cursor;
            String newestCursorId = cursorId;
            JSONArray unread = new JSONArray();
            for (int i = 0; i < alerts.length(); i++) {
                JSONObject alert = alerts.optJSONObject(i);
                if (alert == null) continue;
                String createdAt = alert.optString("createdAt", "");
                String id = alert.optString("id", "");
                if (!TextUtils.isEmpty(createdAt) && !TextUtils.isEmpty(id)
                    && (createdAt.compareTo(newestCursor) > 0
                    || (createdAt.equals(newestCursor) && id.compareTo(newestCursorId) > 0))) {
                    newestCursor = createdAt;
                    newestCursorId = id;
                }
                if (TextUtils.isEmpty(createdAt) || TextUtils.isEmpty(id)) continue;
                if (TextUtils.isEmpty(cursor) && ageHours(createdAt) > 72) continue;
                if (!TextUtils.isEmpty(alert.optString("readAt", ""))) continue;
                unread.put(alert);
            }

            // Advance the cursor even when notifications are disabled. Otherwise a device
            // with notifications denied would repeatedly fetch the same page forever.
            if (!TextUtils.isEmpty(newestCursor)) {
                prefs.edit().putString("cursor_at", newestCursor).putString("cursor_id", newestCursorId).remove("cursor").apply();
            }

            boolean posted = false;
            if (unread.length() > 0 && canPostNotifications()) {
                createChannel();
                int verified = 0, partial = 0, conflicting = 0, unverified = 0;
                StringBuilder headlines = new StringBuilder();
                for (int i = 0; i < unread.length(); i++) {
                    JSONObject item = unread.optJSONObject(i);
                    if (item == null) continue;
                    String centralStatus = item.optString("centralStatus", "unverified");
                    if ("verified".equals(centralStatus)) verified++;
                    else if ("partially-verified".equals(centralStatus)) partial++;
                    else if ("conflicting".equals(centralStatus)) conflicting++;
                    else unverified++;
                    if (headlines.length() < 420 && i < 3) {
                        if (headlines.length() > 0) headlines.append(" · ");
                        headlines.append(item.optString("title", "New Life-OS update"));
                    }
                }
                if (unread.length() > 3) headlines.append(" · +").append(unread.length() - 3).append(" more");
                String body = headlines + " | Central review: " + verified + " verified, " + partial
                    + " partial, " + conflicting + " conflicting, " + unverified
                    + " unverified. Open Life-OS for source details.";
                posted = showNotification("life-os-briefing-" + newestCursor + "-" + newestCursorId,
                    "Life-OS intelligence briefing", body);
            }

            String state = unread.length() == 0 ? "synced_no_updates"
                : posted ? "synced_notifications_posted" : "synced_notifications_unavailable";
            String note = posted ? "New public-research alerts were delivered." : unread.length() > 0
                ? "Alerts were synced, but Android notifications are disabled or not permitted."
                : "The public-research inbox is up to date.";
            writeStatus(prefs, state, note, alerts.length(), httpStatus, System.currentTimeMillis());
            return Result.success();
        } catch (Exception error) {
            String message = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
            writeStatus(prefs, "retry_scheduled", "Temporary sync failure: " + message, 0, -1, 0);
            return Result.retry();
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void writeStatus(SharedPreferences prefs, String state, String message, int count, int httpStatus, long successMs) {
        SharedPreferences.Editor editor = prefs.edit()
            .putString("last_sync_status", state)
            .putString("last_sync_message", message == null ? "" : message.substring(0, Math.min(360, message.length())))
            .putLong("last_attempt_ms", System.currentTimeMillis())
            .putInt("last_alert_count", Math.max(0, count))
            .putInt("last_http_status", httpStatus);
        if (successMs > 0) editor.putLong("last_success_ms", successMs);
        editor.apply();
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
            channel.setDescription("Opt-in public opportunity and market research updates. No private records are included.");
            manager.createNotificationChannel(channel);
        }
    }

    private boolean showNotification(String id, String title, String body) {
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
        try {
            NotificationManagerCompat.from(context).notify(id.hashCode(), builder.build());
            return true;
        } catch (SecurityException ignored) {
            // The inbox remains synced even if OS policy blocks a notification post.
            return false;
        }
    }

    private static String readAll(InputStream stream) throws Exception {
        StringBuilder out = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null && out.length() < MAX_RESPONSE_CHARS) out.append(line);
        }
        return out.toString();
    }

    private static long ageHours(String date) {
        // SimpleDateFormat works on the project's supported Android API range without
        // relying on java.time desugaring. Try fractional and whole-second ISO timestamps.
        String[] patterns = {"yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'"};
        for (String pattern : patterns) {
            try {
                SimpleDateFormat parser = new SimpleDateFormat(pattern, Locale.US);
                parser.setLenient(false);
                parser.setTimeZone(TimeZone.getTimeZone("UTC"));
                Date parsed = parser.parse(date);
                if (parsed != null) return Math.max(0, (System.currentTimeMillis() - parsed.getTime()) / 3600000L);
            } catch (Exception ignored) { /* Try the next supported ISO representation. */ }
        }
        return 999999;
    }
}
