package in.mohammedyaseenagha.keizoku;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/** Shown over an app whose monthly pool is empty: go home, or borrow time in Keizoku (it costs double next month). */
public class LockActivity extends Activity {
    private static final String[] LINES = {
        "Future you says thanks.",
        "Boredom is where the good ideas start.",
        "You set this limit on a calmer day. Trust that version of you.",
        "Nothing in there is going anywhere.",
        "Go do one tiny thing instead.",
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.setStatusBarColor(0xFF141414);
        w.setNavigationBarColor(0xFF141414);
        setContentView(R.layout.activity_lock);
        // Newer Android versions skip onBackPressed and ask here instead.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goHome);
        }

        // Keep clear of the status and gesture bars.
        View root = findViewById(R.id.lock_root);
        int pad = root.getPaddingLeft();
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(pad, pad + bars.top, pad, pad + bars.bottom);
            return insets;
        });

        String app = getIntent().getStringExtra("app");
        String pkg = getIntent().getStringExtra("package");
        String quotaId = getIntent().getStringExtra("quotaId");
        int pool = getIntent().getIntExtra("poolMinutes", 0);
        int used = getIntent().getIntExtra("usedMinutes", 0);
        long resetAt = getIntent().getLongExtra("resetAt", 0);

        try {
            ((ImageView) findViewById(R.id.lock_icon)).setImageDrawable(getPackageManager().getApplicationIcon(pkg));
        } catch (PackageManager.NameNotFoundException | NullPointerException e) {
            ((ImageView) findViewById(R.id.lock_icon)).setImageResource(R.drawable.widget_sprout);
        }
        ((TextView) findViewById(R.id.lock_title)).setText(app + " is resting");
        ((TextView) findViewById(R.id.lock_body)).setText("This month's time for " + app + " is used up. You picked that number. It's a good one.");
        ((TextView) findViewById(R.id.lock_used)).setText(pool > 0 ? minutes(used) + " of " + minutes(pool) + " used" : "This month's pool is used up");
        if (resetAt > 0) {
            long days = Math.max(1, TimeUnit.MILLISECONDS.toDays(resetAt - System.currentTimeMillis() + TimeUnit.HOURS.toMillis(12)));
            String date = new SimpleDateFormat("d MMM", Locale.getDefault()).format(resetAt);
            ((TextView) findViewById(R.id.lock_opens)).setText("Opens " + date + (days == 1 ? ", tomorrow" : ", in " + days + " days"));
        }
        ((TextView) findViewById(R.id.lock_quote)).setText(LINES[(int) (System.currentTimeMillis() / 60000 % LINES.length)]);

        ((Button) findViewById(R.id.lock_close)).setOnClickListener(v -> goHome());
        ((Button) findViewById(R.id.lock_borrow)).setOnClickListener(v -> {
            LockStore.setRoute(this, "/quotas?borrow=" + quotaId);
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
            finish();
        });
    }

    private static String minutes(int m) {
        int h = m / 60, r = m % 60;
        if (h == 0) return r + "m";
        return r == 0 ? h + "h" : h + "h " + r + "m";
    }

    private void goHome() {
        startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }

    @Override
    public void onBackPressed() {
        // Back goes home, never back into the locked app.
        goHome();
    }
}
