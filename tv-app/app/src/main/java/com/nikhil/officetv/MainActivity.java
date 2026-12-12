package com.nikhil.officetv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.InputFilter;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.nikhil.officetv.relay.Pairing;
import com.nikhil.officetv.relay.RelayClient;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * The TV's home screen: the TV code and where to enter it, whether the TV is online, the one-time setup
 * (only when something is missing) and three settings. Everything is built in code, scaled to the screen
 * (see UiKit) and usable with the remote's D-pad or by touch. Office TV 4.9+: the 4-digit code stays when Office TV
 * opens; it changes after each meeting (RelayManager, CodeLifetime).
 */
public class MainActivity extends Activity {
    static final String SITE = "fs-office-tv.up.railway.app";
    private static final long TICK_MS = 5000;

    /** The visible home screen, so services can ask it to update at once (e.g. Accessibility just connected). */
    private static volatile java.lang.ref.WeakReference<MainActivity> visible = new java.lang.ref.WeakReference<>(null);

    static void refreshNow() {
        MainActivity a = visible.get();
        if (a != null) a.handler.post(a::refresh);
    }
    /** A failed connection is shown as "Connecting" for this long first (short outages are normal). */
    private static final long OFFLINE_GRACE_MS = 8000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            refresh();
            handler.postDelayed(this, TICK_MS);
        }
    };
    /** Relay state or TV code changed: the whole screen when the code (and so the phone QR code) is new. */
    private final Runnable relayChanged = () -> {
        String shown = MainActivity.this.codeShown;
        if (shown != null && !shown.equals(Prefs.pairCode(MainActivity.this))) refresh();
        else refreshStatus();
    };

    private UiKit ui;
    private boolean twoCols;
    private boolean holdTop;
    private TextView tvName, code, clock, date, statusDot, statusText, statusHint, diag;
    private String codeShown;
    /** For sizing the TV code: the page, its flexible spacers and (two columns) the body and the code's column. */
    private ScrollView scroll;
    private LinearLayout page, body, codeColumn;
    private View hero, topSpace, bottomSpace;
    private int gap;
    private float codeMinPx, codeMaxPx;
    private GradientDrawable statusPill;
    private View setupCard, howCard, allowSection, engineSection, cameraSection;
    private Button cameraButton;
    private boolean askedThisStart;
    private static final int REQ_CAMERA_SETUP = 42;
    private TextView allowText, allowHint, engineText;
    private Button allowPrimary, allowSecondary, engineButton, awakeButton, renameButton, newCodeButton, tvAppsButton;
    /** Office TV 4.9: "When the TV turns on" (settings) and "Make Office TV the home app" (setup card). */
    private Button autoOpenButton, homeButton;
    private View homeSection;
    private TextView homeHint;
    /** Set when the TV did not make Office TV its home app (shown until this screen closes). */
    private String homeHintText;
    private static final int REQ_HOME_ROLE = 43;
    private long offlineSince;
    private boolean engineStoreFailed, settingsFailed;
    /** WebViewInfo.problem(), refreshed with the rest of the screen every few seconds. */
    private String engineProblem;
    private View phoneCard;
    private ImageView phoneQr;
    private TextView phoneAddr;
    private TextView phoneCast;
    private TextView phoneHint;
    private String phoneLinkShown;
    /** Office TV 4.9: "restarted after a problem" banner, the "Last problem" line and the Problem report button. */
    private TextView restartBanner, problemLine;
    private Button reportButton;
    /** Office TV 4.9+: "Many laptops" mode (the line on this screen) and the mode button in the settings row. */
    private LineDashboard lineDash;
    private View lineCard;
    private Button modeButton;
    /** Office TV 5.3: "Laptops: ask on the TV first" / "Laptops: show at once" (Prefs.approveEvery). */
    private Button approveButton;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Device.isPhone(this)) {
            // The same app on a phone is the sender: show the phone screen instead of the TV home screen.
            try {
                startActivity(new Intent(this, PhoneSendActivity.class));
            } catch (RuntimeException e) {
                CrashLog.note(this, "Phone screen: " + e);
            }
            finish();
            return;
        }
        ControlService.start(this);
        RelayManager.start(this);
        HomeScreen.offer(this);
        ui = new UiKit(this);
        float vw = ui.widthDp / ui.scale;
        twoCols = vw >= 820 && ui.widthDp > ui.heightDp * 1.2f;
        gap = ui.dp(16);

        page = vbox();
        page.setPadding(ui.dp(40), ui.dp(20), ui.dp(40), ui.dp(16));
        if (vw < 560) {
            LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, ui.dp(36));
            blp.setMargins(0, 0, 0, ui.dp(8));
            page.addView(schoolBadge(36), blp);
        }
        page.addView(header(vw >= 560), fill(0, 0, 0, gap));
        restartBanner = restartBanner();
        page.addView(restartBanner, fill(0, 0, 0, gap));
        // Spacers above and below the content: centred on big screens, no gap when the page has to scroll.
        topSpace = new View(this);
        page.addView(topSpace, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        hero = heroCard();
        View settings = settingsRow(twoCols || vw >= 560);
        setupCard = setupCard();
        howCard = howCard();
        phoneCard = phoneCard();
        lineDash = new LineDashboard(this, ui, this::newCodeDialog);
        lineCard = lineDash.build();
        if (twoCols) {
            body = new LinearLayout(this);
            body.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout left = vbox(), right = vbox();
            codeColumn = left;
            left.addView(hero, fill(0, 0, 0, gap));
            left.addView(settings, fill(0, 0, 0, 0));
            right.addView(lineCard, fill(0, 0, 0, gap));
            right.addView(setupCard, fill(0, 0, 0, 0));
            right.addView(howCard, fill(0, 0, 0, gap));
            if (PhoneServer.ENABLED) right.addView(phoneCard, fill(0, 0, 0, 0));
            LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.3f);
            l.setMargins(0, 0, gap / 2, 0);
            LinearLayout.LayoutParams r = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            r.setMargins(gap / 2, 0, 0, 0);
            body.addView(left, l);
            body.addView(right, r);
            page.addView(body, fill(0, 0, 0, gap));
        } else {
            page.addView(hero, fill(0, 0, 0, gap));
            page.addView(lineCard, fill(0, 0, 0, gap));
            page.addView(setupCard, fill(0, 0, 0, gap));
            page.addView(howCard, fill(0, 0, 0, gap));
            if (PhoneServer.ENABLED) page.addView(phoneCard, fill(0, 0, 0, gap));
            page.addView(settings, fill(0, 0, 0, gap));
        }

        bottomSpace = new View(this);
        page.addView(bottomSpace, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        page.addView(problemRow(), fill(ui.dp(4), 0, 0, ui.dp(6)));
        diag = ui.text("", 12, UiKit.MUTED, false);
        diag.setAlpha(0.85f);
        page.addView(diag, fill(ui.dp(4), 0, ui.dp(4), 0));

        scroll = new ScrollView(this) {
            /** While holdTop is set, focusing a button further down does not scroll the TV code away. */
            @Override
            protected int computeScrollDeltaToGetChildRectOnScreen(Rect rect) {
                return holdTop ? 0 : super.computeScrollDeltaToGetChildRectOnScreen(rect);
            }
        };
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[] {UiKit.BG_TOP, UiKit.BG}));
        scroll.addView(page, new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT,
                ScrollView.LayoutParams.WRAP_CONTENT));
        setContentView(scroll);

        refresh();
        scroll.post(this::focusDefault);
    }

    // ---------- building the screen ----------

    /** The school's logo on a white badge (its dark-blue lettering needs a light background). */
    private View schoolBadge(int heightDp) {
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.school_logo);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        logo.setAdjustViewBounds(true);
        logo.setContentDescription("Fountainhead School");
        int pad = ui.dp(Math.max(4, heightDp / 7));
        logo.setPadding(pad * 2, pad, pad * 2, pad);
        logo.setBackground(ui.rounded(0xFFFFFFFF, 0xFFFFFFFF, 12, 0));
        return logo;
    }

    private View header(boolean withLogo) {
        LinearLayout h = new LinearLayout(this);
        h.setOrientation(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.CENTER_VERTICAL);

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_launcher);
        int m = ui.dp(46);
        LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(m, m);
        mlp.setMargins(0, 0, ui.dp(14), 0);
        h.addView(mark, mlp);

        LinearLayout names = vbox();
        names.addView(ui.text("Office TV", 24, UiKit.FG, true));
        tvName = ui.text("", 16, UiKit.MUTED, false);
        tvName.setSingleLine(true);
        tvName.setEllipsize(android.text.TextUtils.TruncateAt.END);
        names.addView(tvName);
        h.addView(names, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        if (withLogo) {
            View badge = schoolBadge(52);
            LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, ui.dp(52));
            blp.setMargins(ui.dp(12), 0, ui.dp(22), 0);
            h.addView(badge, blp);
        }

        LinearLayout time = vbox();
        time.setGravity(Gravity.END);
        clock = ui.text("", 26, UiKit.FG, true);
        clock.setGravity(Gravity.END);
        date = ui.text("", 14, UiKit.MUTED, false);
        date.setGravity(Gravity.END);
        time.addView(clock);
        time.addView(date);
        h.addView(time, wrapLp());
        return h;
    }

    /** Open the website on the laptop and enter this code: the 4 digits as large as the screen allows. */
    private View heroCard() {
        LinearLayout c = cardBox(26, 20);
        c.setBackground(ui.rounded(UiKit.CARD, UiKit.ACCENT_DARK, 20, 1.5f));
        c.setGravity(Gravity.CENTER_HORIZONTAL);
        c.addView(center(ui.text("Open this website on the laptop", 18, UiKit.FG, false)), fill(0, 0, 0, ui.dp(2)));
        TextView site = center(ui.text(SITE, 22, UiKit.FG, true));
        site.setSingleLine(true);
        fitWidth(site);
        c.addView(site, fill(0, 0, 0, ui.dp(2)));
        c.addView(center(ui.text("and enter this code", 18, UiKit.FG, false)), fill(0, 0, 0, ui.dp(4)));

        // Monospace digits with wide spacing, readable across the room; fitCode sets the size.
        codeMinPx = ui.sp(56);
        codeMaxPx = ui.sp(170);
        code = center(ui.text("", 96, UiKit.ACCENT, true));
        code.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        code.setLetterSpacing(0.25f);
        code.setSingleLine(true);
        code.setIncludeFontPadding(false);
        c.addView(code, fill(0, ui.dp(6), 0, ui.dp(14)));

        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.HORIZONTAL);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(ui.dp(16), ui.dp(10), ui.dp(16), ui.dp(10));
        statusPill = ui.rounded(UiKit.CARD_HI, UiKit.LINE, 14, 1);
        pill.setBackground(statusPill);
        statusDot = ui.text("●", 20, UiKit.WARN, true);
        pill.addView(statusDot, wrapLp());
        LinearLayout texts = vbox();
        statusText = ui.text("", 16, UiKit.FG, true);
        statusHint = ui.text("", 14, UiKit.MUTED, false);
        texts.addView(statusText);
        texts.addView(statusHint);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        tlp.setMargins(ui.dp(12), 0, 0, 0);
        pill.addView(texts, tlp);
        c.addView(pill, fill(0, 0, 0, 0));
        return c;
    }

    private View setupCard() {
        LinearLayout c = cardBox(22, 18);
        c.setBackground(ui.rounded(UiKit.CARD, UiKit.WARN, 18, 1.5f));
        c.addView(eyebrow("ONE-TIME SETUP"), fill(0, 0, 0, ui.dp(8)));

        // Office TV 5.0: one APK. Accessibility first; where Android blocks it (Play Protect, "Restricted setting" on
        // Android 13+), "Display over other apps" gives the same background starts (Actions.canOpenFromBackground).
        LinearLayout allow = vbox();
        allow.addView(ui.text("Allow Office TV to open automatically", 18, UiKit.FG, true), fill(0, 0, 0, ui.dp(4)));
        allowText = ui.text("Then your laptop screen (and an earthquake SOS) appears on the TV by itself, even while "
                + "another app is open, and Office TV opens when the TV is switched on. Allow “Display over other apps”.",
                15, UiKit.MUTED, false);
        allow.addView(allowText, fill(0, 0, 0, ui.dp(10)));
        // 5.0.1: no Accessibility service any more (Play Protect blocks sideloaded apps that have one).
        allowPrimary = ui.button("Allow “Display over other apps”", 15, true, v -> openOverlaySettings());
        allow.addView(allowPrimary, wrapLp());
        allowHint = ui.text("", 13, UiKit.MUTED, false);
        allowHint.setVisibility(View.GONE);
        allow.addView(allowHint, fill(0, ui.dp(8), 0, 0));
        allowSection = allow;
        c.addView(allow, fill(0, 0, 0, 0));

        LinearLayout engine = vbox();
        engine.addView(ui.text("Update Android System WebView", 18, UiKit.FG, true), fill(0, 0, 0, ui.dp(4)));
        engineText = ui.text("", 15, UiKit.MUTED, false);
        engine.addView(engineText, fill(0, 0, 0, ui.dp(10)));
        engineButton = ui.button("Open the app store", 15, true, v -> openEngineStore());
        engine.addView(engineButton, wrapLp());
        engineSection = engine;
        c.addView(engine, fill(0, ui.dp(16), 0, 0));

        // The TV camera for video meetings (Office TV 4.4+): asked once here, at setup, so a meeting never
        // stops for Android's question. Android remembers the answer.
        LinearLayout cam = vbox();
        cam.addView(ui.text("Allow the TV camera", 18, UiKit.FG, true), fill(0, 0, 0, ui.dp(4)));
        cam.addView(ui.text("For video meetings from the laptop (Google Meet, Zoom, Teams). Allow it once: "
                + "choose “Allow” or “While using the app”, not “Only this time”.", 15, UiKit.MUTED, false), fill(0, 0, 0, ui.dp(10)));
        cameraButton = ui.button("Allow the TV camera", 15, true, v -> askCamera(true));
        cam.addView(cameraButton, wrapLp());
        cameraSection = cam;
        c.addView(cam, fill(0, ui.dp(16), 0, 0));

        // Office TV 4.9: as the TV's home app, Android itself opens Office TV at every power-on (the strongest way;
        // without it Office TV brings itself to the front, see AutoOpen). Only where the TV offers it.
        LinearLayout home = vbox();
        home.addView(ui.text("Start Office TV when the TV turns on", 18, UiKit.FG, true), fill(0, 0, 0, ui.dp(4)));
        home.addView(ui.text("Make Office TV the TV's home app, so the TV opens it by itself every time it is "
                + "switched on.", 15, UiKit.MUTED, false), fill(0, 0, 0, ui.dp(10)));
        homeButton = ui.button("Make Office TV the home app", 15, true, v -> askHomeApp());
        home.addView(homeButton, wrapLp());
        homeHint = ui.text("", 13, UiKit.MUTED, false);
        homeHint.setVisibility(View.GONE);
        home.addView(homeHint, fill(0, ui.dp(8), 0, 0));
        homeSection = home;
        c.addView(home, fill(0, ui.dp(16), 0, 0));
        return c;
    }

    // ---------- Office TV as the TV's home app (asked once, at setup) ----------

    /** True while the TV offers Office TV as a home app, it is not the home app yet and it was not refused. */
    private boolean needsHome() {
        if (Device.isPhone(this) || HomeScreen.isDefault(this)) return false;
        return homeHintText != null || (HomeScreen.offered(this) && !Prefs.homeAppAsked(this));
    }

    /**
     * Android 10+: asks for the home role (Android's own question). Android 5-9, or no such question: the TV's
     * "Home app" settings. If the TV has neither, a short hint says that Office TV still opens by itself.
     */
    private void askHomeApp() {
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                android.app.role.RoleManager rm = getSystemService(android.app.role.RoleManager.class);
                if (rm != null && rm.isRoleAvailable(android.app.role.RoleManager.ROLE_HOME)
                        && !rm.isRoleHeld(android.app.role.RoleManager.ROLE_HOME)) {
                    startActivityForResult(rm.createRequestRoleIntent(android.app.role.RoleManager.ROLE_HOME), REQ_HOME_ROLE);
                    return;
                }
            } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException e) {
                CrashLog.note(this, "Home app question: " + e);
            }
        }
        try {
            startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
            // Not refused yet: the row stays until Office TV is the home app (or the next refusal).
        } catch (ActivityNotFoundException | SecurityException e) {
            homeRefused();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_HOME_ROLE && !HomeScreen.isDefault(this)) homeRefused();
        refresh();
    }

    /** The TV did not make Office TV its home app: say what still works, and do not ask again after this screen. */
    private void homeRefused() {
        Prefs.setHomeAppAsked(this);
        homeHintText = "This TV did not make Office TV its home app. Office TV still comes to the front by itself "
                + "when the TV is switched on" + (needsAllow() ? " once the setup above is done." : ".")
                + " IT can also set it with adb (see the Office TV guide).";
        refresh();
    }

    // ---------- the TV camera permission (asked once, at setup) ----------

    /** True when this TV has a camera (built in or USB) and Office TV may not use it yet. */
    private boolean needsCamera() {
        // Debug builds (CI emulators have a virtual camera): no question over the home screen the tests check.
        if (Build.VERSION.SDK_INT < 23 || Device.isPhone(this) || BuildConfig.DEBUG) return false;
        try {
            android.content.pm.PackageManager pm = getPackageManager();
            boolean has = pm.hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_ANY)
                    || (Build.VERSION.SDK_INT >= 20 && pm.hasSystemFeature("android.hardware.camera.external"));
            return has && checkSelfPermission(android.Manifest.permission.CAMERA) != android.content.pm.PackageManager.PERMISSION_GRANTED;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * Android's camera question. byHand: the button (if Android no longer shows the question, because it was
     * refused with "Don't ask again", the app's settings page opens instead).
     */
    private void askCamera(boolean byHand) {
        if (!needsCamera()) return;
        if (byHand && Prefs.cameraAsked(this) && !shouldShowRequestPermissionRationale(android.Manifest.permission.CAMERA)) {
            openSettings(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
            return;
        }
        Prefs.setCameraAsked(this);
        try {
            requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_CAMERA_SETUP);
        } catch (RuntimeException e) {
            CrashLog.note(this, "Camera question: " + e);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == REQ_CAMERA_SETUP) refresh();
    }

    private View howCard() {
        LinearLayout c = cardBox(22, 18);
        c.addView(eyebrow("HOW IT WORKS"), fill(0, 0, 0, ui.dp(10)));
        String[] steps = {
            "Open the website shown here on a laptop, Chromebook or MacBook.",
            "Enter the TV code and choose what to share: a tab, a window or the whole screen.",
            "It appears here. Stop from the laptop, or press Back on the remote.",
        };
        for (int i = 0; i < steps.length; i++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            TextView n = ui.text(String.valueOf(i + 1), 14, UiKit.ON_ACCENT, true);
            n.setGravity(Gravity.CENTER);
            n.setIncludeFontPadding(false);
            n.setBackground(ui.rounded(UiKit.ACCENT, UiKit.ACCENT, 13, 0));
            int d = ui.dp(26);
            LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(d, d);
            nlp.setMargins(0, ui.dp(1), ui.dp(12), 0);
            row.addView(n, nlp);
            row.addView(ui.text(steps[i], 15, UiKit.FG, false),
                    new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            c.addView(row, fill(0, 0, 0, i == steps.length - 1 ? 0 : ui.dp(10)));
        }
        return c;
    }

    /**
     * Share a phone: the QR code (TV address + phone secret + TV code + built-in Cast name) and the instructions.
     * Office TV 5.2: with a built-in Google Cast receiver, phones share without any app (Quick Settings, Cast).
     */
    private View phoneCard() {
        LinearLayout c = cardBox(22, 18);
        c.addView(eyebrow("SHARE A PHONE"), fill(0, 0, 0, ui.dp(10)));
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        phoneQr = new ImageView(this);
        phoneQr.setScaleType(ImageView.ScaleType.FIT_CENTER);
        phoneQr.setBackground(ui.rounded(0xFFFFFFFF, 0xFFFFFFFF, 8, 0));
        phoneQr.setPadding(ui.dp(4), ui.dp(4), ui.dp(4), ui.dp(4));
        int q = ui.dp(140); // 5.2: a little bigger for the longer link (cast, castName)
        LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(q, q);
        qlp.setMargins(0, 0, ui.dp(18), 0);
        row.addView(phoneQr, qlp);
        LinearLayout texts = vbox();
        // Office TV 5.2: a phone's web browser cannot capture the screen, but the phone's own Cast can (no app) when
        // the TV has Google Cast built in; else the Office TV app is needed. refreshPhone fills in the TV's Cast name.
        phoneCast = ui.text(BuiltInCast.homeLine(false, ""), 15, UiKit.FG, true);
        texts.addView(phoneCast, fill(0, 0, 0, ui.dp(6)));
        phoneHint = ui.text("", 13, UiKit.MUTED, false);
        phoneHint.setVisibility(View.GONE);
        texts.addView(phoneHint, fill(0, 0, 0, ui.dp(6)));
        texts.addView(ui.text("Or scan this code with the phone camera: it shows the steps, or opens the Office TV app.",
                14, UiKit.FG, false), fill(0, 0, 0, ui.dp(8)));
        phoneAddr = ui.text("", 13, UiKit.MUTED, false);
        texts.addView(phoneAddr, fill(0, 0, 0, 0));
        row.addView(texts, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        c.addView(row, fill(0, 0, 0, 0));
        return c;
    }

    /** Rebuilds the QR code only when the address, port, secret or name changed. */
    private void refreshPhone() {
        String ip = Qr.lanAddress();
        int port = PhoneServer.port();
        BuiltInCast.Info castInfo = BuiltInCast.info(this);
        boolean cast = castInfo.cast;
        String castName = castInfo.name;
        put(phoneCast, BuiltInCast.homeLine(cast, castName));
        String hint = BuiltInCast.renameHint(cast, castName, Prefs.tvName(this));
        put(phoneHint, hint == null ? "" : hint);
        phoneHint.setVisibility(hint == null ? View.GONE : View.VISIBLE);
        if (ip == null || port == 0) {
            phoneLinkShown = null;
            phoneQr.setImageDrawable(null);
            phoneQr.setVisibility(View.GONE);
            put(phoneAddr, ip == null ? "Connect the TV to the office Wi-Fi or network to share a phone screen."
                    : "Getting ready…");
            return;
        }
        String link = Qr.phoneLink(ip, port, Prefs.phoneSecret(this), Prefs.tvName(this), Prefs.pairCode(this),
                cast, castName);
        if (!link.equals(phoneLinkShown)) {
            android.graphics.Bitmap b = Qr.bitmap(link);
            if (b != null) {
                android.graphics.drawable.BitmapDrawable d = new android.graphics.drawable.BitmapDrawable(getResources(), b);
                d.setFilterBitmap(false);
                d.setAntiAlias(false);
                phoneQr.setImageDrawable(d);
                phoneLinkShown = link;
            }
        }
        phoneQr.setVisibility(phoneLinkShown != null ? View.VISIBLE : View.GONE);
        PhoneServer.Session s = PhoneServer.current();
        put(phoneAddr, (s != null ? "A phone is connected.  ·  " : "") + "TV address " + ip + ":" + port
                + " · same Wi-Fi as the phone");
    }

    /**
     * Keep screen on, When the TV turns on, Rename TV, New TV code, Other TV apps: two rows when there is room
     * (the two switches, then the three actions), else stacked.
     */
    private View settingsRow(boolean roomy) {
        awakeButton = ui.button("", 15, false, v -> {
            boolean on = !Prefs.keepAwake(this);
            Prefs.setKeepAwake(this, on);
            ControlService svc = ControlService.instance;
            if (svc != null) svc.applyKeepAwake();
            refresh();
        });
        autoOpenButton = ui.button("", 15, false, v -> {
            Prefs.setAutoOpen(this, !Prefs.autoOpen(this));
            refresh();
        });
        renameButton = ui.button("Rename TV", 15, false, v -> renameDialog());
        newCodeButton = ui.button("New TV code", 15, false, v -> newCodeDialog());
        tvAppsButton = ui.button("Other TV apps", 15, false, v -> openTvApps());
        modeButton = ui.button("", 15, false, v -> {
            QueueManager.setLineMode(this, !QueueManager.lineMode(this));
            refresh();
        });
        approveButton = ui.button("", 15, false, v -> {
            boolean on = !Prefs.approveEvery(this);
            Prefs.setApproveEvery(this, on);
            CrashLog.note(this, on ? "Ask before showing a laptop: on." : "Ask before showing a laptop: off (laptops show at once).");
            refresh();
        });
        if (!roomy) {
            LinearLayout col = vbox();
            Button[] bs = {awakeButton, autoOpenButton, modeButton, approveButton, renameButton, newCodeButton, tvAppsButton};
            for (int i = 0; i < bs.length; i++) col.addView(bs[i], fill(0, i == 0 ? 0 : ui.dp(8), 0, 0));
            return col;
        }
        LinearLayout rows = vbox();
        rows.addView(buttonRow(new Button[] {awakeButton, autoOpenButton, modeButton}, new float[] {1f, 1.3f, 1.3f}),
                fill(0, 0, 0, ui.dp(10)));
        rows.addView(buttonRow(new Button[] {approveButton, renameButton, newCodeButton, tvAppsButton},
                new float[] {1.5f, 1f, 1f, 1f}),
                fill(0, 0, 0, 0));
        return rows;
    }

    private LinearLayout buttonRow(Button[] bs, float[] weights) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < bs.length; i++) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, weights[i]);
            lp.setMargins(i == 0 ? 0 : ui.dp(5), 0, i == bs.length - 1 ? 0 : ui.dp(5), 0);
            row.addView(bs[i], lp);
        }
        return row;
    }

    /** Shown after Office TV restarted because its last process ended during a meeting (CrashLog). */
    private TextView restartBanner() {
        TextView t = ui.text("", 18, UiKit.WARN, true);
        t.setPadding(ui.dp(18), ui.dp(12), ui.dp(18), ui.dp(12));
        t.setBackground(ui.rounded(UiKit.CARD, UiKit.WARN, 14, 1.5f));
        t.setVisibility(View.GONE);
        return t;
    }

    /** "Last problem: ..." (problems of the last 7 days) and the Problem report button, above the version line. */
    private View problemRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        problemLine = ui.text("", 16, UiKit.WARN, false);
        problemLine.setVisibility(View.INVISIBLE);
        row.addView(problemLine, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        reportButton = ui.button("Problem report", 14, false, v -> openProblemReport());
        row.addView(reportButton, wrapMargins(ui.dp(12), 0, 0, 0));
        return row;
    }

    private void openProblemReport() {
        try {
            startActivity(new Intent(this, ProblemReportActivity.class));
        } catch (RuntimeException e) {
            CrashLog.note(this, "Problem report: " + e);
        }
    }

    // ---------- updating ----------

    @Override
    protected void onResume() {
        super.onResume();
        visible = new java.lang.ref.WeakReference<>(this);
        ControlService.start(this);
        RelayManager.start(this);
        RelayManager.setListener(relayChanged);
        if (lineDash != null) lineDash.attach();
        handler.removeCallbacks(tick);
        handler.post(tick);
    }

    @Override
    protected void onPause() {
        handler.removeCallbacks(tick);
        RelayManager.setListener(null);
        if (lineDash != null) lineDash.detach();
        if (visible.get() == this) visible = new java.lang.ref.WeakReference<>(null);
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        refresh();
    }

    private void refresh() {
        // Every unnamed TV says "Office TV" on the laptop: a small hint until it has its room's name (Rename TV).
        boolean named = Prefs.hasCustomName(this);
        put(tvName, named ? "TV name: " + Prefs.tvName(this) + "  (shown on the laptop)"
                : "Name this TV (room name) with Rename TV: laptops show it");
        tvName.setTextColor(named ? UiKit.MUTED : UiKit.WARN);
        put(code, Pairing.display(Prefs.pairCode(this)));

        Date now = new Date();
        boolean h24 = android.text.format.DateFormat.is24HourFormat(this);
        put(clock, new SimpleDateFormat(h24 ? "HH:mm" : "h:mm a", Locale.ENGLISH).format(now));
        put(date, new SimpleDateFormat("EEEE, d MMMM", Locale.ENGLISH).format(now));

        boolean keepAwake = Prefs.keepAwake(this);
        put(awakeButton, keepAwake ? "Keep screen on: On" : "Keep screen on: Off");
        boolean autoOpen = Prefs.autoOpen(this);
        put(autoOpenButton, autoOpen ? "When the TV turns on: Office TV" : "When the TV turns on: TV home");
        if (keepAwake) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // One-time setup: only what is actually missing.
        boolean needAllow = needsAllow();
        allowSection.setVisibility(needAllow ? View.VISIBLE : View.GONE);
        String hint = settingsFailed
                ? "This TV has no shortcut to that setting. Open the TV's Settings → Apps → Office TV → "
                        + "Display over other apps (or Special app access → Display over other apps)."
                : "";
        put(allowHint, hint);
        allowHint.setVisibility(hint.isEmpty() ? View.GONE : View.VISIBLE);
        String engine = WebViewInfo.problem(this);
        engineProblem = engine;
        engineSection.setVisibility(engine != null ? View.VISIBLE : View.GONE);
        if (engine != null) {
            put(engineText, engineStoreFailed ? engine + " If no app store opens here, ask IT to update it." : engine);
            LinearLayout.LayoutParams elp = (LinearLayout.LayoutParams) engineSection.getLayoutParams();
            int top = needAllow ? ui.dp(16) : 0;
            if (elp.topMargin != top) {
                elp.topMargin = top;
                engineSection.setLayoutParams(elp);
            }
        }
        boolean needCamera = needsCamera();
        cameraSection.setVisibility(needCamera ? View.VISIBLE : View.GONE);
        LinearLayout.LayoutParams clp = (LinearLayout.LayoutParams) cameraSection.getLayoutParams();
        int ctop = needAllow || engine != null ? ui.dp(16) : 0;
        if (clp.topMargin != ctop) {
            clp.topMargin = ctop;
            cameraSection.setLayoutParams(clp);
        }
        // The first time Office TV opens on a TV with a camera: ask right away (once; then only the button).
        if (needCamera && !Prefs.cameraAsked(this) && !askedThisStart) {
            askedThisStart = true;
            handler.postDelayed(() -> askCamera(false), 800);
        }
        boolean needHome = needsHome();
        homeSection.setVisibility(needHome ? View.VISIBLE : View.GONE);
        homeButton.setVisibility(homeHintText == null ? View.VISIBLE : View.GONE);
        put(homeHint, homeHintText == null ? "" : homeHintText);
        homeHint.setVisibility(homeHintText == null ? View.GONE : View.VISIBLE);
        LinearLayout.LayoutParams hlp = (LinearLayout.LayoutParams) homeSection.getLayoutParams();
        int htop = needAllow || engine != null || needCamera ? ui.dp(16) : 0;
        if (hlp.topMargin != htop) {
            hlp.topMargin = htop;
            homeSection.setLayoutParams(hlp);
        }
        boolean setup = needAllow || engine != null || needCamera || needHome;
        setupCard.setVisibility(setup ? View.VISIBLE : View.GONE);
        // Two columns: the setup card takes the place of "How it works". One column: both, setup first.
        howCard.setVisibility(twoCols && setup ? View.GONE : View.VISIBLE);
        // Line mode (4.9+): the line and the personal codes; "How it works" makes room for them.
        put(modeButton, QueueManager.lineMode(this) ? "Laptops: Many, in a line (up to 10)" : "Laptops: One at a time");
        put(approveButton, Prefs.approveEvery(this) ? "Laptops: ask on the TV first" : "Laptops: show at once");
        lineDash.refresh();
        if (lineDash.shown()) howCard.setVisibility(View.GONE);

        refreshStatus();
        if (PhoneServer.ENABLED) refreshPhone();

        StringBuilder d = new StringBuilder();
        String wv = WebViewInfo.version(this);
        d.append("Android ").append(Build.VERSION.RELEASE).append("  ·  ").append(Build.MANUFACTURER).append(' ')
                .append(Build.MODEL).append("  ·  Office TV ").append(BuildConfig.VERSION_NAME)
                .append("  ·  WebView ").append(wv == null ? "unknown" : wv);
        // 5.1: "Last share: Nikhil Diwakar, ended 11:47 (...)": who put the last screen on this TV.
        String lastEnd = Prefs.lastShareLine(this);
        if (lastEnd != null) d.append('\n').append(lastEnd);
        String refused = Prefs.castRefusedText(this);
        if (refused != null) d.append("\nLast refused (TV busy): ").append(refused);
        int sleepMin = Prefs.sleepAfterMinutes(this);
        if (sleepMin > 0) {
            d.append("\nThis TV turns its screen off after ").append(sleepMin).append(sleepMin == 1 ? " minute" : " minutes")
                    .append(" without the remote, even during a meeting. Set Settings > Energy saver (or Power) to Never.");
        }
        // Office TV 4.9: did Office TV come to the front the last time the TV was switched on?
        if (!autoOpen) {
            d.append("\nWhen the TV turns on: the TV's own home screen (Office TV stays in the background).");
        } else {
            String ao = Prefs.lastAutoOpenText(this);
            boolean homeApp = HomeScreen.isDefault(this);
            if (ao != null || homeApp) {
                d.append("\nAuto-open: ").append(ao != null ? ao : "not needed yet");
                if (homeApp) d.append("  ·  Office TV is the TV's home app");
            }
        }
        put(diag, d);
        refreshProblems(h24);

        View f = getCurrentFocus();
        if (f == null || !f.isShown()) focusDefault();
    }

    /** The banner after a restart and "Last problem" (from memory: no file is read here). */
    private void refreshProblems(boolean h24) {
        long restartAt = CrashLog.restartedAfterProblemAt();
        if (restartAt != 0) {
            String at = new SimpleDateFormat(h24 ? "HH:mm" : "h:mm a", Locale.ENGLISH).format(new Date(restartAt));
            put(restartBanner, "Office TV restarted after a problem at " + at + ". Share again from the "
                    + CrashLog.restartedKind() + ".");
        }
        restartBanner.setVisibility(restartAt != 0 ? View.VISIBLE : View.GONE);
        String problem = CrashLog.lastProblemLine(this);
        put(problemLine, problem == null ? "" : "Last problem: " + problem);
        problemLine.setVisibility(problem == null ? View.INVISIBLE : View.VISIBLE);
    }

    private boolean needsAllow() {
        return Build.VERSION.SDK_INT >= 29 && !Actions.canOpenFromBackground(this);
    }

    /** The status pill: online / connecting / no internet, each with what to do about it. */
    private void refreshStatus() {
        if (statusText == null) return;
        RelayClient.State s = RelayManager.state();
        String detail = RelayManager.detail();
        long now = SystemClock.elapsedRealtime();
        if (s == RelayClient.State.OFFLINE) {
            if (offlineSince == 0) offlineSince = now;
        } else {
            offlineSince = 0;
        }
        boolean offlineLong = offlineSince != 0 && now - offlineSince >= OFFLINE_GRACE_MS;
        String text, hint = "";
        int col;
        if (s != RelayClient.State.CONNECTED && !networkConnected()) {
            text = "No internet";
            hint = "Connect the TV to Wi-Fi or a network cable. Office TV reconnects by itself.";
            col = UiKit.BAD;
        } else if (s == RelayClient.State.CONNECTED) {
            if (needsAllow()) {
                text = "Online · One-time setup needed";
                hint = twoCols ? "Finish the setup on the right so shared screens can appear by themselves."
                        : "Finish the setup below so shared screens can appear by themselves.";
                col = UiKit.WARN;
            } else if (engineProblem != null) {
                text = "Online · Update needed";
                hint = "Update Android System WebView to use screen sharing.";
                col = UiKit.WARN;
            } else {
                text = "Online · Ready for screen sharing";
                hint = PhoneServer.ENABLED ? "Waiting for a laptop or phone." : "Waiting for a laptop.";
                col = UiKit.OK;
            }
        } else if (s == RelayClient.State.RATE_LIMITED) {
            text = "Busy right now";
            hint = "The free connection service is at its limit. Office TV retries automatically.";
            col = UiKit.WARN;
        } else if (s == RelayClient.State.OFFLINE && offlineLong) {
            if (detail != null && detail.contains("date and time")) {
                text = "Can’t connect securely";
                hint = "Check that the TV's date and time are correct.";
            } else {
                text = "Can’t reach the connection service";
                hint = "Office TV keeps retrying. If this lasts, ask IT to allow ntfy.sh on the office network.";
            }
            col = UiKit.BAD;
        } else {
            text = "Connecting…";
            col = UiKit.WARN;
        }
        put(statusText, text);
        put(statusHint, hint);
        statusHint.setVisibility(hint.isEmpty() ? View.GONE : View.VISIBLE);
        statusDot.setTextColor(col);
        statusPill.setStroke(Math.max(1, ui.dp(1)), col);
    }

    @SuppressWarnings("deprecation")
    private boolean networkConnected() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm == null ? null : cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        } catch (RuntimeException e) {
            return true; // unknown: do not claim "no internet"
        }
    }

    // ---------- Office TV as the TV's home screen ----------

    /** "Other TV apps": the deliberate way out. Office TV does not come back until the TV is switched off and on. */
    private void openTvApps() {
        HomeScreen.leaveForTvApps(this);
    }

    @Override
    public void onBackPressed() {
        // Office TV 4.9: Back stays on the home screen (as in 4.5), so one stray press never leaves the TV on its
        // own launcher. "Other TV apps" is the way out.
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // The first remote key press: from now on the page follows the focus as usual.
        if (event.getAction() == KeyEvent.ACTION_DOWN) holdTop = false;
        return super.dispatchKeyEvent(event);
    }

    /**
     * Puts the remote's focus on the most useful button. In one column (portrait or small screens) that button
     * can be below the fold: the page stays at the top, with the TV code in view, until a key is pressed.
     */
    private void focusDefault() {
        holdTop = !twoCols;
        if (allowSection.isShown()) allowPrimary.requestFocus();
        else if (engineSection.isShown() && engineButton.isShown()) engineButton.requestFocus();
        else if (homeSection.isShown() && homeButton.isShown()) homeButton.requestFocus();
        else renameButton.requestFocus();
    }

    // ---------- settings ----------

    private void renameDialog() {
        final EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setFilters(new InputFilter[] {new InputFilter.LengthFilter(Prefs.NAME_MAX)});
        input.setText(Prefs.tvName(this));
        input.setSelection(input.getText().length());
        input.setHint("e.g. Conference Room");
        LinearLayout box = vbox();
        box.setPadding(ui.dp(22), ui.dp(4), ui.dp(22), 0);
        box.addView(input, fill(0, 0, 0, 0));
        try {
            new AlertDialog.Builder(this)
                    .setTitle("Rename this TV")
                    .setMessage(PhoneServer.ENABLED ? "Laptops and phones see this name when they connect." : "Laptops see this name when they connect.")
                    .setView(box)
                    .setPositiveButton("Save", (dlg, w) -> {
                        String n = input.getText().toString().trim();
                        if (!n.isEmpty()) Prefs.setTvName(this, n);
                        refresh();
                    })
                    .setNegativeButton("Cancel", null)
                    .show();
        } catch (RuntimeException e) {
            CrashLog.note(this, "Rename dialog failed: " + e);
        }
    }

    /** "New TV code": a new 4-digit code at once (it also changes by itself after each meeting). */
    private void newCodeDialog() {
        Prefs.newPhoneSecret(this);
        PhoneServer.disconnectAll("The TV code was changed. Scan the new QR code on the TV.");
        RelayManager.newCode(this, "button");
        DebugHooks.event("code=changed");
        refresh();
    }

    private void openOverlaySettings() {
        if (Build.VERSION.SDK_INT >= 23) {
            openSettings(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        }
    }

    /** Opens a settings screen; falls back to the app's info page, then to Settings, and says so if all fail. */
    private void openSettings(Intent i) {
        Intent[] tries = {
            i,
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())),
            new Intent(Settings.ACTION_SETTINGS),
        };
        for (Intent t : tries) {
            try {
                startActivity(t);
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
            }
        }
        settingsFailed = true;
        refresh();
    }

    private void openEngineStore() {
        Intent[] tries = {
            new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + WebViewInfo.UPDATE_PACKAGE)),
            new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id="
                    + WebViewInfo.UPDATE_PACKAGE)),
        };
        for (Intent t : tries) {
            try {
                startActivity(t);
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
            }
        }
        engineStoreFailed = true;
        engineButton.setVisibility(View.GONE);
        refresh();
    }

    // ---------- small view helpers ----------

    /** setText only when the text changed (the screen refreshes every few seconds; no needless relayouts). */
    private static void put(TextView t, CharSequence text) {
        if (!android.text.TextUtils.equals(t.getText(), text)) t.setText(text);
    }

    /** Shrinks a single-line text (the TV code) until it fits its width, so it is never cut off. */
    private static void fitWidth(final TextView t) {
        final float max = t.getTextSize();
        t.addOnLayoutChangeListener((v, l, top, r, b, ol, ot, or, ob) -> {
            int avail = t.getWidth() - t.getPaddingLeft() - t.getPaddingRight();
            if (avail <= 0) return;
            Paint p = new Paint(t.getPaint());
            float size = max;
            p.setTextSize(size);
            String s = t.getText().toString();
            while (size > 12 && p.measureText(s) + p.getTextSize() * t.getLetterSpacing() * s.length() > avail) {
                size *= 0.94f;
                p.setTextSize(size);
            }
            if (Math.abs(size - t.getTextSize()) > 0.5f) {
                final float target = size;
                t.post(() -> t.setTextSize(TypedValue.COMPLEX_UNIT_PX, target));
            }
        });
    }

    private LinearLayout vbox() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private LinearLayout cardBox(float padH, float padV) {
        LinearLayout l = vbox();
        l.setBackground(ui.card());
        l.setPadding(ui.dp(padH), ui.dp(padV), ui.dp(padH), ui.dp(padV));
        return l;
    }

    private TextView eyebrow(String s) {
        TextView t = ui.text(s, 13, UiKit.ACCENT, true);
        t.setLetterSpacing(0.14f);
        return t;
    }

    private static TextView center(TextView t) {
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        return t;
    }

    private static LinearLayout.LayoutParams fill(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private static LinearLayout.LayoutParams wrapLp() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
    }

    private static LinearLayout.LayoutParams wrapMargins(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = wrapLp();
        lp.setMargins(l, t, r, b);
        return lp;
    }
}
