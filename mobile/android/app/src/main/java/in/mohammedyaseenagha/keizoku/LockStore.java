package in.mohammedyaseenagha.keizoku;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The quota limits the lock enforces, written by the app (UsageBridge.setLimits) and read by
 * QuotaLockService. Each limit: the app, how many minutes were left at `since`, and what the pool
 * becomes when the month turns over. Only Android app ids, names and numbers are kept here.
 */
final class LockStore {
    static final class Limit {
        String quotaId, pkg, app;
        long since, resetAt;
        int leftMinutes, nextLeftMinutes, poolMinutes, usedMinutes;
    }

    private static final String FILE = "keizoku.lock";

    static List<Limit> limits(Context ctx) {
        List<Limit> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs(ctx).getString("limits", "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Limit l = new Limit();
                l.quotaId = o.getString("quotaId");
                l.pkg = o.getString("package");
                l.app = o.getString("app");
                l.leftMinutes = o.getInt("leftMinutes");
                l.since = o.getLong("since");
                l.resetAt = o.getLong("resetAt");
                l.nextLeftMinutes = o.getInt("nextLeftMinutes");
                l.poolMinutes = o.optInt("poolMinutes", 0);
                l.usedMinutes = o.optInt("usedMinutes", 0);
                out.add(l);
            }
        } catch (Exception ignored) {
            // A damaged entry locks nothing; the app writes a fresh one next time it opens.
        }
        return out;
    }

    static void save(Context ctx, String json) {
        prefs(ctx).edit().putString("limits", json).apply();
    }

    static Limit find(Context ctx, String pkg) {
        for (Limit l : limits(ctx)) if (l.pkg.equals(pkg)) return l;
        return null;
    }

    /** Where the app should go when it next opens (the lock screen's Borrow button). */
    static void setRoute(Context ctx, String route) {
        prefs(ctx).edit().putString("route", route).apply();
    }

    static String takeRoute(Context ctx) {
        String r = prefs(ctx).getString("route", null);
        prefs(ctx).edit().remove("route").apply();
        return r;
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }
}
