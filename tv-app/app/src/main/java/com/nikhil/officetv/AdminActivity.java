package com.nikhil.officetv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.nikhil.officetv.relay.SosPublisher;
import com.nikhil.officetv.sos.SosCrypto;
import com.nikhil.officetv.sos.SosKeys;
import com.nikhil.officetv.sos.SosMessage;

import java.security.PrivateKey;
import java.security.PublicKey;

/**
 * Office TV 5.0, admin phone (PROTOCOL.md section 12): sets this phone up as an admin from an admin QR code, and sends
 * the earthquake SOS, the all clear or a practice drill to every TV, or makes an admin QR code for another admin. Every
 * action asks the admin's PIN: the school's private key is stored only encrypted with it (Prefs.admin) and is decrypted
 * in memory for one action. Opened by the admin QR link (officetv://admin/1?..., or the https admin page) or from the
 * admin card on the phone screen (PhoneSendActivity) with {@link #EXTRA_ACTION}.
 */
public class AdminActivity extends Activity {
    static final String EXTRA_ACTION = "action";
    static final String SOS = SosMessage.SOS, CLEAR = SosMessage.CLEAR, DRILL = SosMessage.DRILL;
    static final String CREATE = "create", REMOVE = "remove";
    private static final long HOLD_MS = 2000;
    private static final int MAX_FAILS = 5;
    private static final long FAIL_WAIT_MS = 60000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private UiKit ui;
    private LinearLayout page;
    private String action;
    private SosCrypto.AdminBlob setupBlob;
    private PrivateKey key;
    private volatile boolean busy;

