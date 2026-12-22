package in.mohammedyaseenagha.keizoku;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Home-screen widget: today's progress ("2/5 done today") and the streak. Tapping it opens the app on Today.
 *
 * The app writes the numbers with Capacitor Preferences (key "keizoku.widget", which lands in the
 * "CapacitorStorage" SharedPreferences) through mobile/src/widget.ts:
 * {"day":"2026-12-22","done":2,"total":5,"streak":12,"floor":false}.
 * "day" is the phone's date when it was saved; numbers from an earlier day aren't shown, since today's differ.
 * No entry (signed out, no habits) or a stale one shows the sprout and "Open Keizoku".
 */
public class TodayWidget extends AppWidgetProvider {

    static final String KEY = "keizoku.widget";

    /** Redraws every placed widget; called by WidgetBridgePlugin after the app saves new numbers. */
    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class));
        for (int id : ids) draw(context, manager, id);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(context, manager, id);
    }

    private static JSONObject todaysEntry(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY, null);
            if (raw == null) return null;
            JSONObject saved = new JSONObject(raw);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            return today.equals(saved.optString("day")) ? saved : null;
        } catch (Exception ignored) {
            return null; // A damaged entry shows the empty state.
        }
    }

    private static void draw(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        JSONObject entry = todaysEntry(context);

        if (entry == null) {
            views.setViewVisibility(R.id.widget_progress, View.GONE);
            views.setViewVisibility(R.id.widget_empty, View.VISIBLE);
            views.setContentDescription(R.id.widget_root, "Open Keizoku");
        } else {
            int total = Math.max(0, entry.optInt("total", 0));
            int done = Math.min(total, Math.max(0, entry.optInt("done", 0)));
            int streak = Math.max(0, entry.optInt("streak", 0));
            boolean floor = entry.optBoolean("floor", false);
            boolean allDone = total > 0 && done == total;

            int chalk = context.getColor(R.color.widget_chalk);
            int lime = context.getColor(R.color.widget_lime);
            int muted = context.getColor(R.color.widget_muted);

            views.setViewVisibility(R.id.widget_empty, View.GONE);
            views.setViewVisibility(R.id.widget_progress, View.VISIBLE);

            if (total == 0) {
                views.setTextViewText(R.id.widget_count, "—");
                views.setTextColor(R.id.widget_count, muted);
                views.setTextViewText(R.id.widget_line, "Nothing due today");
                views.setTextColor(R.id.widget_line, muted);
                views.setViewVisibility(R.id.widget_bar, View.INVISIBLE);
            } else {
                views.setTextViewText(R.id.widget_count, done + "/" + total);
                views.setTextColor(R.id.widget_count, allDone ? lime : chalk);
                views.setTextViewText(R.id.widget_line, allDone ? "All done" : "done today");
                views.setTextColor(R.id.widget_line, allDone ? lime : muted);
                views.setViewVisibility(R.id.widget_bar, View.VISIBLE);
                views.setProgressBar(R.id.widget_bar, total, done, false);
            }

            views.setViewVisibility(R.id.widget_easy, floor ? View.VISIBLE : View.GONE);
            String streakText = streak > 0 ? streak + "-day streak" : "Start a streak";
            views.setTextViewText(R.id.widget_streak, streakText);

            String said = total == 0
                    ? "Nothing due today"
                    : allDone ? "All " + total + " habits done today" : done + " of " + total + " habits done today";
            views.setContentDescription(R.id.widget_root, said + (floor ? ", easy day" : "") + ". " + streakText + ".");
        }

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent open = new Intent(context, MainActivity.class);
        views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, flags));

        manager.updateAppWidget(id, views);
    }
}
