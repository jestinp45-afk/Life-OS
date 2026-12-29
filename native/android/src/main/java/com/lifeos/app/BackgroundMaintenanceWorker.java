package com.lifeos.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/** A low-frequency, network-constrained maintenance hook. It intentionally performs
 * no user-data upload or external action; future queued work must be independently
 * authenticated and idempotent before being added here. */
public class BackgroundMaintenanceWorker extends Worker {
    public BackgroundMaintenanceWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }
    @NonNull @Override public Result doWork() {
        if (isStopped()) return Result.retry();
        // Persist a lightweight health marker. No personal data is read or uploaded.
        getApplicationContext().getSharedPreferences("life_os_runtime", Context.MODE_PRIVATE)
            .edit().putLong("last_background_maintenance_ms", System.currentTimeMillis()).apply();
        // WorkManager owns scheduling/retry and Android's connectivity/battery constraints.
        // No network request is issued until a user-authorised, authenticated queue exists.
        return Result.success();
    }
}
