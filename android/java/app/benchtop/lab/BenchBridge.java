package app.benchtop.lab;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.webkit.JavascriptInterface;

/**
 * What the page can ask Android for. Only three things, all about timers:
 * the page calls BenchNative.schedule(...) when a timer starts and
 * BenchNative.cancel(...) when it is paused, deleted or finished.
 */
public class BenchBridge {

    private final Context ctx;

    BenchBridge(Context ctx) { this.ctx = ctx.getApplicationContext(); }

    /** Present so the page can tell it is running inside the Android app. */
    @JavascriptInterface
    public boolean available() { return true; }

    /** Ring at endMillis (wall-clock, as the page's timer stores it), even if the app is closed. */
    @JavascriptInterface
    public void schedule(String id, double endMillis, String label) {
        long when = (long) endMillis;
        if (id == null || id.isEmpty() || when <= System.currentTimeMillis()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = intentFor(id, label);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
                if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, when, pi);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);   // exact alarms turned off for this app
        }
    }

    @JavascriptInterface
    public void cancel(String id) {
        if (id == null || id.isEmpty()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(intentFor(id, ""));
    }

    private PendingIntent intentFor(String id, String label) {
        Intent i = new Intent(ctx, AlarmReceiver.class)
                .setAction("app.benchtop.lab.TIMER." + id)
                .putExtra("label", label == null ? "" : label)
                .putExtra("id", id);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, id.hashCode(), i, flags);
    }
}
