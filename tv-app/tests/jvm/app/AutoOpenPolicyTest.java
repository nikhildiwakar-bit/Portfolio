package com.nikhil.officetv;

/**
 * Office TV 4.9: the rules for bringing Office TV to the front when the TV is switched on (AutoOpenPolicy), as a
 * decision table. Pure Java: no Android runtime needed. The emulator smoke test (tv-app/ci/smoke.sh, "power")
 * checks the same behaviour on real Android.
 */
public final class AutoOpenPolicyTest {
    private static int pass;
    private static int fail;

    private static void ok(boolean cond, String name) {
        if (cond) pass++;
        else fail++;
        System.out.println((cond ? "  ok   " : "  FAIL ") + name);
    }

    private static void eq(Object want, Object got, String name) {
        boolean same = want == null ? got == null : want.equals(got);
        ok(same, same ? name : name + "  expected=" + want + " actual=" + got);
    }

    /** One row of the table; every argument named, defaults = a TV that should open. */
    private static final class Row {
        boolean phone, autoOpen = true, interactive = true, cast, mirror, resumed, left, canOpen = true;
        int tries, sdk = 30;

        String decide() {
            return AutoOpenPolicy.decide(phone, autoOpen, interactive, cast, mirror, resumed, left, tries, sdk, canOpen);
        }
    }

