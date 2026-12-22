package in.mohammedyaseenagha.keizoku;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;

/** Foreground time of one app between two moments, from Android's usage events (same rules as UsageBridgePlugin). */
final class UsageMath {
    static long foregroundMs(Context ctx, String pkg, long from, long to) {
        if (to <= from) return 0;
        UsageStatsManager usm = (UsageStatsManager) ctx.getSystemService(Context.USAGE_STATS_SERVICE);
        UsageEvents events = usm.queryEvents(from, to);
        UsageEvents.Event e = new UsageEvents.Event();
        long total = 0;
        Long open = null;
        boolean sawAny = false;
        while (events.hasNextEvent()) {
            events.getNextEvent(e);
            int type = e.getEventType();
            long at = e.getTimeStamp();
            if (type == UsageEvents.Event.SCREEN_NON_INTERACTIVE || type == UsageEvents.Event.DEVICE_SHUTDOWN) {
                if (open != null) total += at - open;
                open = null;
                continue;
            }
            if (!pkg.equals(e.getPackageName())) continue;
            if (type == UsageEvents.Event.ACTIVITY_RESUMED) {
                if (open == null) open = at;
                sawAny = true;
            } else if (type == UsageEvents.Event.ACTIVITY_PAUSED || type == UsageEvents.Event.ACTIVITY_STOPPED) {
                // Opened before `from` and still going: count from `from`.
                if (open == null && !sawAny) open = from;
                if (open != null) total += at - open;
                open = null;
                sawAny = true;
            }
        }
        if (open != null) total += to - open;
        return total;
    }
}
