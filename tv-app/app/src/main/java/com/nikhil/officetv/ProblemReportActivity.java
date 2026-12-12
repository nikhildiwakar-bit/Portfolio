package com.nikhil.officetv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Typeface;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

/**
 * Office TV 4.9 "Problem report" (home screen, bottom right): what this TV recorded about its recent problems
 * (CrashLog: problems, the last meetings, Android's exit reasons, the last crash, notes) with the device, versions
 * and memory, and a QR code of a compact copy that a phone camera can read and send on to the developer. With the
 * remote: Back and Clear are the buttons, Down scrolls the text. The report never contains the TV code, the phone
 * secret or session ids (CrashLog.scrub).
 */
public class ProblemReportActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private UiKit kit;
    private ImageView qr;
    private TextView qrSize, body;
    private Button back;
    private int generation;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        kit = new UiKit(this);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(kit.dp(40), kit.dp(24), kit.dp(40), kit.dp(24));

        page.addView(kit.text("Problem report", 26, UiKit.FG, true), fill(0, 0, 0, kit.dp(4)));
        page.addView(kit.text("What Office TV recorded about recent problems on this TV, for the person who looks after it.",
                15, UiKit.MUTED, false), fill(0, 0, 0, kit.dp(16)));

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        qr = new ImageView(this);
        qr.setScaleType(ImageView.ScaleType.FIT_CENTER);
        qr.setBackground(kit.rounded(0xFFFFFFFF, 0xFFFFFFFF, 8, 0));
        int pad = kit.dp(6);
        qr.setPadding(pad, pad, pad, pad);
        int side = Math.min(kit.dp(300), Math.round(getResources().getDisplayMetrics().heightPixels * 0.5f));
        LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(side, side);
        qlp.setMargins(0, 0, kit.dp(24), 0);
        top.addView(qr, qlp);

        LinearLayout info = new LinearLayout(this);
        info.setOrientation(LinearLayout.VERTICAL);
        info.addView(kit.text("Send it to the developer", 19, UiKit.FG, true), fill(0, 0, 0, kit.dp(6)));
        info.addView(kit.text("Scan the QR code with a phone camera, then share the text it shows (for example on WhatsApp "
                + "or by e-mail).", 16, UiKit.FG, false), fill(0, 0, 0, kit.dp(6)));
        info.addView(kit.text("It is a compressed copy of this report. It never contains the TV code, the phone QR code's "
                + "secret or session ids.", 14, UiKit.MUTED, false), fill(0, 0, 0, kit.dp(6)));
        qrSize = kit.text("", 13, UiKit.MUTED, false);
        info.addView(qrSize, fill(0, 0, 0, kit.dp(14)));
        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        back = kit.button("Back", 15, true, v -> finish());
        Button clear = kit.button("Clear", 15, false, v -> confirmClear());
        buttons.addView(back, wrap(0, 0, kit.dp(10), 0));
        buttons.addView(clear, wrap(0, 0, 0, 0));
        info.addView(buttons, fill(0, 0, 0, 0));
        top.addView(info, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        page.addView(top, fill(0, 0, 0, kit.dp(18)));

        body = kit.text("Preparing the report…", 13, UiKit.FG, false);
        body.setTypeface(Typeface.MONOSPACE);
        body.setLineSpacing(0, 1.05f);
        body.setPadding(kit.dp(14), kit.dp(12), kit.dp(14), kit.dp(12));
        body.setBackground(kit.card());
        page.addView(body, fill(0, 0, 0, 0));

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {UiKit.BG_TOP, UiKit.BG}));
        scroll.addView(page, new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT,
                ScrollView.LayoutParams.WRAP_CONTENT));
        setContentView(scroll);
        back.requestFocus();
        load();
    }

    /** Builds the report and its QR code off the main thread (files, compression, QR encoding). */
    private void load() {
        final int gen = ++generation;
        final Context app = getApplicationContext();
        CrashLog.inBackground(() -> {
            final String report = CrashLog.report(app);
            final String compact = CrashLog.compact(report);
            final Bitmap b = Qr.bitmap(compact, ErrorCorrectionLevel.L);
            ui.post(() -> {
                if (gen != generation || isFinishing()) return;
                body.setText(report.trim());
                if (b != null) {
                    BitmapDrawable d = new BitmapDrawable(getResources(), b);
                    d.setFilterBitmap(false);
                    d.setAntiAlias(false);
                    qr.setImageDrawable(d);
                } else {
                    qr.setImageDrawable(null);
                }
                qrSize.setText("QR code: " + compact.length() + " characters, starts with " + CrashLog.QR_PREFIX);
            });
        });
    }

    private void confirmClear() {
        try {
            new AlertDialog.Builder(this)
                    .setTitle("Clear the problem report?")
                    .setMessage("The problems, meetings, exit reasons, last crash and notes recorded on this TV are deleted.")
                    .setPositiveButton("Clear", (dlg, w) -> {
                        CrashLog.clear(this);
                        body.setText("Preparing the report…");
                        load();
                    })
                    .setNegativeButton("Cancel", null)
                    .show();
        } catch (RuntimeException e) {
            CrashLog.note(this, "Clear dialog: " + e);
        }
    }

    @Override
    protected void onDestroy() {
        generation++;
        ui.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private static LinearLayout.LayoutParams fill(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private static LinearLayout.LayoutParams wrap(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }
}