    public static void main(String[] args) {
        System.out.println("-- decide: the normal case opens");
        eq(AutoOpenPolicy.OPEN, new Row().decide(), "TV awake, nothing on screen, set up -> open");
        for (int sdk : new int[] {21, 24, 28, 29, 30, 33, 34}) {
            Row r = new Row();
            r.sdk = sdk;
            eq(AutoOpenPolicy.OPEN, r.decide(), "API " + sdk + " first try -> open");
        }

        System.out.println("-- decide: each skip condition on its own");
        Row r = new Row();
        r.phone = true;
        eq(AutoOpenPolicy.SKIP_PHONE, r.decide(), "phone -> skip");
        r = new Row();
        r.autoOpen = false;
        eq(AutoOpenPolicy.SKIP_OFF, r.decide(), "'When the TV turns on: TV home' -> skip");
        r = new Row();
        r.interactive = false;
        eq(AutoOpenPolicy.SKIP_ASLEEP, r.decide(), "TV asleep -> skip (never switch a TV on)");
        r = new Row();
        r.cast = true;
        eq(AutoOpenPolicy.SKIP_CAST, r.decide(), "share on screen or opening -> skip");
        r = new Row();
        r.mirror = true;
        eq(AutoOpenPolicy.SKIP_PHONE_MIRROR, r.decide(), "phone mirroring -> skip");
        r = new Row();
        r.resumed = true;
        eq(AutoOpenPolicy.SKIP_ON_SCREEN, r.decide(), "Office TV already on screen -> skip");
        r = new Row();
        r.left = true;
        eq(AutoOpenPolicy.SKIP_LEFT, r.decide(), "'Other TV apps' in this wake period -> skip");

        System.out.println("-- decide: retries");
        for (int t = 1; t <= AutoOpenPolicy.MAX_RETRIES; t++) {
            r = new Row();
            r.tries = t;
            eq(AutoOpenPolicy.OPEN, r.decide(), "retry " + t + " -> open");
        }
        r = new Row();
        r.tries = AutoOpenPolicy.MAX_RETRIES + 1;
        eq(AutoOpenPolicy.SKIP_GAVE_UP, r.decide(), "after " + AutoOpenPolicy.MAX_RETRIES + " retries -> give up");
        r = new Row();
        r.sdk = 29;
        r.canOpen = false;
        eq(AutoOpenPolicy.OPEN, r.decide(), "API 29 without the setup: the first try is still made");
        r.tries = 1;
        eq(AutoOpenPolicy.SKIP_BLOCKED, r.decide(), "API 29 without the setup: no retries (Android drops them)");
        r = new Row();
        r.sdk = 28;
        r.canOpen = false;
        r.tries = 2;
        eq(AutoOpenPolicy.OPEN, r.decide(), "API 28: background starts allowed, retries go on");

        System.out.println("-- decide: never opens while asleep or during a share, whatever else holds");
        int rows = 0, bad = 0;
        boolean[] tf = {false, true};
        for (boolean phone : tf) for (boolean on : tf) for (boolean inter : tf) for (boolean cast : tf)
        for (boolean mirror : tf) for (boolean resumed : tf) for (boolean left : tf) for (boolean can : tf)
        for (int sdk : new int[] {21, 28, 29, 34}) for (int tries = 0; tries <= AutoOpenPolicy.MAX_RETRIES + 1; tries++) {
            String d = AutoOpenPolicy.decide(phone, on, inter, cast, mirror, resumed, left, tries, sdk, can);
            boolean open = AutoOpenPolicy.OPEN.equals(d);
            boolean mayOpen = !phone && on && inter && !cast && !mirror && !resumed && !left
                    && tries <= AutoOpenPolicy.MAX_RETRIES && (tries == 0 || sdk < 29 || can);
            rows++;
            if (open != mayOpen) {
                bad++;
                if (bad <= 5) System.out.println("    mismatch: phone=" + phone + " on=" + on + " interactive=" + inter
                        + " cast=" + cast + " mirror=" + mirror + " resumed=" + resumed + " left=" + left + " can=" + can
                        + " sdk=" + sdk + " tries=" + tries + " -> " + d);
            }
            if (!open && !d.startsWith("skip-")) {
                bad++;
                System.out.println("    not open and not a skip: " + d);
            }
        }
        ok(bad == 0, "full table (" + rows + " rows): opens exactly when allowed");
        for (boolean cast : tf) for (int tries = 0; tries < 6; tries++) {
            ok(!AutoOpenPolicy.OPEN.equals(AutoOpenPolicy.decide(false, true, false, cast, false, false, false, tries, 34, true)),
                    "asleep (cast=" + cast + ", tries=" + tries + ") -> never open");
        }
        for (int tries = 0; tries < 6; tries++) {
            ok(!AutoOpenPolicy.OPEN.equals(AutoOpenPolicy.decide(false, true, true, true, false, false, false, tries, 21, true)),
                    "share busy (tries=" + tries + ") -> never open");
        }

        System.out.println("-- during the checks: what ends an attempt without a result");
        for (String d : new String[] {AutoOpenPolicy.SKIP_ASLEEP, AutoOpenPolicy.SKIP_CAST, AutoOpenPolicy.SKIP_PHONE_MIRROR,
                AutoOpenPolicy.SKIP_LEFT, AutoOpenPolicy.SKIP_OFF, AutoOpenPolicy.SKIP_PHONE}) {
            ok(AutoOpenPolicy.endsAttempt(d), d + " ends the attempt");
        }
        for (String d : new String[] {AutoOpenPolicy.OPEN, AutoOpenPolicy.SKIP_BLOCKED, AutoOpenPolicy.SKIP_GAVE_UP,
                AutoOpenPolicy.SKIP_ON_SCREEN}) {
            ok(!AutoOpenPolicy.endsAttempt(d), d + " does not end it (the checks go on and record a result)");
        }

        System.out.println("-- outcome after the checks");
        eq(AutoOpenPolicy.OK, AutoOpenPolicy.outcome(true, 34, false), "on screen -> ok (even without the setup)");
        eq(AutoOpenPolicy.OK, AutoOpenPolicy.outcome(true, 21, true), "on screen on API 21 -> ok");
        eq(AutoOpenPolicy.BLOCKED_SETUP, AutoOpenPolicy.outcome(false, 29, false), "API 29, no setup, not on screen -> blocked-setup");
        eq(AutoOpenPolicy.LOST_RACE, AutoOpenPolicy.outcome(false, 29, true), "API 29, set up, not on screen -> lost-race");
        eq(AutoOpenPolicy.LOST_RACE, AutoOpenPolicy.outcome(false, 28, false), "API 28, not on screen -> lost-race");

        System.out.println("-- checks and retries");
        eq(4, AutoOpenPolicy.CHECK_MS.length, "checks at +1, +3, +7 and +12 s");
        eq(1000L, AutoOpenPolicy.CHECK_MS[0], "first check at +1 s");
        eq(3000L, AutoOpenPolicy.CHECK_MS[1], "second check at +3 s");
        eq(7000L, AutoOpenPolicy.CHECK_MS[2], "third check at +7 s");
        ok(AutoOpenPolicy.retryAt(0) && AutoOpenPolicy.retryAt(1) && AutoOpenPolicy.retryAt(2), "retry at +1, +3, +7 s");
        ok(!AutoOpenPolicy.retryAt(3) && !AutoOpenPolicy.retryAt(-1), "the last check only records the result");
        eq(3, AutoOpenPolicy.MAX_RETRIES, "at most 3 retries");
        int retries = 0;
        for (int i = 0; i < AutoOpenPolicy.CHECK_MS.length; i++) if (AutoOpenPolicy.retryAt(i)) retries++;
        eq(AutoOpenPolicy.MAX_RETRIES, retries, "one retry per retrying check");

        System.out.println("-- launcher window after a wake-up");
        long w = 100000;
        ok(AutoOpenPolicy.answerLauncher(w - 1, w, 0, false), "inside the 20 s window -> answer");
        ok(!AutoOpenPolicy.answerLauncher(w, w, 0, false), "window over -> no answer");
        ok(!AutoOpenPolicy.answerLauncher(w - 1, w, 0, true), "after 'Other TV apps' -> no answer");
        ok(AutoOpenPolicy.answerLauncher(w - 1, w, AutoOpenPolicy.MAX_LAUNCHER_ANSWERS - 1, false), "below the answer limit -> answer");
        ok(!AutoOpenPolicy.answerLauncher(w - 1, w, AutoOpenPolicy.MAX_LAUNCHER_ANSWERS, false), "answer limit reached -> no answer");
        ok(!AutoOpenPolicy.answerLauncher(5, 0, 0, false), "no wake-up yet (window 0) -> no answer");
        eq(20000L, AutoOpenPolicy.WAKE_WINDOW_MS, "window is 20 s");

        System.out.println("-- the same trigger twice");
        ok(AutoOpenPolicy.sameTrigger("wake", "wake", 1500, 1000), "wake 0.5 s after wake -> same");
        ok(!AutoOpenPolicy.sameTrigger("wake", "wake", 3001, 1000), "wake 2 s later -> new");
        ok(!AutoOpenPolicy.sameTrigger("launcher", "wake", 1500, 1000), "launcher after wake -> new");
        ok(!AutoOpenPolicy.sameTrigger("wake", null, 1500, 0), "first trigger -> new");
        ok(!AutoOpenPolicy.sameTrigger("wake", "wake", 500, 1000), "clock went back -> new");

        System.out.println("-- Accessibility connected at boot");
        long boot = 1_700_000_000_000L;
        ok(AutoOpenPolicy.a11yAtBoot(20000, boot - 86400000L, boot), "20 s after boot, installed yesterday -> boot");
        ok(!AutoOpenPolicy.a11yAtBoot(20000, boot + 5000, boot), "installed after this boot (setup, CI) -> not boot");
        ok(!AutoOpenPolicy.a11yAtBoot(AutoOpenPolicy.BOOT_WINDOW_MS, boot - 1000, boot), "3 min after boot -> not boot");
        ok(!AutoOpenPolicy.a11yAtBoot(20000, 0, boot), "install time unknown -> not boot");

        System.out.println("-- boot broadcasts");
        ok(AutoOpenPolicy.isBootAction("android.intent.action.BOOT_COMPLETED"), "BOOT_COMPLETED opens");
        ok(AutoOpenPolicy.isBootAction("android.intent.action.QUICKBOOT_POWERON"), "QUICKBOOT_POWERON opens");
        ok(AutoOpenPolicy.isBootAction("com.htc.intent.action.QUICKBOOT_POWERON"), "HTC QUICKBOOT_POWERON opens");
        ok(!AutoOpenPolicy.isBootAction("android.intent.action.MY_PACKAGE_REPLACED"), "an app update opens nothing");
        ok(!AutoOpenPolicy.isBootAction("android.intent.action.LOCKED_BOOT_COMPLETED"), "LOCKED_BOOT_COMPLETED is not used");
        ok(!AutoOpenPolicy.isBootAction(null), "no action -> nothing");

        System.out.println("-- home screen line");
        eq("ok (screen on, 08:01)", AutoOpenPolicy.describe("ok", "screen on", "08:01"), "ok line");
        ok(AutoOpenPolicy.describe("blocked-setup", "boot", "07:59").contains("one-time setup"), "blocked line says what to do");
        ok(AutoOpenPolicy.describe("lost-race", "screen on", null).startsWith("another app stayed in front"), "lost-race line");
        eq(null, AutoOpenPolicy.describe("", "boot", "07:59"), "nothing recorded -> no line");
        eq(null, AutoOpenPolicy.describe(null, null, null), "null -> no line");

        System.out.println("AutoOpenPolicyTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
