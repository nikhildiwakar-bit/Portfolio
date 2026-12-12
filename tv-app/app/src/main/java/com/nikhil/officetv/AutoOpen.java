package com.nikhil.officetv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

/**
 * Office TV comes to the front whenever the TV is switched on (Office TV 4.9), on every brand of TV, from one APK.
 * Triggers: the TV starting (BootReceiver, and the Accessibility service, which Android binds before
 * BOOT_COMPLETED), waking from standby (SCREEN_ON, USER_PRESENT), the screensaver ending (DREAMING_STOPPED) and,
 * in the 20 s after those, a launcher that takes the screen (RemoteA11yService's window watcher). Each trigger
 * opens MainActivity with {@link #ACTION} (not ACTION_MAIN, so the TV code stays), then checks at +1, +3, +7 and
 * +12 s that Office TV is really on screen and tries again (at most 3 more times). The rules are in
 * {@link AutoOpenPolicy}; the outcome is kept in Prefs.lastAutoOpen (home screen bottom line, status "autoOpen").
 *
 * <p>Never while the TV is asleep (nothing switches the TV on), during a share or phone mirroring (bringing the
 * home screen forward would end it: same task), while Office TV is already on screen, after "Other TV apps" in
 * the same wake period, or when "When the TV turns on" is set to the TV's home. Everything runs on the main thread.
 */
final class AutoOpen {
    /** MainActivity's intent for an automatic opening (keeps the TV code; see MainActivity.openedFromLauncher). */
    static final String ACTION = "com.nikhil.officetv.action.AUTO_OPEN";

    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** The running trigger: its number (0 = none running), why, and how many starts it made. */
    private static int gen;
    private static int active;
    private static String why = "";
    private static int tries;
    /** The last trigger, so the same one from two receivers (or SCREEN_ON + USER_PRESENT) counts once. */
    private static String lastKind;
    private static long lastAt;
    /** A launcher that takes the screen before this time (elapsedRealtime) is answered; how many times so far. */
    private static long windowUntil;
    private static int launcherAnswers;
    private static long lastLauncherAt;
    /** "Other TV apps" was pressed in this wake period (reset when the screen turns off or the TV starts). */
    private static volatile boolean leftOnPurpose;

    private AutoOpen() {}

    // ---------- triggers ----------

    /** The TV has just started (boot broadcast, or the Accessibility service connecting at boot). */
    static void tvBooted(Context c, String why) {
        leftOnPurpose = false;
        bringToFront(c, why);
    }

    /** Brings Office TV to the front if {@link AutoOpenPolicy#decide} allows it, then checks and retries. */
    static void bringToFront(Context c, final String why) {
        final Context app = appContext(c);
        if (app == null) return;
        if (Looper.myLooper() != Looper.getMainLooper()) {
            MAIN.post(() -> bringToFront(app, why));
            return;
        }
        try {
            long now = SystemClock.elapsedRealtime();
            String kind = kindOf(why);
            if (AutoOpenPolicy.sameTrigger(kind, lastKind, now, lastAt)) return;
            lastKind = kind;
            lastAt = now;
            if ("wake".equals(kind) || "boot".equals(kind)) {
                windowUntil = now + AutoOpenPolicy.WAKE_WINDOW_MS;
                launcherAnswers = 0;
            }
            String d = decide(app, 0);
            if (!AutoOpenPolicy.OPEN.equals(d)) {
                DebugHooks.event("home=auto-open why=" + why + " " + d);
                return;
            }
            final int g = ++gen;
            active = g;
            AutoOpen.why = why;
            tries = 0;
            start(app);
            for (int i = 0; i < AutoOpenPolicy.CHECK_MS.length; i++) {
                final int idx = i;
                MAIN.postDelayed(() -> check(app, g, idx), AutoOpenPolicy.CHECK_MS[i]);
            }
        } catch (RuntimeException e) {
            CrashLog.note(app, "Open on TV start (" + why + "): " + e);
        }
    }

    /** A launcher window appeared (RemoteA11yService): answered only in the window after a wake-up or boot. */
    static void launcherShown(Context c, String pkg) {
        final Context app = appContext(c);
        if (app == null) return;
        long now = SystemClock.elapsedRealtime();
        if (!AutoOpenPolicy.answerLauncher(now, windowUntil, launcherAnswers, leftOnPurpose)) return;
        // One launcher appearing sends several window events: answer it once.
        if (AutoOpenPolicy.sameTrigger("launcher", "launcher", now, lastLauncherAt)) return;
        lastLauncherAt = now;
        launcherAnswers++;
        DebugHooks.event("home=launcher shown pkg=" + pkg);
        // A moment later, so Office TV's own screen has been paused (the decision checks that it is not on screen).
        MAIN.postDelayed(() -> bringToFront(app, "launcher shown"), 250);
    }

