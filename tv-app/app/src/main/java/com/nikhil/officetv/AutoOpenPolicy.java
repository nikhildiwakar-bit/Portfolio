package com.nikhil.officetv;

/**
 * Pure decision rules for "Office TV comes to the front when the TV turns on" (AutoOpen does the Android side).
 * No Android types here, so tests/jvm/app/AutoOpenPolicyTest checks every rule on a plain JVM.
 */
final class AutoOpenPolicy {
    private AutoOpenPolicy() {}

    /** Decision: open (or reopen) Office TV now. Every other decision starts with "skip-". */
    static final String OPEN = "open";
    static final String SKIP_PHONE = "skip-phone";
    static final String SKIP_OFF = "skip-turned-off";
    static final String SKIP_ASLEEP = "skip-asleep";
    static final String SKIP_CAST = "skip-cast";
    static final String SKIP_PHONE_MIRROR = "skip-phone-mirror";
    static final String SKIP_ON_SCREEN = "skip-on-screen";
    static final String SKIP_LEFT = "skip-left-on-purpose";
    static final String SKIP_BLOCKED = "skip-blocked";
    static final String SKIP_GAVE_UP = "skip-gave-up";

    /** Outcomes after the checks (Prefs.lastAutoOpen, status "autoOpen", the home screen's bottom line). */
    static final String OK = "ok";
    static final String BLOCKED_SETUP = "blocked-setup";
    static final String LOST_RACE = "lost-race";

    /** Checks after each attempt (ms after the trigger); a failed check (except the last) tries again. */
    static final long[] CHECK_MS = {1000, 3000, 7000, 12000};
    /** startActivity calls after the first one. */
    static final int MAX_RETRIES = 3;
    /** After a wake-up or boot, a launcher that takes the screen within this time is answered. */
    static final long WAKE_WINDOW_MS = 20000;
    /** At most this many launcher answers per wake window (no fight with a launcher that keeps coming back). */
    static final int MAX_LAUNCHER_ANSWERS = 3;
    /** The same trigger twice within this time (two receivers, SCREEN_ON + USER_PRESENT) counts once. */
    static final long SAME_TRIGGER_MS = 2000;
    /** The Accessibility service connecting this soon after boot counts as a boot (it binds before BOOT_COMPLETED). */
    static final long BOOT_WINDOW_MS = 180000;

    /**
     * Should Office TV be brought to the front now?
     *
     * @param tries startActivity calls already made for this trigger (0 = the first attempt)
     */
    static String decide(boolean phone, boolean autoOpenOn, boolean interactive, boolean castBusy,
            boolean phoneMirror, boolean resumed, boolean leftOnPurpose, int tries, int sdk,
            boolean canOpenFromBackground) {
        if (phone) return SKIP_PHONE;
        if (!autoOpenOn) return SKIP_OFF;
        // Never switch a sleeping TV on (and an activity started now would only show up at the next wake).
        if (!interactive) return SKIP_ASLEEP;
        // A share on screen or opening: bringing the home screen forward would end it (same task).
        if (castBusy) return SKIP_CAST;
        if (phoneMirror) return SKIP_PHONE_MIRROR;
        if (resumed) return SKIP_ON_SCREEN;
        // "Other TV apps" in this wake period: the person wants the TV's own apps.
        if (leftOnPurpose) return SKIP_LEFT;
        if (tries > MAX_RETRIES) return SKIP_GAVE_UP;
        // Android 10+ drops the start silently without the one-time setup; one try is enough to know.
        if (tries > 0 && blocked(sdk, canOpenFromBackground)) return SKIP_BLOCKED;
        return OPEN;
    }

    /**
     * During the checks: does this decision end the attempt without a result (the TV went to sleep, a share
     * started, "Other TV apps", turned off)? Not for "blocked" or "gave up" (the last check records those) or
     * "on screen" (that is a success).
     */
    static boolean endsAttempt(String decision) {
        return decision != null && !OPEN.equals(decision) && !SKIP_BLOCKED.equals(decision)
                && !SKIP_GAVE_UP.equals(decision) && !SKIP_ON_SCREEN.equals(decision);
    }

    /** The result of the checks: on screen, or why not. */
    static String outcome(boolean resumed, int sdk, boolean canOpenFromBackground) {
        if (resumed) return OK;
        return blocked(sdk, canOpenFromBackground) ? BLOCKED_SETUP : LOST_RACE;
    }

    /** Android 10+ without Accessibility or "Display over other apps": background starts are dropped. */
    static boolean blocked(int sdk, boolean canOpenFromBackground) {
        return sdk >= 29 && !canOpenFromBackground;
    }

    /** True if a check at index i (into CHECK_MS) may try again when Office TV is not on screen. */
    static boolean retryAt(int i) {
        return i >= 0 && i < CHECK_MS.length - 1;
    }

    /** True if a launcher window that appears now should be answered by bringing Office TV back. */
    static boolean answerLauncher(long now, long windowUntil, int answers, boolean leftOnPurpose) {
        return !leftOnPurpose && now < windowUntil && answers < MAX_LAUNCHER_ANSWERS;
    }

    /** True if a trigger is the same as the one that started at lastAt (so it is ignored). */
    static boolean sameTrigger(String kind, String lastKind, long now, long lastAt) {
        return kind != null && kind.equals(lastKind) && lastAt > 0 && now - lastAt >= 0 && now - lastAt < SAME_TRIGGER_MS;
    }

    /**
     * The Accessibility service connected: is this the TV starting (bring Office TV forward before BOOT_COMPLETED)?
     * Not if Office TV was installed or updated after the TV started (a person just set it up).
     *
     * @param sinceBootMs time since the TV started
     * @param installedAt last install or update (wall clock ms)
     * @param bootedAt when the TV started (wall clock ms)
     */
    static boolean a11yAtBoot(long sinceBootMs, long installedAt, long bootedAt) {
        return sinceBootMs >= 0 && sinceBootMs < BOOT_WINDOW_MS && installedAt > 0 && installedAt < bootedAt;
    }

    /** The broadcasts that mean the TV has just started (not MY_PACKAGE_REPLACED: an update opens nothing). */
    static boolean isBootAction(String action) {
        return "android.intent.action.BOOT_COMPLETED".equals(action)
                || "android.intent.action.QUICKBOOT_POWERON".equals(action)
                || "com.htc.intent.action.QUICKBOOT_POWERON".equals(action);
    }

    /** Home screen line, e.g. "ok (screen on, 08:01)"; null if nothing was recorded. */
    static String describe(String result, String why, String time) {
        if (result == null || result.isEmpty()) return null;
        String what;
        switch (result) {
            case OK: what = "ok"; break;
            case BLOCKED_SETUP: what = "blocked by Android, finish the one-time setup"; break;
            case LOST_RACE: what = "another app stayed in front"; break;
            default: what = result;
        }
        StringBuilder b = new StringBuilder(what);
        if (why != null && !why.isEmpty()) {
            b.append(" (").append(why);
            if (time != null && !time.isEmpty()) b.append(", ").append(time);
            b.append(')');
        }
        return b.toString();
    }
}