    /** Opens the admin screen for an action from the phone screen. */
    static void open(Context c, String action) {
        c.startActivity(new Intent(c, AdminActivity.class).putExtra(EXTRA_ACTION, action));
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // No screenshots or recents thumbnails of PINs and admin QR codes.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        ui = new UiKit(this, 1f);
        handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    @Override
    protected void onDestroy() {
        key = null;
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void handle(Intent intent) {
        key = null;
        Uri data = intent == null ? null : intent.getData();
        if (data != null) {
            setupBlob = SosCrypto.AdminBlob.parse(data.toString());
            action = "setup";
            if (setupBlob == null) {
                message("This admin QR code is incomplete", "Scan the admin QR code again, or ask for a new one.", null);
            } else {
                showSetup(null);
            }
            return;
        }
        action = intent == null ? null : intent.getStringExtra(EXTRA_ACTION);
        if (action == null) action = SOS;
        if (Prefs.admin(this) == null) {
            message("This phone is not an admin", "To send an earthquake SOS, set up this phone as an admin: scan the "
                    + "admin QR code with the camera (ask the school's Office TV admin).", null);
            return;
        }
        if (REMOVE.equals(action)) {
            confirmRemove();
            return;
        }
        askPin(null);
    }

    // ---------------------------------------------------------------- pages

    private void startPage(String eyebrow, String title, int titleColor) {
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(ui.dp(20), ui.dp(24), ui.dp(20), ui.dp(24));
        TextView e = ui.text(eyebrow, 12, UiKit.ACCENT, true);
        e.setLetterSpacing(0.14f);
        page.addView(e, fill(0, 0, 0, ui.dp(6)));
        page.addView(ui.text(title, 24, titleColor, true), fill(0, 0, 0, ui.dp(14)));
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {UiKit.BG_TOP, UiKit.BG}));
        scroll.addView(page, new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT, ScrollView.LayoutParams.WRAP_CONTENT));
        setContentView(scroll);
    }

    private TextView para(String s, int color) {
        TextView t = ui.text(s, 16, color, false);
        page.addView(t, fill(0, 0, 0, ui.dp(12)));
        return t;
    }

    private EditText pinField(String hint) {
        EditText e = new EditText(this);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        e.setFilters(new InputFilter[] {new InputFilter.LengthFilter(12)});
        e.setHint(hint);
        e.setTextSize(TypedValue.COMPLEX_UNIT_PX, ui.sp(24));
        e.setTextColor(UiKit.FG);
        e.setHintTextColor(UiKit.MUTED);
        e.setGravity(Gravity.CENTER);
        e.setSingleLine(true);
        page.addView(e, fill(0, 0, 0, ui.dp(12)));
        return e;
    }

    private Button button(String label, boolean primary, View.OnClickListener l) {
        Button b = ui.button(label, 18, primary, l);
        b.setFocusableInTouchMode(false);
        b.setPadding(ui.dp(18), ui.dp(14), ui.dp(18), ui.dp(14));
        page.addView(b, fill(0, 0, 0, ui.dp(10)));
        return b;
    }

    private Button redButton(String label, View.OnClickListener l) {
        Button b = button(label, true, l);
        b.setBackground(ui.rounded(Color.parseColor("#C62828"), Color.parseColor("#FF8A80"), 14, 2));
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_PX, ui.sp(22));
        b.setPadding(ui.dp(18), ui.dp(26), ui.dp(18), ui.dp(26));
        return b;
    }

    private void message(String title, String text, String retryAction) {
        startPage("OFFICE TV ADMIN", title, UiKit.FG);
        para(text, UiKit.MUTED);
        if (retryAction != null) button("Try again", true, v -> { action = retryAction; askPin(null); });
        button("Close", false, v -> finish());
    }

    // ---------------------------------------------------------------- set up from the admin QR code

    private void showSetup(String error) {
        startPage("OFFICE TV ADMIN", "Set up this phone as an admin", UiKit.FG);
        para("Admin: " + setupBlob.label, UiKit.FG);
        para("This phone will be able to send an earthquake SOS to every Office TV in the school, and to stop it. "
                + "Type the PIN that came with this admin QR code.", UiKit.MUTED);
        final TextView err = para(error == null ? "" : error, UiKit.BAD);
        err.setVisibility(error == null ? View.GONE : View.VISIBLE);
        final EditText pin = pinField("PIN");
        button("Set up", true, v -> {
            if (busy) return;
            final String p = pin.getText().toString();
            if (tooManyFails(err)) return;
            hideKeyboard(pin);
            err.setVisibility(View.VISIBLE);
            err.setTextColor(UiKit.MUTED);
            err.setText("Checking the PIN…");
            busy = true;
            work(() -> {
                final String problem = checkSetup(setupBlob, p);
                handler.post(() -> {
                    busy = false;
                    if (problem != null) {
                        showSetup(problem);
                        return;
                    }
                    Prefs.setAdmin(this, setupBlob);
                    Prefs.setPinFailures(this, 0);
                    message("This phone is an admin now", "Admin: " + setupBlob.label + ". Open Office TV on this phone "
                            + "to send an earthquake SOS, the all clear or a practice drill. Every action asks your PIN. "
                            + "Keep the PIN to yourself.", null);
                });
            });
        });
        button("Cancel", false, v -> finish());
    }

    /** Null when the PIN opens the blob and it holds this school's key; else what to tell the person. */
    private String checkSetup(SosCrypto.AdminBlob b, String pin) {
        byte[] plain = b.decrypt(pin);
        if (plain == null) {
            failedPin();
            return "Wrong PIN. Try again.";
        }
        try {
            PrivateKey k = SosCrypto.privateKey(plain);
            PublicKey school = SosCrypto.publicKey(SosKeys.PUBLIC_KEY);
            if (SosKeys.PLACEHOLDER || !SosCrypto.matches(k, school)) {
                return SosKeys.PLACEHOLDER
                        ? "This Office TV version has no school SOS key yet. Install the school's Office TV version, then scan again."
                        : "This admin QR code is for another school key than this Office TV version. Update Office TV, or ask for a new admin QR code.";
            }
            return null;
        } catch (Exception e) {
            return "This admin QR code does not hold a valid key.";
        }
    }

    // ---------------------------------------------------------------- PIN

    private boolean tooManyFails(TextView err) {
        int fails = Prefs.pinFailures(this);
        long left = Prefs.pinFailedAt(this) + FAIL_WAIT_MS - System.currentTimeMillis();
        if (fails >= MAX_FAILS && left > 0) {
            err.setVisibility(View.VISIBLE);
            err.setTextColor(UiKit.BAD);
            err.setText("Too many wrong PINs. Wait " + (left / 1000 + 1) + " seconds.");
            return true;
        }
        return false;
    }

    private void failedPin() {
        Prefs.setPinFailures(this, Prefs.pinFailures(this) + 1);
    }

    private String actionTitle() {
        switch (action) {
            case CLEAR: return "All clear";
            case DRILL: return "Practice drill";
            case CREATE: return "Admin QR code for another person";
            default: return "Earthquake SOS";
        }
    }

    private void askPin(String error) {
        final SosCrypto.AdminBlob blob = Prefs.admin(this);
        if (blob == null) {
            finish();
            return;
        }
        startPage("OFFICE TV ADMIN · " + blob.label.toUpperCase(java.util.Locale.ROOT), actionTitle(),
                SOS.equals(action) ? UiKit.BAD : UiKit.FG);
        if (SosKeys.PLACEHOLDER) para("This Office TV version has no school SOS key yet: TVs will not react.", UiKit.WARN);
        para("Type your admin PIN.", UiKit.MUTED);
        final TextView err = para(error == null ? "" : error, UiKit.BAD);
        err.setVisibility(error == null ? View.GONE : View.VISIBLE);
        final EditText pin = pinField("PIN");
        button("Continue", true, v -> {
            if (busy) return;
            if (tooManyFails(err)) return;
            final String p = pin.getText().toString();
            hideKeyboard(pin);
            err.setVisibility(View.VISIBLE);
            err.setTextColor(UiKit.MUTED);
            err.setText("Checking the PIN…");
            busy = true;
            work(() -> {
                byte[] plain = blob.decrypt(p);
                PrivateKey k = null;
                if (plain != null) {
                    try {
                        k = SosCrypto.privateKey(plain);
                    } catch (Exception ignored) {
                    }
                } else {
                    failedPin();
                }
                final PrivateKey got = k;
                handler.post(() -> {
                    busy = false;
                    if (got == null) {
                        askPin("Wrong PIN. Try again.");
                        return;
                    }
                    Prefs.setPinFailures(this, 0);
                    key = got;
                    afterPin(blob);
                });
            });
        });
        button("Cancel", false, v -> finish());
        pin.requestFocus();
    }

    private void afterPin(SosCrypto.AdminBlob blob) {
        switch (action) {
            case CREATE:
                showCreate(blob, null);
                return;
            case CLEAR:
                confirmThen("Send ALL CLEAR to every TV?", "The SOS screens and sirens stop on every Office TV.", "Send all clear");
                return;
            case DRILL:
                confirmThen("Start a practice drill on every TV?", "Every Office TV shows \"DRILL – practice\" with a siren "
                        + "for 60 seconds. Send ALL CLEAR when the drill is over.", "Start drill");
                return;
            default:
                if (touchExploration()) {
                    confirmThen("Send EARTHQUAKE SOS to every TV now?", "Every Office TV shows the alarm with a siren until "
                            + "an admin sends ALL CLEAR.", "Send SOS");
                } else {
                    showHold();
                }
        }
    }

    private boolean touchExploration() {
        try {
            AccessibilityManager am = (AccessibilityManager) getSystemService(Context.ACCESSIBILITY_SERVICE);
            return am != null && am.isTouchExplorationEnabled();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private void confirmThen(String title, String text, String yes) {
        startPage("OFFICE TV ADMIN", actionTitle(), UiKit.FG);
        para(text, UiKit.MUTED);
        try {
            new AlertDialog.Builder(this).setTitle(title).setMessage(text)
                    .setPositiveButton(yes, (d, w) -> send())
                    .setNegativeButton("Cancel", (d, w) -> finish())
                    .setOnCancelListener(d -> finish())
                    .show();
        } catch (RuntimeException e) {
            send();
        }
    }

    // ---------------------------------------------------------------- SOS: press and hold

    private void showHold() {
        startPage("OFFICE TV ADMIN", "Earthquake SOS", UiKit.BAD);
        para("Every Office TV in the school shows the alarm with a loud siren until an admin sends ALL CLEAR.", UiKit.MUTED);
        final Button b = redButton("HOLD 2 SECONDS TO SEND EARTHQUAKE SOS", null);
        final String idle = b.getText().toString();
        final long[] down = {0};
        final Runnable progress = new Runnable() {
            @Override
            public void run() {
                if (down[0] == 0) return;
                long held = SystemClock.uptimeMillis() - down[0];
                if (held >= HOLD_MS) {
                    down[0] = 0;
                    b.setText("Sending…");
                    send();
                    return;
                }
                b.setText(String.format(java.util.Locale.US, "Keep holding… %.1f s", (HOLD_MS - held) / 1000f));
                handler.postDelayed(this, 50);
            }
        };
        b.setOnTouchListener((v, ev) -> {
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    if (busy) return true;
                    down[0] = SystemClock.uptimeMillis();
                    handler.post(progress);
                    return true;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (down[0] != 0) {
                        down[0] = 0;
                        handler.removeCallbacks(progress);
                        b.setText(idle);
                    }
                    return true;
                default:
                    return true;
            }
        });
        button("Cancel", false, v -> finish());
    }

    // ---------------------------------------------------------------- send

    private void send() {
        final SosCrypto.AdminBlob blob = Prefs.admin(this);
        final PrivateKey k = key;
        if (blob == null || k == null || busy) return;
        busy = true;
        final String kind = action;
        startPage("OFFICE TV ADMIN", SOS.equals(kind) ? "Sending EARTHQUAKE SOS…" : CLEAR.equals(kind)
                ? "Sending ALL CLEAR…" : "Starting the drill…", SOS.equals(kind) ? UiKit.BAD : UiKit.FG);
        para("Sending to every Office TV through the internet. This takes a few seconds.", UiKit.MUTED);
        work(() -> {
            String text;
            String err = null;
            SosPublisher.Result r = null;
            long ts = System.currentTimeMillis();
            try {
                String sid = SosCrypto.schoolId(SosKeys.PUBLIC_KEY);
                SosMessage m = SosMessage.create(kind, blob.label, k, sid, ts, SosMessage.newId());
                r = SosPublisher.publish(SosCrypto.mqttTopic(sid), Prefs.DEFAULT_RELAY, SosCrypto.ntfyTopic(sid),
                        m.toJson(), m.id, Tls.socketFactory(this), 12000);
            } catch (Exception e) {
                err = "Could not sign the message: " + e.getMessage();
            }
            if (r == null) {
                text = err;
            } else {
                text = r.brokersOk + " of " + r.brokersTotal + " message servers accepted it"
                        + (r.ntfyOk ? ", and ntfy.sh" : r.ntfyProblem != null ? " (" + r.ntfyProblem + ")" : "") + ".";
            }
            final SosPublisher.Result res = r;
            final String summary = text;
            Prefs.setSosSent(this, kind, ts, summary);
            handler.post(() -> {
                busy = false;
                key = null;
                showResult(kind, ts, res, summary);
            });
        });
    }

    private void showResult(String kind, long ts, SosPublisher.Result r, String summary) {
        boolean ok = r != null && r.any();
        String what = SOS.equals(kind) ? "EARTHQUAKE SOS" : CLEAR.equals(kind) ? "ALL CLEAR" : "Practice drill";
        startPage("OFFICE TV ADMIN", ok ? what + " sent at " + SosManager.hhmm(ts) : what + " was NOT sent",
                ok ? (CLEAR.equals(kind) ? UiKit.OK : UiKit.FG) : UiKit.BAD);
        para(summary, ok ? UiKit.FG : UiKit.BAD);
        if (!ok) {
            para("This phone could not reach the internet services that carry the alarm. Check mobile data or Wi-Fi and "
                    + "try again, or raise the alarm another way (bell, announcement).", UiKit.MUTED);
            button("Try again", true, v -> { action = kind; askPin(null); });
        } else if (SOS.equals(kind) || DRILL.equals(kind)) {
            para("TVs that are on and online show it within seconds. When it is safe, send ALL CLEAR.", UiKit.MUTED);
            button("ALL CLEAR (stop the alarm)", true, v -> { action = CLEAR; askPin(null); });
        }
        button("Done", false, v -> finish());
    }

    // ---------------------------------------------------------------- admin QR for another person

    private void showCreate(final SosCrypto.AdminBlob mine, String error) {
        startPage("OFFICE TV ADMIN", "Admin QR code for another person", UiKit.FG);
        para("The new admin's phone scans it with the camera and needs the new PIN. Choose a PIN only for them and tell "
                + "it to them in person.", UiKit.MUTED);
        final TextView err = para(error == null ? "" : error, UiKit.BAD);
        err.setVisibility(error == null ? View.GONE : View.VISIBLE);
        final EditText label = new EditText(this);
        label.setHint("Name or role, e.g. Vice Principal");
        label.setSingleLine(true);
        label.setFilters(new InputFilter[] {new InputFilter.LengthFilter(40)});
        label.setTextColor(UiKit.FG);
        label.setHintTextColor(UiKit.MUTED);
        page.addView(label, fill(0, 0, 0, ui.dp(12)));
        final EditText p1 = pinField("New 6-digit PIN");
        final EditText p2 = pinField("The same PIN again");
        button("Make the admin QR code", true, v -> {
            if (busy) return;
            final String l = label.getText().toString().trim();
            final String a = p1.getText().toString(), b = p2.getText().toString();
            if (!SosCrypto.validLabel(l)) {
                showCreate(mine, "Type a name or role (1-40 characters, no '|').");
                return;
            }
            if (!a.matches("[0-9]{6}")) {
                showCreate(mine, "The PIN must be exactly 6 digits.");
                return;
            }
            if (!a.equals(b)) {
                showCreate(mine, "The two PINs are not the same.");
                return;
            }
            final PrivateKey k = key;
            if (k == null) {
                askPin(null);
                return;
            }
            hideKeyboard(p2);
            err.setVisibility(View.VISIBLE);
            err.setTextColor(UiKit.MUTED);
            err.setText("Making the QR code…");
            busy = true;
            work(() -> {
                String link = null;
                try {
                    link = SosCrypto.AdminBlob.encrypt(l, a, k.getEncoded()).httpsLink();
                } catch (Exception ignored) {
                }
                final String made = link;
                handler.post(() -> {
                    busy = false;
                    key = null;
                    if (made == null) showCreate(mine, "Could not make the QR code on this phone.");
                    else showQr(l, made);
                });
            });
        });
        button("Cancel", false, v -> finish());
    }

    private void showQr(String label, String link) {
        startPage("OFFICE TV ADMIN", "Admin QR code: " + label, UiKit.FG);
        ImageView img = new ImageView(this);
        android.graphics.Bitmap b = Qr.bitmap(link);
        if (b != null) {
            BitmapDrawable d = new BitmapDrawable(getResources(), b);
            d.setFilterBitmap(false);
            d.setAntiAlias(false);
            img.setImageDrawable(d);
        }
        img.setBackgroundColor(Color.WHITE);
        img.setPadding(ui.dp(8), ui.dp(8), ui.dp(8), ui.dp(8));
        img.setAdjustViewBounds(true);
        img.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int side = Math.round(Math.min(ui.widthDp, 420) * getResources().getDisplayMetrics().density) - ui.dp(40);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(side, side);
        lp.gravity = Gravity.CENTER_HORIZONTAL;
        lp.setMargins(0, 0, 0, ui.dp(14));
        page.addView(img, lp);
        para("1. On the new admin's Android phone, install Office TV (the same app as the TVs).", UiKit.FG);
        para("2. Scan this code with that phone's camera and open it with Office TV.", UiKit.FG);
        para("3. They type the new PIN you chose. Tell it to them in person.", UiKit.FG);
        para("Anyone with this code and its PIN can raise the alarm on every TV. Do not photograph, send or print it.",
                UiKit.WARN);
        button("Done", true, v -> finish());
    }

    // ---------------------------------------------------------------- remove

    private void confirmRemove() {
        SosCrypto.AdminBlob blob = Prefs.admin(this);
        startPage("OFFICE TV ADMIN", "Remove admin from this phone", UiKit.FG);
        para("Admin: " + (blob == null ? "" : blob.label), UiKit.MUTED);
        button("Remove admin from this phone", true, v -> {
            Prefs.setAdmin(this, null);
            message("Removed", "This phone can no longer send an earthquake SOS. To add it again, scan an admin QR code.", null);
        });
        button("Cancel", false, v -> finish());
    }

    // ---------------------------------------------------------------- helpers

    private void hideKeyboard(View v) {
        try {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(v.getWindowToken(), 0);
        } catch (RuntimeException ignored) {
        }
    }

    private static void work(Runnable r) {
        Thread t = new Thread(r, "otv-admin");
        t.setDaemon(true);
        t.start();
    }

    private static LinearLayout.LayoutParams fill(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }
}
