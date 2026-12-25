package in.mohammedyaseenagha.keizoku;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import android.util.Base64;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONException;

/**
 * Counting for app quotas (mobile/src/usage.ts). Reads Android's own usage records, which need the
 * "Usage access" permission the person switches on in Android settings. Nothing here leaves the phone:
 * the app adds the daily minutes to its own database.
 */
@CapacitorPlugin(name = "UsageBridge")
public class UsageBridgePlugin extends Plugin {

    /** Whether Usage access is switched on for Keizoku. */
    @PluginMethod
    public void hasAccess(PluginCall call) {
        JSObject out = new JSObject();
        out.put("granted", granted());
        call.resolve(out);
    }

    /** Opens Android's Usage access screen (Keizoku's own page where the phone supports it). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = getContext();
        Intent direct = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()));
        direct.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(direct);
        } catch (Exception e) {
            Intent list = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            list.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(list);
        }
        call.resolve();
    }

    /** The apps a person can open from the launcher: name, Android id and a small icon (PNG, base64). */
    @PluginMethod
    public void listApps(PluginCall call) {
        getBridge().execute(() -> {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> found = pm.queryIntentActivities(launcher, 0);
            Set<String> seen = new HashSet<>();
            JSArray apps = new JSArray();
            for (ResolveInfo r : found) {
                String pkg = r.activityInfo.packageName;
                if (pkg.equals(ctx.getPackageName()) || !seen.add(pkg)) continue;
                JSObject app = new JSObject();
                app.put("package", pkg);
                app.put("name", String.valueOf(r.loadLabel(pm)));
                app.put("icon", iconPng(r.loadIcon(pm)));
                ApplicationInfo info = r.activityInfo.applicationInfo;
                app.put("system", (info.flags & ApplicationInfo.FLAG_SYSTEM) != 0 && (info.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0);
                apps.put(app);
            }
            JSObject out = new JSObject();
            out.put("apps", apps);
            call.resolve(out);
        });
    }

    /**
     * Minutes each app was in front, per local day, from `from` (ms) until now: { "com.x": { "2026-12-22": 37 } }.
     * Built from the app's foreground and background events, split at midnight, so it matches what
     * Android's own Digital Wellbeing shows closely. Android keeps these events for about a week.
     */
    @PluginMethod
    public void usage(PluginCall call) {
        if (!granted()) {
            call.reject("Usage access is off", "NO_ACCESS");
            return;
        }
        long from = call.getLong("from", startOfDay(System.currentTimeMillis()));
        JSArray pkgArray = call.getArray("packages", new JSArray());
        Set<String> wanted = new HashSet<>();
        try {
            for (int i = 0; i < pkgArray.length(); i++) wanted.add(pkgArray.getString(i));
        } catch (JSONException e) {
            call.reject("packages must be strings");
            return;
        }
        getBridge().execute(() -> {
            long now = System.currentTimeMillis();
            UsageStatsManager usm = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
            UsageEvents events = usm.queryEvents(from, now);
            Map<String, Long> openSince = new HashMap<>();
            Map<String, Map<String, Long>> totals = new HashMap<>();
            UsageEvents.Event e = new UsageEvents.Event();
            while (events.hasNextEvent()) {
                events.getNextEvent(e);
                int type = e.getEventType();
                long at = e.getTimeStamp();
                if (type == UsageEvents.Event.SCREEN_NON_INTERACTIVE || type == UsageEvents.Event.DEVICE_SHUTDOWN) {
                    // Screen off: whatever was open stops counting.
                    for (Map.Entry<String, Long> open : openSince.entrySet()) add(totals, open.getKey(), open.getValue(), at);
                    openSince.clear();
                    continue;
                }
                String pkg = e.getPackageName();
                if (pkg == null || !wanted.contains(pkg)) continue;
                if (type == UsageEvents.Event.ACTIVITY_RESUMED) {
                    if (!openSince.containsKey(pkg)) openSince.put(pkg, at);
                } else if (type == UsageEvents.Event.ACTIVITY_PAUSED || type == UsageEvents.Event.ACTIVITY_STOPPED) {
                    Long start = openSince.remove(pkg);
                    if (start != null) add(totals, pkg, start, at);
                }
            }
            // Still open right now.
            for (Map.Entry<String, Long> open : openSince.entrySet()) add(totals, open.getKey(), open.getValue(), now);

            JSObject out = new JSObject();
            for (Map.Entry<String, Map<String, Long>> app : totals.entrySet()) {
                JSObject days = new JSObject();
                for (Map.Entry<String, Long> day : app.getValue().entrySet()) days.put(day.getKey(), Math.round(day.getValue() / 60000.0));
                out.put(app.getKey(), days);
            }
            JSObject result = new JSObject();
            result.put("usage", out);
            call.resolve(result);
        });
    }

    /** The quota limits for the lock, as JSON from the app (mobile/src/usage.ts). Applies at once. */
    @PluginMethod
    public void setLimits(PluginCall call) {
        JSArray limits = call.getArray("limits", new JSArray());
        LockStore.save(getContext(), limits.toString());
        QuotaLockService svc = QuotaLockService.running;
        if (svc != null) svc.narrow();
        call.resolve();
    }

    /** Whether the quota lock is switched on in Android's Accessibility settings. */
    @PluginMethod
    public void lockStatus(PluginCall call) {
        String enabled = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        String me = getContext().getPackageName() + "/" + QuotaLockService.class.getName();
        String shortMe = getContext().getPackageName() + "/.QuotaLockService";
        boolean on = enabled != null && (enabled.contains(me) || enabled.contains(shortMe));
        JSObject out = new JSObject();
        out.put("enabled", on);
        call.resolve(out);
    }

    /** Opens Android's Accessibility settings, where the person switches the quota lock on. */
    @PluginMethod
    public void openLockSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** App lock on: the recent-apps list doesn't show Keizoku's screen. Below Android 13 this also blocks screenshots. */
    @PluginMethod
    public void hideInRecents(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) getActivity().setRecentsScreenshotEnabled(!on);
            else if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /** Where the lock screen asked the app to go (its Borrow button), once. */
    @PluginMethod
    public void takeRoute(PluginCall call) {
        JSObject out = new JSObject();
        out.put("route", LockStore.takeRoute(getContext()));
        call.resolve(out);
    }

    private boolean granted() {
        Context ctx = getContext();
        AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    /** Adds the time between start and end to each local day it covers. */
    private static void add(Map<String, Map<String, Long>> totals, String pkg, long start, long end) {
        if (end <= start) return;
        Map<String, Long> days = totals.computeIfAbsent(pkg, k -> new HashMap<>());
        long cursor = start;
        while (cursor < end) {
            long dayEnd = startOfDay(cursor) + 24L * 60 * 60 * 1000;
            long slice = Math.min(end, dayEnd) - cursor;
            String key = dayKey(cursor);
            days.put(key, days.getOrDefault(key, 0L) + slice);
            cursor += slice;
        }
    }

    private static long startOfDay(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    private static String dayKey(long ms) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(ms);
    }

    private static String iconPng(Drawable icon) {
        int size = 96;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        icon.setBounds(0, 0, size, size);
        icon.draw(canvas);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        bmp.compress(Bitmap.CompressFormat.PNG, 100, bytes);
        return Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
    }
}
