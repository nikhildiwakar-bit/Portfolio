package com.nikhil.officetv;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.nikhil.officetv.sos.SosPolicy;

/**
 * Office TV 5.0: the earthquake SOS screen on the TV (PROTOCOL.md section 12). Full screen over everything, also over a
 * running screen share or phone mirror, also on a locked or sleeping screen. Flashing red with very large white text
 * for SOS, the same titled "DRILL – practice" for a drill, steady red for an SOS that was raised over an hour before the
 * TV got it, green "All clear" for 30 s. The remote cannot end it (Back, OK, Home: SosManager brings it back within 3
 * s); only an admin's "All clear" does. What it shows comes from {@link SosManager#view}.
 */
public class SosActivity extends Activity {
    private static final int RED = Color.parseColor("#D50000");
    private static final int DARK_RED = Color.parseColor("#5A0000");
    private static final int GREEN = Color.parseColor("#1B7F3B");
    private static final long FLASH_MS = 600;

    private static volatile boolean resumed;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private LinearLayout root;
    private TextView title, line1, line2, hindi, from;
    private SosPolicy.Screen shown;
    private boolean flashOn;
    private final Runnable flash = new Runnable() {
        @Override
        public void run() {
            if (shown == SosPolicy.Screen.SOS || shown == SosPolicy.Screen.DRILL) {
                flashOn = !flashOn;
                root.setBackgroundColor(flashOn ? RED : DARK_RED);
                handler.postDelayed(this, FLASH_MS);
            }
        }
    };
    private final Runnable changed = () -> handler.post(this::refresh);

    static boolean resumed() {
        return resumed;
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        build();
    }

    private void build() {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float big = Math.min(dm.widthPixels, dm.heightPixels * 1.6f);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        int pad = Math.round(big * 0.03f);
        root.setPadding(pad, pad, pad, pad);
        root.setBackgroundColor(RED);
        title = text(big * 0.085f, true);
        line1 = text(big * 0.038f, true);
        line2 = text(big * 0.032f, false);
        hindi = text(big * 0.04f, true);
        from = text(big * 0.024f, false);
        root.addView(title, lp(0));
        root.addView(line1, lp(Math.round(big * 0.03f)));
        root.addView(hindi, lp(Math.round(big * 0.02f)));
        root.addView(line2, lp(Math.round(big * 0.02f)));
        root.addView(from, lp(Math.round(big * 0.04f)));
        root.setKeepScreenOn(true);
        setContentView(root);
        immersive();
    }

    private TextView text(float px, boolean bold) {
        TextView t = new TextView(this);
        t.setTextColor(Color.WHITE);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px);
        t.setGravity(Gravity.CENTER);
        t.setTypeface(Typeface.create("sans-serif", bold ? Typeface.BOLD : Typeface.NORMAL));
        t.setShadowLayer(px / 12f, 0, 0, Color.BLACK);
        return t;
    }

    private static LinearLayout.LayoutParams lp(int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, top, 0, 0);
        return p;
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private void refresh() {
        SosManager.View v = SosManager.view();
        if (v.screen == SosPolicy.Screen.NONE) {
            DebugHooks.event("sos=screen closed");
            finish();
            return;
        }
        String at = SosManager.hhmm(v.ts);
        String by = v.by == null || v.by.isEmpty() ? "" : v.by;
        boolean wasFlashing = shown == SosPolicy.Screen.SOS || shown == SosPolicy.Screen.DRILL;
        shown = v.screen;
        switch (v.screen) {
            case CLEAR:
                root.setBackgroundColor(GREEN);
                title.setText("All clear");
                line1.setText("The emergency is over. Follow your teacher's instructions.");
                hindi.setText("सब ठीक है। ख़तरा टल गया है।");
                line2.setText("");
                from.setText("All clear from " + by + " at " + at);
                break;
            case SOS_OLD:
                root.setBackgroundColor(DARK_RED);
                title.setText("SOS was raised at " + at);
                line1.setText("Leave the building calmly. Follow your teacher.");
                hindi.setText("भूकंप! शांति से बाहर निकलें।");
                line2.setText("EARTHQUAKE – SOS. Wait for the all clear from the school.");
                from.setText("Sent by " + by + " at " + at);
                break;
            case DRILL:
                title.setText("DRILL – practice");
                line1.setText("Leave the building calmly. Follow your teacher.");
                hindi.setText("भूकंप अभ्यास: शांति से बाहर निकलें।");
                line2.setText("This is a practice earthquake drill.");
                from.setText("Sent by " + by + " at " + at);
                break;
            case SOS:
            default:
                title.setText("EARTHQUAKE – SOS");
                line1.setText("Leave the building calmly. Follow your teacher.");
                hindi.setText("भूकंप! शांति से बाहर निकलें।");
                line2.setText(v.siren ? "" : "The siren stopped after 60 minutes. Wait for the all clear from the school.");
                from.setText("Sent by " + by + " at " + at);
                break;
        }
        line2.setVisibility(line2.getText().length() == 0 ? View.GONE : View.VISIBLE);
        boolean flashing = shown == SosPolicy.Screen.SOS || shown == SosPolicy.Screen.DRILL;
        if (flashing && !wasFlashing) {
            handler.removeCallbacks(flash);
            handler.post(flash);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        SosManager.setScreenListener(changed);
        immersive();
        refresh();
        if (!isFinishing()) DebugHooks.event("sos=screen resumed screen=" + shown);
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (!isChangingConfigurations()) SosManager.setScreenListener(null);
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    /** The remote cannot end the alarm: Back, OK, the volume and mute keys and the rest do nothing here. */
    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        return true;
    }

    @Override
    public boolean onKeyUp(int keyCode, KeyEvent event) {
        return true;
    }

    @Override
    public boolean onKeyLongPress(int keyCode, KeyEvent event) {
        return true;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Ignored on purpose (only an admin's All clear ends it).
    }
}
