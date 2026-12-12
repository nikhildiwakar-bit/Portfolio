package com.nikhil.officetv;

import com.nikhil.officetv.mirror.MirrorProtocol;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/**
 * Office TV 4.9 diagnostics on a plain JVM (tests/jvm/run.sh): the meeting breadcrumb (clean end, unclean end after a
 * simulated restart, reboot, Java crash, exit reason), problems, the Problem report (no TV code, phone secret or
 * session id; the QR copy fits 1200 chars), Prefs.lastCastEndText and the exit-reason helpers.
 */
public final class CrashLogTest {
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

    private static String read(File f) throws Exception {
        return f.isFile() ? new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8) : null;
    }

    private static long at(String s) throws Exception {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse(s).getTime();
    }

    private static List<CrashLog.Meeting> one(CrashLog.Meeting m) {
        List<CrashLog.Meeting> l = new ArrayList<>();
        l.add(m);
        return l;
    }

    public static void main(String[] args) throws Exception {
        File dir = Files.createTempDirectory("otv-crashlog").toFile();
        FakeContext ctx = new FakeContext(dir);
        File crumb = new File(dir, CrashLog.MEETING);

        System.out.println("-- breadcrumb: start, path, clean end");
        long id = CrashLog.meetingStarted(ctx, "laptop", "webrtc", "");
        ok(CrashLog.flush(5000), "background writes finish");
        ok(crumb.isFile(), "meetingStarted writes meeting.txt");
        String c = read(crumb);
        ok(c != null && c.contains("alive=") && c.contains("|laptop|") && c.contains("|webrtc|"), "breadcrumb has last alive and the meeting");
        CrashLog.meetingPath("laptop", "native", "1920x1080 c2.test.avc.decoder");
        CrashLog.flush(5000);
        ok(read(crumb).contains("|native|1920x1080 c2.test.avc.decoder|"), "path change written (native + decoder)");
        CrashLog.meetingEnded(ctx, id, "page-stopped");
        CrashLog.flush(5000);
        ok(!crumb.exists(), "a clean end leaves no breadcrumb");
        String ms = read(new File(dir, CrashLog.MEETINGS));
        ok(ms != null && ms.contains("ended: page-stopped") && ms.contains("laptop, native"), "meeting summary kept: " + ms);
        ok(CrashLog.uncleanEnd(dir, System.currentTimeMillis(), "120.0", 0, null) == null, "no breadcrumb: no unclean end");

        System.out.println("-- breadcrumb: each screen ends only its own meeting");
        long a = CrashLog.meetingStarted(ctx, "laptop", "webrtc", "");
        long b = CrashLog.meetingStarted(ctx, "phone", "native", "");
        CrashLog.meetingEnded(ctx, a, "back");
        CrashLog.flush(5000);
        c = read(crumb);
        ok(c != null && c.contains("|phone|") && !c.contains("|laptop|"), "ending the laptop meeting keeps the phone one");
        CrashLog.meetingEnded(ctx, a, "again");
        CrashLog.meetingEnded(ctx, b, "phone-ended");
        CrashLog.flush(5000);
        ok(!crumb.exists() && !CrashLog.meetingActive(), "all ended: no breadcrumb, no meeting");
        long inv = CrashLog.meetingStarted(ctx, "laptop", "webrtc", "");
        CrashLog.meetingEnded(ctx, inv, "invalid");
        CrashLog.flush(5000);
        ok(!read(new File(dir, CrashLog.MEETINGS)).contains("invalid"), "an invalid start is not a meeting summary");

        System.out.println("-- unclean end after a simulated restart");
        File d1 = Files.createTempDirectory("otv-unclean").toFile();
        long started = at("2026-12-11 10:02"), alive = at("2026-12-11 11:47"), now = at("2026-12-11 11:50");
        CrashLog.Meeting m = new CrashLog.Meeting(7, "laptop", started, "webrtc", "");
        m.webview = "83.0.4103.106";
        CrashLog.writeBreadcrumb(d1, one(m), started, 0);
        CrashLog.writeBreadcrumb(d1, one(m), alive, 0); // a heartbeat
        CrashLog.Unclean u = CrashLog.uncleanEnd(d1, now, "120.0.6099.230", 0, null);
        ok(u != null && u.laptop && !u.rebooted && u.lastAlive == alive, "unclean end found (laptop, last alive)");
        String t = u == null ? "" : u.text;
        ok(t.contains("Stopped unexpectedly during a meeting") && t.contains("started 10:02") && t.contains("last alive 11:47")
                && t.contains("webrtc") && t.contains("WebView 83→120"), "text: " + t);
        ok(!new File(d1, CrashLog.MEETING).exists(), "breadcrumb removed");
        ok(CrashLog.uncleanEnd(d1, now, "120.0.6099.230", 0, null) == null, "reported once only");
        List<CrashLog.Problem> ps = CrashLog.problems(d1);
        ok(ps.size() == 1 && "unexpected".equals(ps.get(0).kind) && ps.get(0).at == alive, "one 'unexpected' problem at last alive");
        eq(1, CrashLog.problems7d(d1, now), "problems7d");
        eq("2026-12-11 11:47 unexpected", CrashLog.statusText(ps.get(ps.size() - 1)), "status lastProblem");
        ok(read(new File(d1, CrashLog.MEETINGS)).contains("stopped unexpectedly"), "meeting summary says it stopped unexpectedly");
        eq(0, CrashLog.problems7d(d1, now + 8L * 24 * 3600 * 1000), "problems7d forgets after 7 days");

        System.out.println("-- 5.1: who shared is in the breadcrumb, the summary and the unclean-end text");
        File dw = Files.createTempDirectory("otv-who").toFile();
        CrashLog.Meeting mw = new CrashLog.Meeting(8, "laptop", started, "webrtc", "");
        mw.who = "Nikhil Diwakar";
        CrashLog.writeBreadcrumb(dw, one(mw), alive, 0);
        ok(read(new File(dw, CrashLog.MEETING)).contains("|Nikhil Diwakar"), "breadcrumb has the name");
        CrashLog.Meeting backW = CrashLog.Meeting.parse(mw.line());
        ok(backW != null && "Nikhil Diwakar".equals(backW.who), "breadcrumb line round trip");
        CrashLog.Meeting old10 = CrashLog.Meeting.parse("m=3|laptop|" + started + "|webrtc||83|0|0|0|0");
        ok(old10 != null && old10.who.isEmpty(), "a 5.0 breadcrumb (10 fields) still parses");
        CrashLog.Unclean uw = CrashLog.uncleanEnd(dw, now, "83", 0, null);
        ok(uw != null && "Nikhil Diwakar".equals(uw.who) && uw.text.contains("by Nikhil Diwakar"), "unclean end names who shared: " + (uw == null ? "" : uw.text));
        ok(read(new File(dw, CrashLog.MEETINGS)).contains("laptop, webrtc, by Nikhil Diwakar"), "meeting summary names who shared");
        ok(CrashLog.meetingLine(new CrashLog.Meeting(9, "phone", started, "native", ""), alive, "ended: x").contains("phone, native  "),
                "no name: the summary is as before");

        System.out.println("-- unclean end with Android's exit reason and a frozen screen");
        CrashLog.writeBreadcrumb(d1, one(m), alive, 12000);
        List<CrashLog.Exit> exits = new ArrayList<>();
        exits.add(CrashLog.exit(alive + 20000, 3, 0, 125, 812 * 1024, 900 * 1024, "com.nikhil.officetv", true, "low memory"));
        u = CrashLog.uncleanEnd(d1, now, "83.0.4103.106", 0, exits);
        t = u == null ? "" : u.text;
        ok(t.contains("Android: LOW_MEMORY, foreground service, pss 812 MB") && t.contains("frozen for 12 s") && !t.contains("WebView 83"),
                "text: " + t);
        ok(exits.get(0).matched, "exit reason matched (not a second problem)");

        System.out.println("-- the TV restarted (power cut) during a meeting");
        CrashLog.writeBreadcrumb(d1, one(m), alive, 0);
        u = CrashLog.uncleanEnd(d1, now, "83.0.4103.106", alive + 60000, null);
        ok(u != null && u.rebooted && u.text.contains("restarted or lost power"), "reboot recognised: " + (u == null ? "" : u.text));
        ps = CrashLog.problems(d1);
        eq("tv-restarted", ps.get(ps.size() - 1).kind, "problem kind");

        System.out.println("-- a Java crash during a meeting is one problem, not two");
        File d2 = Files.createTempDirectory("otv-crash").toFile();
        FakeContext c2 = new FakeContext(d2);
        long n2 = System.currentTimeMillis();
        CrashLog.Meeting m2 = new CrashLog.Meeting(1, "laptop", n2 - 600000, "webrtc", "");
        CrashLog.writeBreadcrumb(d2, one(m2), n2 - 5000, 0);
        CrashLog.crashed(c2, Thread.currentThread(), new IllegalStateException("boom"));
        String crash = read(new File(d2, CrashLog.CRASH));
        ok(crash != null && crash.contains("IllegalStateException: boom") && crash.contains("Model: "), "last_crash.txt written synchronously");
        eq(1, CrashLog.problems(d2).size(), "crash problem recorded");
        u = CrashLog.uncleanEnd(d2, n2 + 1000, null, 0, null);
        ok(u != null && u.text.contains("because it crashed"), "unclean end names the crash");
        eq(1, CrashLog.problems(d2).size(), "no second problem for the same event");

        System.out.println("-- process start: Prefs and the banner");
        File d3 = Files.createTempDirectory("otv-start").toFile();
        FakeContext c3 = new FakeContext(d3);
        long n3 = System.currentTimeMillis();
        CrashLog.writeBreadcrumb(d3, one(new CrashLog.Meeting(1, "laptop", n3 - 600000, "webrtc", "")), n3 - 20000, 0);
        CrashLog.startupChecks(c3, null);
        CrashLog.flush(5000);
        eq("unexpected", c3.prefs.getString("last_cast_end", null), "Prefs.lastCastEnd = unexpected");
        eq(n3 - 20000, c3.prefs.getLong("last_cast_end_at", 0), "at the last alive time");
        String lce = com.nikhil.officetv.Prefs.lastCastEndText(c3);
        ok(lce != null && lce.startsWith("Office TV stopped unexpectedly"), "Last share ended: " + lce);
        eq(n3 - 20000, CrashLog.restartedAfterProblemAt(), "banner time");
        eq("laptop", CrashLog.restartedKind(), "banner kind");
        ok(CrashLog.lastProblemStatus(c3).endsWith(" unexpected"), "status lastProblem: " + CrashLog.lastProblemStatus(c3));
        eq(1, CrashLog.problems7d(c3), "status problems7d");
        CrashLog.lastProblemLine(c3);
        String line = CrashLog.lastProblemLine(c3);
        ok(line != null && line.contains("Stopped unexpectedly"), "home screen line: " + line);
        long again = CrashLog.meetingStarted(c3, "laptop", "webrtc", "");
        eq(0L, CrashLog.restartedAfterProblemAt(), "a new meeting hides the banner");
        CrashLog.meetingEnded(c3, again, "back");
        CrashLog.flush(5000);

        System.out.println("-- notes are asynchronous and counted");
        for (int i = 0; i < 5; i++) CrashLog.note(ctx, "same message");
        CrashLog.flush(5000);
        String notes = read(new File(dir, CrashLog.NOTES));
        ok(notes != null && notes.trim().endsWith("same message (x5)"), "repeats counted: " + (notes == null ? "" : notes.trim()));
        CrashLog.trimMemory(ctx, 10);
        CrashLog.trimMemory(ctx, 10);
        CrashLog.trimMemory(ctx, 20);
        CrashLog.flush(5000);
        CrashLog.flush(5000);
        notes = read(new File(dir, CrashLog.NOTES));
        ok(notes.contains("Memory low (RUNNING_LOW)") && notes.indexOf("Memory low") == notes.lastIndexOf("Memory low")
                && !notes.contains("(x2)") && !notes.contains("UI_HIDDEN"), "trim memory noted once per level, UI_HIDDEN ignored");

        System.out.println("-- Problem report: never the TV code, the phone secret or session ids");
        ctx.prefs.map.put("pair_code", "4821");
        String secret = MirrorProtocol.base64UrlEncode(com.nikhil.officetv.Prefs.phoneSecret(ctx));
        String session = "ci0a1b2c3d4e5f6a7";
        CrashLog.note(ctx, "Another TV uses code 4821: picking a new one.");
        CrashLog.note(ctx, "Cast screen did not start: https://fs-office-tv.up.railway.app/receive.html#s=" + session + "&code=4821&ip=192.168.1.5");
        CrashLog.note(ctx, "link officetvphone://connect?h=192.168.1.5&p=47300&k=" + secret + "&n=TV&c=4821");
        CrashLog.note(ctx, "session " + session + " failed; another abcdefghijklmnop");
        CrashLog.note(ctx, "bare 4821 here, and the secret " + secret);
        CrashLog.problem(ctx, "renderer-killed", "Android closed the TV's web engine during a meeting (low memory).");
        CrashLog.flush(5000);
        String r = CrashLog.report(ctx);
        ok(!r.contains("4821"), "no TV code");
        ok(!r.contains(secret), "no phone secret");
        ok(!r.contains(session) && !r.contains("abcdefghijklmnop"), "no session ids");
        ok(r.contains("Another TV uses code ####") && r.contains("== Problems") && r.contains("== Notes")
                && r.contains("== Last meetings") && r.contains("== Android exit reasons") && r.contains("== Last crash")
                && r.contains("renderer-killed"), "report sections and scrubbed notes");
        ok(r.startsWith("Office TV problem report") && r.contains("App: ") && r.contains("Model: ") && r.contains("WebView: "), "header");
        String q = CrashLog.compact(r);
        ok(q.startsWith(CrashLog.QR_PREFIX) && q.length() <= CrashLog.QR_MAX, "QR text " + q.length() + " chars");
        String back = CrashLog.decode(q);
        ok(back != null && back.startsWith("Office TV problem report") && back.contains("renderer-killed"), "QR text decodes");
        ok(back != null && !back.contains("4821") && !back.contains(secret) && !back.contains(session), "QR text has no secrets");

        System.out.println("-- QR copy fits 1200 chars after compaction");
        Random rnd = new Random(1);
        for (int i = 0; i < 25; i++) {
            StringBuilder s = new StringBuilder("noise ");
            for (int k = 0; k < 190; k++) s.append((char) ('!' + rnd.nextInt(90)));
            CrashLog.note(ctx, s.toString());
        }
        CrashLog.flush(5000);
        String big = CrashLog.report(ctx);
        ok(CrashLog.encode(big).length() > CrashLog.QR_MAX, "uncompacted report is too big (" + CrashLog.encode(big).length() + ")");
        String qb = CrashLog.compact(big);
        String bb = CrashLog.decode(qb);
        ok(qb.length() <= CrashLog.QR_MAX && bb != null && bb.contains("== Problems") && bb.contains("renderer-killed"),
                "compacted: " + qb.length() + " chars, newest problem kept");
        StringBuilder huge = new StringBuilder();
        for (int i = 0; i < 20000; i++) huge.append((char) ('!' + rnd.nextInt(90)));
        ok(CrashLog.compact(huge.toString()).length() <= CrashLog.QR_MAX, "even a report without sections fits");

        System.out.println("-- Prefs.lastCastEndText");
        long when = at("2026-12-11 14:32");
        eq("another laptop started sharing at 14:32", com.nikhil.officetv.Prefs.lastCastEndText("replaced", when), "replaced");
        eq("Office TV stopped unexpectedly during the share (see Problem report) at 14:32",
                com.nikhil.officetv.Prefs.lastCastEndText("unexpected", when), "unexpected");
        eq("the TV's web engine crashed at 14:32", com.nikhil.officetv.Prefs.lastCastEndText("renderer-crashed", when), "renderer-crashed");
        eq("Android closed the TV's web engine (low memory) at 14:32",
                com.nikhil.officetv.Prefs.lastCastEndText("renderer-killed", when), "renderer-killed");
        eq("the TV restarted or lost power during the share at 14:32",
                com.nikhil.officetv.Prefs.lastCastEndText("tv-restarted", when), "tv-restarted");
        eq("the TV showed \"Screen sharing stopped\" at 14:32",
                com.nikhil.officetv.Prefs.lastCastEndText("message: Screen sharing stopped", when), "message");
        eq(null, com.nikhil.officetv.Prefs.lastCastEndText(null, when), "none");
        eq(null, com.nikhil.officetv.Prefs.lastCastEndText("back", 0), "no time");

        System.out.println("-- exit reasons and ANR traces");
        eq("LOW_MEMORY", CrashLog.reasonName(3), "reason 3");
        eq("DEPENDENCY_DIED", CrashLog.reasonName(12), "reason 12");
        eq("low-memory", CrashLog.problemKind(3), "low memory is a problem");
        eq("webview-update", CrashLog.problemKind(12), "dependency died is a problem");
        eq(null, CrashLog.problemKind(10), "user request is not a problem");
        CrashLog.Exit e = CrashLog.exit(when, 2, 9, 400, 0, 0, "com.nikhil.officetv:sandboxed_process0", false, null);
        ok(e.line.contains("SIGNALED (signal 9), cached") && e.line.contains("[com.nikhil.officetv:sandboxed_process0]"), e.line);
        StringBuilder tr = new StringBuilder("----- pid 1 -----\n\"Signal Catcher\" daemon prio=10\n  at x.Y.z(Y.java:1)\n\n");
        tr.append("\"main\" prio=5 tid=1 Blocked\n  | group=\"main\"\n");
        for (int i = 0; i < 30; i++) tr.append("  at com.a.B.f").append(i).append("(B.java:").append(i).append(")\n");
        tr.append("\n\"other\" prio=5\n  at q.W.e(W.java:1)\n");
        String main = CrashLog.anrMainFrames(tr.toString(), CrashLog.ANR_FRAMES);
        ok(main != null && main.startsWith("\"main\" prio=5") && main.contains("at com.a.B.f0(") && main.contains("at com.a.B.f24(")
                && !main.contains("f25(") && !main.contains("Signal Catcher") && !main.contains("q.W"), "main thread, 25 frames");
        eq(null, CrashLog.anrMainFrames("no main here", 25), "no main thread");

        System.out.println("-- Clear");
        long keep = CrashLog.meetingStarted(ctx, "laptop", "webrtc", "");
        CrashLog.flush(5000);
        CrashLog.clear(ctx);
        CrashLog.flush(5000);
        ok(!new File(dir, CrashLog.NOTES).exists() && !new File(dir, CrashLog.PROBLEMS).exists()
                && !new File(dir, CrashLog.MEETINGS).exists(), "problem files deleted");
        ok(crumb.isFile(), "the running meeting's breadcrumb stays");
        eq(0, CrashLog.problems7d(ctx), "problems7d after Clear");
        eq("", CrashLog.lastProblemStatus(ctx), "lastProblem after Clear");
        CrashLog.meetingEnded(ctx, keep, "back");
        CrashLog.flush(5000);

        System.out.println("CrashLogTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
