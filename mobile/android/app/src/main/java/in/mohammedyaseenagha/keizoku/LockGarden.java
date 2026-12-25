package in.mohammedyaseenagha.keizoku;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.View;

/**
 * The lock screen's night garden: a small pixel picture (scripts/android-art.cjs draws it) enlarged without
 * smoothing and standing on the bottom edge, with the roots' glow on top, slowly coming and going.
 */
public class LockGarden extends View {
    private static final int SKY = 0xFF0D1424;
    private final Bitmap night, roots;
    private final Paint sharp = new Paint();
    private final Paint glow = new Paint();
    private final RectF box = new RectF();
    private ValueAnimator pulse;

    public LockGarden(Context context, AttributeSet attrs) {
        super(context, attrs);
        BitmapFactory.Options asIs = new BitmapFactory.Options();
        asIs.inScaled = false;
        night = BitmapFactory.decodeResource(getResources(), R.drawable.lock_night, asIs);
        roots = BitmapFactory.decodeResource(getResources(), R.drawable.lock_roots, asIs);
        sharp.setFilterBitmap(false);
        glow.setFilterBitmap(false);
        glow.setAlpha(200);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        canvas.drawColor(SKY);
        // About 3dp per drawn pixel, more when that wouldn't cover the width.
        float scale = Math.max(Math.round(3 * getResources().getDisplayMetrics().density), (float) Math.ceil(getWidth() / (float) night.getWidth()));
        float left = Math.round((getWidth() - night.getWidth() * scale) / 2), top = getHeight() - night.getHeight() * scale;
        box.set(left, top, left + night.getWidth() * scale, getHeight());
        canvas.drawBitmap(night, null, box, sharp);
        canvas.drawBitmap(roots, null, box, glow);
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        // Stays lit and still when the phone has animations turned off.
        if (!ValueAnimator.areAnimatorsEnabled()) return;
        pulse = ValueAnimator.ofInt(70, 255);
        pulse.setDuration(1800);
        pulse.setRepeatCount(ValueAnimator.INFINITE);
        pulse.setRepeatMode(ValueAnimator.REVERSE);
        pulse.addUpdateListener(a -> {
            // In steps, like the rest of the pixel art, and so the screen isn't redrawn 60 times a second.
            int step = (int) a.getAnimatedValue() / 16 * 16;
            if (step == glow.getAlpha()) return;
            glow.setAlpha(step);
            invalidate();
        });
        pulse.start();
    }

    @Override
    protected void onDetachedFromWindow() {
        if (pulse != null) pulse.cancel();
        super.onDetachedFromWindow();
    }
}