    /** "Other TV apps": the person wants the TV's own apps; no automatic opening until the screen turns off. */
    static void leftOnPurpose() {
        leftOnPurpose = true;
        active = 0;
        windowUntil = 0;
    }

    static boolean hasLeftOnPurpose() {
        return leftOnPurpose;
    }

    /** SCREEN_OFF: a new wake period starts with the next SCREEN_ON; anything running stops. */
    static void screenOff() {
        leftOnPurpose = false;
        active = 0;
        windowUntil = 0;
        lastKind = null;
    }

    /**
     * Registers the power receiver (SCREEN_ON, SCREEN_OFF, DREAMING_STOPPED, USER_PRESENT). ControlService and
     * RemoteA11yService both register one, so either keeps working if the other is gone; returns it, or null.
     */
    static BroadcastReceiver watch(Context c) {
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent i) {
                String a = i == null ? null : i.getAction();
                if (Intent.ACTION_SCREEN_OFF.equals(a)) screenOff();
                else if (Intent.ACTION_SCREEN_ON.equals(a)) {
                    bringToFront(ctx, "screen on");
                    try {
                        RelayManager.screenOn(ctx); // the code is checked again for another TV
                    } catch (RuntimeException e) {
                        CrashLog.note(ctx, "Code check on screen on: " + e);
                    }
                }
                else if (Intent.ACTION_DREAMING_STOPPED.equals(a)) bringToFront(ctx, "screensaver ended");
                else if (Intent.ACTION_USER_PRESENT.equals(a)) bringToFront(ctx, "user present");
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_DREAMING_STOPPED);
        f.addAction(Intent.ACTION_USER_PRESENT);
        try {
            c.registerReceiver(r, f);
            return r;
        } catch (RuntimeException e) {
            CrashLog.note(c, "Power watch: " + e);
            return null;
        }
    }

    static void unwatch(Context c, BroadcastReceiver r) {
        if (r == null) return;
        try {
            c.unregisterReceiver(r);
        } catch (RuntimeException ignored) {
        }
    }

    // ---------- the attempt and its checks ----------

    private static void start(Context app) {
        tries++;
        try {
            app.startActivity(new Intent(app, MainActivity.class)
                    .setAction(ACTION)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        } catch (RuntimeException e) {
            CrashLog.note(app, "Open on TV start (" + why + "): " + e);
        }
    }

    private static void check(Context app, int g, int idx) {
        if (g != active) return;
        try {
            if (OfficeTvApp.resumed()) {
                finish(app, AutoOpenPolicy.OK);
                return;
            }
            String d = decide(app, tries);
            if (AutoOpenPolicy.endsAttempt(d)) {
                // Asleep again, a share started, "Other TV apps", or turned off: this attempt is over.
                active = 0;
                DebugHooks.event("home=auto-open why=" + why + " result=cancelled " + d);
            } else if (!AutoOpenPolicy.retryAt(idx)) {
                finish(app, AutoOpenPolicy.outcome(false, Build.VERSION.SDK_INT, Actions.canOpenFromBackground(app)));
            } else if (AutoOpenPolicy.OPEN.equals(d)) {
                start(app);
            }
        } catch (RuntimeException e) {
            active = 0;
            CrashLog.note(app, "Open on TV start check: " + e);
        }
    }

    private static void finish(Context app, String result) {
        active = 0;
        Prefs.lastAutoOpen(app, why, result);
        DebugHooks.event("home=auto-open why=" + why + " result=" + result + " tries=" + tries);
        if (!AutoOpenPolicy.OK.equals(result)) {
            CrashLog.note(app, "Office TV did not come to the front (" + why + "): " + result);
        }
        MainActivity.refreshNow();
    }

    private static String decide(Context app, int tries) {
        return AutoOpenPolicy.decide(Device.isPhone(app), Prefs.autoOpen(app), interactive(app), CastActivity.busy(),
                PhoneServer.current() != null, OfficeTvApp.resumed(), leftOnPurpose, tries, Build.VERSION.SDK_INT,
                Actions.canOpenFromBackground(app));
    }

    private static boolean interactive(Context c) {
        try {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isInteractive();
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** "wake" (screen on, user present, screensaver ended), "boot", or the trigger itself. */
    private static String kindOf(String why) {
        if ("screen on".equals(why) || "user present".equals(why) || "screensaver ended".equals(why)) return "wake";
        if ("boot".equals(why) || "a11y at boot".equals(why)) return "boot";
        if ("launcher shown".equals(why)) return "launcher";
        return why;
    }

    private static Context appContext(Context c) {
        if (c == null) return null;
        Context a = c.getApplicationContext();
        return a != null ? a : c;
    }
}
