package com.nikhil.officetv.sos;

/** SosPolicy (Office TV 5.0 earthquake SOS rules) with a fake clock. */
public final class SosPolicyTest {
    private static int pass, fail;
    private static final long T0 = 1760000000000L;
    private static final long MIN = 60000L;
    private static int seq;

    private static void ok(boolean c, String name) {
        if (c) pass++;
        else fail++;
        System.out.println((c ? "  ok   " : "  FAIL ") + name);
    }

    private static void eq(Object want, Object got, String name) {
        boolean same = want == null ? got == null : want.equals(got);
        ok(same, same ? name : name + "  expected=" + want + " actual=" + got);
    }

    private static SosMessage msg(String kind, long ts) {
        String id = String.format("t%015d", ++seq);
        return new SosMessage(kind, id, ts, "Principal", new byte[0]);
    }

    public static void main(String[] args) {
        sosThenClear();
        replayAndAge();
        failSafe();
        drill();
        oldRetained();
        persistence();
        System.out.println("SosPolicyTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    static void sosThenClear() {
        System.out.println("-- sos, then all clear");
        SosPolicy p = new SosPolicy();
        long now = T0;
        eq(SosPolicy.Screen.NONE, p.screen(now), "nothing at first");
        SosMessage sos = msg("sos", now - 2000);
        eq(SosPolicy.Result.STARTED, p.onMessage(sos, false, now), "fresh SOS starts");
        eq(SosPolicy.Screen.SOS, p.screen(now), "red SOS screen");
        ok(p.siren(now), "siren on");
        ok(p.active(now), "status active");
        eq("Principal", p.by(), "sender label");
        eq(SosPolicy.Result.DUPLICATE, p.onMessage(sos, false, now + 1000), "the same id again is ignored");
        eq(SosPolicy.Result.DUPLICATE, p.onMessage(sos, true, now + 5000), "its retained copy after a reconnect too");
        SosMessage oldClear = msg("clear", sos.ts - 5 * MIN);
        eq(SosPolicy.Result.OLDER, p.onMessage(oldClear, false, now + 2000), "a clear older than the SOS (replay) does not stop it");
        ok(p.siren(now + 2000), "siren still on");
        now += 10 * MIN;
        SosMessage clear = msg("clear", now - 1000);
        eq(SosPolicy.Result.CLEARED, p.onMessage(clear, false, now), "newer clear ends it");
        eq(SosPolicy.Screen.CLEAR, p.screen(now), "green All clear");
        ok(!p.siren(now), "siren off");
        ok(!p.active(now), "status no longer active");
        ok(!p.tick(now + 29000), "green still at 29 s");
        eq(SosPolicy.Screen.CLEAR, p.screen(now + 29000), "green for 30 s");
        ok(p.tick(now + 30000), "tick ends the green screen");
        eq(SosPolicy.Screen.NONE, p.screen(now + 30000), "back to normal after 30 s");
        SosMessage again = msg("sos", sos.ts);
        eq(SosPolicy.Result.ALREADY_CLEARED, p.onMessage(again, true, now + 40000), "a retained SOS from before the clear never starts again");
    }

    static void replayAndAge() {
        System.out.println("-- replay and age");
        SosPolicy p = new SosPolicy();
        long now = T0;
        eq(SosPolicy.Result.TOO_OLD, p.onMessage(msg("sos", now - 11 * MIN), false, now), "live SOS 11 min old: refused (replay)");
        eq(SosPolicy.Result.STARTED, p.onMessage(msg("sos", now - 9 * MIN), false, now), "live SOS 9 min old: accepted");
        p = new SosPolicy();
        eq(SosPolicy.Result.FUTURE, p.onMessage(msg("sos", now + 11 * MIN), false, now), "11 min in the future: refused");
        eq(SosPolicy.Result.STARTED, p.onMessage(msg("sos", now + 2 * MIN), false, now), "2 min ahead (clock skew): accepted");
        p = new SosPolicy();
        SosMessage s1 = msg("sos", now - MIN);
        p.onMessage(s1, false, now);
        // An all clear the admin's phone sent late (slow network): accepted however old, if newer than the SOS.
        SosMessage lateClear = msg("clear", s1.ts + MIN);
        eq(SosPolicy.Result.CLEARED, p.onMessage(lateClear, false, now + 3 * 60 * MIN), "clear newer than the SOS ends it whatever its age");
        p = new SosPolicy();
        eq(SosPolicy.Result.RECORDED, p.onMessage(msg("clear", now - 20 * MIN), true, now), "retained clear with no alarm: only remembered");
        eq(SosPolicy.Screen.NONE, p.screen(now), "no green screen for it");
        eq(SosPolicy.Result.ALREADY_CLEARED, p.onMessage(msg("sos", now - 30 * MIN), true, now), "SOS older than a known clear: ignored");
        SosMessage newer = msg("sos", now - 5 * MIN);
        eq(SosPolicy.Result.STARTED, p.onMessage(newer, true, now), "retained SOS newer than the clear: alarm");
        eq(SosPolicy.Result.OLDER, p.onMessage(msg("sos", now - 6 * MIN), true, now), "an older second SOS does not replace it");
        SosMessage newest = msg("sos", now - MIN);
        eq(SosPolicy.Result.REPLACED, p.onMessage(newest, false, now), "a newer SOS replaces it (new sender and time)");
    }

    static void failSafe() {
        System.out.println("-- 60 min fail-safe and 12 h limit");
        SosPolicy p = new SosPolicy();
        long now = T0;
        p.onMessage(msg("sos", now), false, now);
        ok(p.siren(now + 59 * MIN), "siren at 59 min");
        eq(now + 60 * MIN, p.nextChange(now + MIN), "next change: the siren stops at 60 min");
        ok(!p.siren(now + 60 * MIN), "siren stops at 60 min");
        eq(SosPolicy.Screen.SOS, p.screen(now + 61 * MIN), "red screen stays until clear");
        ok(p.active(now + 5 * 60 * MIN), "still active after 5 h");
        p.tick(now + 12 * 60 * MIN);
        eq(SosPolicy.Screen.NONE, p.screen(now + 12 * 60 * MIN), "screen ends after 12 h without a clear (forgotten)");
        ok(!p.active(now + 12 * 60 * MIN), "not active after 12 h");
    }

    static void drill() {
        System.out.println("-- drill");
        SosPolicy p = new SosPolicy();
        long now = T0;
        eq(SosPolicy.Result.STARTED, p.onMessage(msg("drill", now - 3000), false, now), "drill starts");
        eq(SosPolicy.Screen.DRILL, p.screen(now), "DRILL screen");
        ok(p.siren(now + 59000), "drill siren at 59 s");
        ok(!p.siren(now + 60000), "drill siren stops at 60 s");
        eq(SosPolicy.Screen.DRILL, p.screen(now + 10 * MIN), "drill screen stays until clear");
        eq(SosPolicy.Result.CLEARED, p.onMessage(msg("clear", now + 10 * MIN), false, now + 10 * MIN), "clear ends the drill");
        p = new SosPolicy();
        p.onMessage(msg("drill", now), false, now);
        p.tick(now + 60 * MIN);
        eq(SosPolicy.Screen.NONE, p.screen(now + 60 * MIN), "a drill nobody cleared ends after 60 min");
        p = new SosPolicy();
        p.onMessage(msg("drill", now), false, now);
        eq(SosPolicy.Result.REPLACED, p.onMessage(msg("sos", now + 1000), false, now + 1000), "a real SOS replaces a drill");
        eq(SosPolicy.Screen.SOS, p.screen(now + 1000), "SOS screen");
        ok(p.siren(now + 2 * MIN), "SOS siren runs on after the drill's 60 s");
        eq(SosPolicy.Result.LOWER_PRIORITY, p.onMessage(msg("drill", now + 2000), false, now + 2000), "a drill never replaces an SOS");
        p = new SosPolicy();
        eq(SosPolicy.Result.TOO_OLD, p.onMessage(msg("drill", now - 61 * MIN), true, now), "retained drill over 60 min old: ignored");
        eq(SosPolicy.Result.STARTED, p.onMessage(msg("drill", now - 20 * MIN), true, now), "retained drill 20 min old: screen");
        ok(!p.siren(now), "but no siren (older than 10 min)");
    }

    static void oldRetained() {
        System.out.println("-- a TV that connects later (retained SOS)");
        SosPolicy p = new SosPolicy();
        long now = T0;
        SosMessage s = msg("sos", now - 30 * MIN);
        eq(SosPolicy.Result.STARTED, p.onMessage(s, true, now), "retained SOS 30 min old: alarm");
        ok(p.siren(now), "with the siren");
        ok(!p.siren(now + 30 * MIN), "until 60 min after it was sent");
        p = new SosPolicy();
        eq(SosPolicy.Result.STARTED, p.onMessage(msg("sos", now - 90 * MIN), true, now), "retained SOS 90 min old");
        eq(SosPolicy.Screen.SOS_OLD, p.screen(now), "shown as 'SOS was raised at HH:MM'");
        ok(!p.siren(now), "without the siren");
        ok(p.active(now), "status active");
        p = new SosPolicy();
        eq(SosPolicy.Result.TOO_OLD, p.onMessage(msg("sos", now - 13 * 60 * MIN), true, now), "retained SOS 13 h old: ignored");
    }

    static void persistence() {
        System.out.println("-- saved across restarts");
        SosPolicy p = new SosPolicy();
        long now = T0;
        SosMessage s = msg("sos", now);
        p.onMessage(msg("clear", now - 60 * MIN), true, now);
        p.onMessage(s, false, now);
        SosPolicy q = SosPolicy.restore(p.save());
        eq(SosPolicy.Screen.SOS, q.screen(now + MIN), "alarm restored");
        ok(q.siren(now + MIN), "siren restored");
        eq(SosPolicy.Result.DUPLICATE, q.onMessage(s, true, now + 2 * MIN), "the retained copy after the restart is a duplicate");
        eq(p.lastClearTs(), q.lastClearTs(), "newest clear kept");
        eq(SosPolicy.Screen.NONE, SosPolicy.restore("not json").screen(now), "broken saved state: empty");
        eq(SosPolicy.Screen.NONE, SosPolicy.restore(null).screen(now), "no saved state: empty");
        for (int i = 0; i < 400; i++) q.onMessage(msg("clear", now - 70 * MIN), true, now);
        ok(q.save().length() < 4000, "saved state stays small (" + q.save().length() + " chars)");
    }
}
