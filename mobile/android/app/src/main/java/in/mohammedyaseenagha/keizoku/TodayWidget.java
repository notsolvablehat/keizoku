package in.mohammedyaseenagha.keizoku;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Home-screen widget: today's progress ("2/5 done today"), the streak, and today's garden. Tapping it opens the app on Today.
 *
 * The app writes the numbers with Capacitor Preferences (key "keizoku.widget", which lands in the
 * "CapacitorStorage" SharedPreferences) through mobile/src/widget.ts:
 * {"day":"2026-12-22","done":2,"total":5,"streak":12,"floor":false,
 * "garden":"<png>","gardenWide":"<png>"}: the two pictures are base64, one drawn pixel per pixel.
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

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        draw(context, manager, id); // Resized: the garden is cut to the new shape.
    }

    /** The garden cut to the widget's shape from the bottom up, then enlarged in whole steps so the pixels stay sharp. */
    private static Bitmap garden(Context context, AppWidgetManager manager, int id, JSONObject entry) {
        try {
            Bundle size = manager.getAppWidgetOptions(id);
            int w = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0), h = size.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            // The room left under the two lines of text, inside the padding.
            float shape = (w > 0 ? w - 28 : 130) / (float) Math.max(36, (h > 0 ? h : 150) - 28 - 62);
            byte[] png = Base64.decode(entry.optString(shape > 2.6f ? "gardenWide" : "garden"), Base64.DEFAULT);
            Bitmap small = BitmapFactory.decodeByteArray(png, 0, png.length);
            if (small == null) return null;
            // Taller than the picture: clear sky above it. Flatter: the earth's lowest rows go first.
            int tall = Math.max(28, Math.min(200, Math.round(small.getWidth() / shape)));
            int k = Math.max(2, 560 / small.getWidth());
            Bitmap out = Bitmap.createBitmap(small.getWidth() * k, tall * k, Bitmap.Config.ARGB_8888);
            int top = tall >= small.getHeight() ? (tall - small.getHeight()) * k : -Math.min(8, small.getHeight() - tall) * k;
            Paint sharp = new Paint();
            sharp.setFilterBitmap(false);
            new Canvas(out).drawBitmap(small, null, new Rect(0, top, out.getWidth(), top + small.getHeight() * k), sharp);
            return out;
        } catch (Exception ignored) {
            return null; // No picture is better than a broken widget.
        }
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
            int muted = context.getColor(R.color.lock_soft);

            views.setViewVisibility(R.id.widget_empty, View.GONE);
            views.setViewVisibility(R.id.widget_progress, View.VISIBLE);

            views.setTextViewText(R.id.widget_count, total == 0 ? "—" : done + "/" + total);
            views.setTextColor(R.id.widget_count, total == 0 ? muted : allDone ? lime : chalk);
            views.setTextViewText(R.id.widget_line, total == 0 ? "nothing due" : allDone ? "all done" : floor ? "easy day" : "done today");
            views.setTextColor(R.id.widget_line, allDone || floor ? lime : muted);
            Bitmap garden = total == 0 ? null : garden(context, manager, id, entry);
            views.setImageViewBitmap(R.id.widget_garden, garden);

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
