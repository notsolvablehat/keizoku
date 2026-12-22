package in.mohammedyaseenagha.keizoku;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import java.util.List;

/**
 * The quota lock. Android tells it only which app came to the front, and only for apps that have a
 * quota (packageNames is narrowed to those). It can't read anything on screen (no window content).
 * When an app's monthly pool is used up, it shows Keizoku's lock screen over it. Nothing is sent anywhere.
 */
public class QuotaLockService extends AccessibilityService {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String watching;
    private final Runnable recheck = () -> { if (watching != null) check(watching); };

    @Override
    protected void onServiceConnected() {
        narrow();
    }

    /** Listen to the quota apps only. Called again by the app whenever its limits change. */
    void narrow() {
        AccessibilityServiceInfo info = getServiceInfo();
        if (info == null) return;
        List<LockStore.Limit> limits = LockStore.limits(this);
        String[] pkgs = new String[limits.size()];
        for (int i = 0; i < pkgs.length; i++) pkgs[i] = limits.get(i).pkg;
        // No quota apps yet: listen to Keizoku itself only, so nothing else is ever seen.
        info.packageNames = pkgs.length > 0 ? pkgs : new String[] { getPackageName() };
        info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED;
        info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
        info.notificationTimeout = 300;
        setServiceInfo(info);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || event.getPackageName() == null) return;
        String pkg = event.getPackageName().toString();
        handler.removeCallbacks(recheck);
        watching = LockStore.find(this, pkg) != null ? pkg : null;
        if (watching != null) check(pkg);
    }

    private void check(String pkg) {
        LockStore.Limit l = LockStore.find(this, pkg);
        if (l == null) return;
        long now = System.currentTimeMillis();
        long since = l.since;
        long leftMs = l.leftMinutes * 60_000L;
        if (l.resetAt > 0 && now >= l.resetAt) {
            // A new month started since Keizoku last opened: the new pool applies.
            since = l.resetAt;
            leftMs = l.nextLeftMinutes * 60_000L;
        }
        long usedSince = UsageMath.foregroundMs(this, pkg, since, now);
        long remaining = leftMs - usedSince;
        if (remaining <= 0) {
            boolean newMonth = l.resetAt > 0 && now >= l.resetAt;
            int pool = newMonth ? l.nextLeftMinutes : l.poolMinutes;
            int used = (newMonth ? 0 : l.usedMinutes) + (int) (usedSince / 60000);
            Intent lock = new Intent(this, LockActivity.class)
                .putExtra("app", l.app)
                .putExtra("package", l.pkg)
                .putExtra("quotaId", l.quotaId)
                .putExtra("poolMinutes", pool)
                .putExtra("usedMinutes", Math.max(used, pool))
                .putExtra("resetAt", newMonth ? 0L : l.resetAt)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            startActivity(lock);
            watching = null;
        } else {
            // Still open: look again the moment the pool would run out (and at least every minute).
            handler.postDelayed(recheck, Math.min(remaining + 500, 60_000));
        }
    }

    @Override
    public void onInterrupt() {
        handler.removeCallbacks(recheck);
    }

    /** The running service, if Android has it connected, so new limits apply at once. */
    static QuotaLockService running;

    @Override
    public void onCreate() {
        super.onCreate();
        running = this;
    }

    @Override
    public void onDestroy() {
        running = null;
        handler.removeCallbacks(recheck);
        super.onDestroy();
    }
}
