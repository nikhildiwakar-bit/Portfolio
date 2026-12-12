package com.nikhil.officetv;

/** Office TV 4.9: when the TV code is renewed (CodeLifetime): never on open or start, 2 minutes after a meeting. */
public final class CodeLifetimeTest {
    private static int pass;
    private static int fail;

    private static void ok(boolean cond, String name) {
        if (cond) pass++;
        else fail++;
        System.out.println((cond ? "  ok   " : "  FAIL ") + name);
    }

    public static void main(String[] args) {
        final long T0 = 1760000000000L;
        final long M = CodeLifetime.AFTER_MEETING_MS;
        ok(M == 120000, "2 minutes after a meeting");

        System.out.println("-- no meeting: the code stays");
        CodeLifetime l = new CodeLifetime();
        ok(!l.due(false, T0) && l.waitMs(T0) == -1, "nothing planned");
        l.meetingEnded("1234", T0); // the app started without a recorded meeting
        ok(!l.due(false, T0 + 10 * M) && l.renewAt == 0, "an app start without a meeting plans nothing");

        System.out.println("-- a meeting ends: a new code 2 minutes later");
        l.meetingStarted("1234");
        ok(!l.due(true, T0 + 10 * M), "never during the meeting");
        l.meetingEnded("1234", T0);
        ok(l.renewAt == T0 + M && l.waitMs(T0) == M, "planned for 2 minutes after the end");
        ok(!l.due(false, T0 + M - 1), "not before");
        ok(l.due(false, T0 + M), "due after 2 minutes");
        ok(!l.due(true, T0 + M), "not while another meeting is live");
        ok("after-meeting".equals(l.reason()), "reason after-meeting");
        l.renewed();
        ok(!l.due(false, T0 + 2 * M) && l.waitMs(T0) == -1, "renewed: nothing pending");

        System.out.println("-- \"Share again with sound\" / a quick re-share within 2 minutes keeps the code");
        l.meetingStarted("5678");
        l.meetingEnded("5678", T0);
        l.meetingStarted("5678"); // 300 ms later
        ok(l.renewAt == 0 && !l.due(true, T0 + M) && !l.due(false, T0 + M), "the new meeting cancels the plan");
        l.meetingEnded("5678", T0 + 600000);
        ok(l.due(false, T0 + 600000 + M), "and its own end plans the next renewal");
        l.renewed();

        System.out.println("-- the code changed during the meeting (button, another TV): nothing more");
        l.meetingStarted("1111");
        l.meetingEnded("2222", T0);
        ok(l.renewAt == 0 && !l.due(false, T0 + 10 * M), "no second change after the meeting");

        System.out.println("-- another TV has the code");
        ok(l.conflict(false), "idle: renew now");
        ok(!l.conflict, "nothing pending when renewed at once");
        l.meetingStarted("3333");
        ok(!l.conflict(true) && l.conflict, "during a meeting: pending");
        ok(!l.due(true, T0), "still not during the meeting");
        ok(l.due(false, T0) && "taken".equals(l.reason()), "due right after it, reason taken");
        l.renewed();
        ok(!l.conflict && !l.due(false, T0), "renewed: cleared");

        System.out.println("-- the clock jumped back after the plan was made");
        CodeLifetime j = new CodeLifetime();
        j.meetingStarted("4444");
        j.meetingEnded("4444", T0 + 24 * 3600 * 1000L);
        ok(j.due(false, T0) && j.waitMs(T0) == M, "a plan more than 2 minutes away is due now (and never waits longer)");

        System.out.println("-- line mode (4.9+): the after-meeting renewal waits while the line holds the code");
        CodeLifetime ln = new CodeLifetime();
        ln.meetingStarted("5555");
        ln.meetingEnded("5555", T0);
        ok(!ln.due(false, true, T0 + M + 1000), "people in the line: no renewal after the meeting");
        ok(ln.due(false, false, T0 + M + 1000), "the line is empty or expired: renewed now");
        ok(ln.conflict(false), "another TV has the code, nothing live: renew now, even with a line (it is told 'new-meeting')");
        ok(!ln.conflict(true), "during a meeting: pending");
        ok(!ln.due(true, true, T0), "never during a live meeting");
        ok(ln.due(false, true, T0) && "taken".equals(ln.reason()), "right after it, even with a line");

        System.out.println("CodeLifetimeTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
