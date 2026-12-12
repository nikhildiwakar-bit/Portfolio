package com.nikhil.officetv;

import android.app.Activity;
import android.os.Handler;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Office TV 5.1: "who is sharing" over the picture (CastActivity, PhoneMirrorActivity). A large pill at the top centre
 * ("Nikhil Diwakar is sharing" and a second line), or a small semi-transparent label in the top-right corner. Plain
 * views on top of the WebView / SurfaceView: no focus, no touch, no keys (the remote keeps working as before).
 * Below the receiver page's own "TV camera on" pill (top right, 3 % from the top), so both stay readable.
 */
final class PresenterBanner {
    private final Handler ui;
    private final LinearLayout big;
    private final TextView bigTitle, bigDetail, small;
    private Runnable pending;

    PresenterBanner(Activity a, FrameLayout root, UiKit kit, Handler ui) {
        this.ui = ui;
        DisplayMetrics dm = a.getResources().getDisplayMetrics();
        int w = dm.widthPixels, h = dm.heightPixels;

        big = new LinearLayout(a);
        big.setOrientation(LinearLayout.VERTICAL);
        big.setGravity(Gravity.CENTER_HORIZONTAL);
        big.setBackground(kit.rounded(0xE60B1220, UiKit.ACCENT, 28, 2));
        big.setPadding(kit.dp(30), kit.dp(14), kit.dp(30), kit.dp(16));
        bigTitle = kit.text("", 30, UiKit.FG, true);
        bigTitle.setGravity(Gravity.CENTER);
        bigTitle.setSingleLine(true);
        bigTitle.setEllipsize(TextUtils.TruncateAt.END);
        big.addView(bigTitle, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT));
        bigDetail = kit.text("", 18, UiKit.MUTED, false);
        bigDetail.setGravity(Gravity.CENTER);
        bigDetail.setSingleLine(true);
        bigDetail.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        dlp.topMargin = kit.dp(2);
        big.addView(bigDetail, dlp);
        big.setMinimumWidth(Math.round(w * 0.28f));
        FrameLayout.LayoutParams blp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        blp.topMargin = Math.round(h * 0.04f);
        blp.leftMargin = blp.rightMargin = Math.round(w * 0.08f);
        big.setVisibility(View.GONE);
        quiet(big);
        root.addView(big, blp);

        small = kit.text("", 15, 0xE6F1F5F9, true);
        small.setSingleLine(true);
        small.setEllipsize(TextUtils.TruncateAt.END);
        small.setMaxWidth(Math.round(w * 0.4f));
        small.setBackground(kit.rounded(0x8C000000, 0, 12, 0));
        small.setPadding(kit.dp(14), kit.dp(6), kit.dp(14), kit.dp(7));
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        slp.topMargin = Math.round(h * 0.10f);
        slp.rightMargin = Math.round(w * 0.03f);
        small.setVisibility(View.GONE);
        quiet(small);
        root.addView(small, slp);
    }

    private static void quiet(View v) {
        v.setFocusable(false);
        v.setClickable(false);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
    }

    /** Above everything added to the screen since (the WebView of a new session). */
    void toFront() {
        big.bringToFront();
        small.bringToFront();
    }

    /** The large pill: title, and a second line (none if empty). */
    void showBig(String title, String detail) {
        cancel();
        bigTitle.setText(title);
        bigDetail.setText(detail);
        bigDetail.setVisibility(detail == null || detail.isEmpty() ? View.GONE : View.VISIBLE);
        small.setVisibility(View.GONE);
        big.setVisibility(View.VISIBLE);
        toFront();
    }

    /** The small corner label for the rest of the meeting. */
    void showSmall(String text) {
        cancel();
        small.setText(text);
        big.setVisibility(View.GONE);
        small.setVisibility(View.VISIBLE);
        toFront();
    }

    void hide() {
        cancel();
        big.setVisibility(View.GONE);
        small.setVisibility(View.GONE);
    }

    /** Runs r after ms on the UI thread, unless the banner changes first. */
    void later(final Runnable r, long ms) {
        cancel();
        pending = new Runnable() {
            @Override
            public void run() {
                if (pending != this) return;
                pending = null;
                r.run();
            }
        };
        ui.postDelayed(pending, ms);
    }

    private void cancel() {
        if (pending != null) ui.removeCallbacks(pending);
        pending = null;
    }

    /** What shows now, for tests and logs: "big", "small" or "none". */
    String mode() {
        if (big.getVisibility() == View.VISIBLE) return "big";
        if (small.getVisibility() == View.VISIBLE) return "small";
        return "none";
    }
}
