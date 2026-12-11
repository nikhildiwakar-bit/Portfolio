package com.nikhil.officetv;

import android.content.Context;
import android.content.ContextWrapper;

import org.json.JSONObject;

/**
 * The TV app's command contract (PROTOCOL.md sections 5 and 8) on a plain JVM: the app sources are compiled
 * against Robolectric's android-all jar by tests/jvm/run.sh. Only code paths that need no Android runtime
 * are exercised (Build, Log and system services are not available here); the emulator smoke test
 * (tv-app/ci/smoke.sh) covers the rest on real Android.
 */
public final class CommandsTest {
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

    public static void main(String[] args) throws Exception {
        Context ctx = new ContextWrapper(null) {
            @Override
            public Context getApplicationContext() {
                return this;
            }
        };
        Commands cmd = new Commands(ctx);

        System.out.println("-- removed features answer 'not available'");
        String[] removed = {"open", "youtube", "key", "volume", "app", "apps", "file", "screen", "awake", "rename",
            "upload", "unknown", "", "PING", "Cast"};
        for (String name : removed) {
            JSONObject r = cmd.onCommand(name, new JSONObject().put("url", "https://example.com").put("on", true));
            ok(!r.optBoolean("ok", true) && Commands.NOT_AVAILABLE.equals(r.optString("msg")),
                    "'" + name + "' -> ok=false \"" + r.optString("msg") + "\"");
        }
        JSONObject nul = cmd.onCommand(null, null);
        ok(!nul.optBoolean("ok", true) && Commands.NOT_AVAILABLE.equals(nul.optString("msg")), "null command and args");
        eq("This feature is not available on this TV app version.", Commands.NOT_AVAILABLE, "exact wording");

        System.out.println("-- cast: session validation");
        String[] bad = {"", "BAD", "abcdefabcde", "ABCDEFABCDEF12", "abcdefabcdefabcdefabcdefabcdefabc", "abc-def-ghi-jk",
            "abcdefabcdef12 ", "../../etc/passwd"};
        for (String s : bad) {
            JSONObject r = cmd.onCommand("cast", new JSONObject().put("action", "start").put("session", s));
            ok(!r.optBoolean("ok", true) && r.optString("msg").startsWith("Invalid screen sharing session"),
                    "start with session \"" + s + "\" refused");
        }
        JSONObject noSession = cmd.onCommand("cast", new JSONObject().put("action", "start"));
        ok(!noSession.optBoolean("ok", true), "start without a session refused");
        ok(CastActivity.validSession("abcdefabcdef") && CastActivity.validSession("abcdefabcdefabcdefabcdefabcdefab")
                && !CastActivity.validSession(null), "12 and 32 chars valid, null invalid (same rule as tv/cast.js)");

        System.out.println("-- cast: stop");
        JSONObject idle = cmd.onCommand("cast", new JSONObject().put("action", "stop").put("session", "abcdefabcdef12"));
        ok(idle.optBoolean("ok") && "Screen sharing was not running on the TV.".equals(idle.optString("msg")),
                "stop while idle -> ok, \"" + idle.optString("msg") + "\"");
        JSONObject any = cmd.onCommand("cast", new JSONObject().put("action", "stop"));
        ok(any.optBoolean("ok"), "stop without a session while idle -> ok");
        CastActivity.expect("pendingsession01");
        JSONObject early = cmd.onCommand("cast", new JSONObject().put("action", "stop").put("session", "pendingsession01"));
        ok(early.optBoolean("ok") && "Screen sharing stopped on the TV.".equals(early.optString("msg")),
                "stop before the screen opened -> ok, remembered as cancelled");
        long t0 = System.currentTimeMillis();
        ok(!CastActivity.awaitOpened("pendingsession01", 150) && System.currentTimeMillis() - t0 >= 140,
                "awaitOpened times out when the screen never opens");
        eq("", CastActivity.currentSession(), "no session on screen");

        busy(cmd);

        System.out.println("-- receiver URL (must match tv/cast.js receiverUrl)");
        String base = "https://fs-office-tv.up.railway.app/receive.html#s=abcdefabcdef12&code=7K3M9QX2TD";
        eq(base, CastActivity.receiverUrl("abcdefabcdef12", "7K3M9QX2TD", "https://ntfy.sh"), "default relay omitted");
        eq(base, CastActivity.receiverUrl("abcdefabcdef12", "7K3M9QX2TD", "https://ntfy.sh/"), "default relay with / omitted");
        eq(base, CastActivity.receiverUrl("abcdefabcdef12", "7K3M9QX2TD", null), "null relay omitted");
        eq(base + "&relay=https%3A%2F%2Frelay.example.com%2Fntfy",
                CastActivity.receiverUrl("abcdefabcdef12", "7K3M9QX2TD", "https://relay.example.com/ntfy"), "custom relay encoded");
        ok(base.startsWith(CastActivity.RECEIVER_URL + "#"), "fixed receiver page on the website");

        System.out.println("-- web engine version checks");
        eq(83, WebViewInfo.major("83.0.4103.106"), "major(83.0.4103.106)");
        eq(-1, WebViewInfo.major(null), "major(null)");
        eq(-1, WebViewInfo.major("beta"), "major(beta)");
        String ua = "Mozilla/5.0 (Linux; Android 11; t982_ar301 Build/RP1A.200720.011; wv) AppleWebKit/537.36 "
                + "(KHTML, like Gecko) Version/4.0 Chrome/83.0.4103.106 Safari/537.36";
        eq(83, WebViewInfo.majorFromUserAgent(ua), "major from a WebView user agent");
        eq(-1, WebViewInfo.majorFromUserAgent("Mozilla/5.0 (X11; Linux x86_64)"), "no Chrome/ in user agent");
        ok(WebViewInfo.tooOld(71) && !WebViewInfo.tooOld(WebViewInfo.MIN_MAJOR) && !WebViewInfo.tooOld(-1),
                "tooOld: below " + WebViewInfo.MIN_MAJOR + " only; unknown is not too old");
        String old = WebViewInfo.tooOldMessage(66);
        ok(old.contains("66") && old.contains("Android System WebView") && old.contains("update"),
                "old-engine message names the version and what to update");

        System.out.println("-- messages");
        ok(Commands.NEEDS_SETUP.contains("open Office TV") && Commands.NEEDS_SETUP.contains("Allow Office TV to open automatically"),
                "setup message tells the user what to do on the TV");
        JSONObject r = Actions.result(true, "x");
        ok(r.optBoolean("ok") && "x".equals(r.optString("msg")) && r.length() == 2, "Actions.result shape {ok,msg}");

        System.out.println("-- status: lastProblem and problems7d (Office TV 4.9, additive)");
        java.io.File dir = java.nio.file.Files.createTempDirectory("otv-status").toFile();
        FakeContext fc = new FakeContext(dir);
        JSONObject st = new JSONObject();
        Commands.putProblems(st, fc);
        ok("".equals(st.get("lastProblem")) && Integer.valueOf(0).equals(st.get("problems7d")), "no problems: \"\" and 0 " + st);
        long now = System.currentTimeMillis();
        CrashLog.appendProblem(dir, now - 9L * 24 * 3600 * 1000, "crash", "old");
        CrashLog.appendProblem(dir, now - 60000, "renderer-killed", "Android closed the TV's web engine");
        st = new JSONObject();
        Commands.putProblems(st, fc);
        ok(st.get("lastProblem") instanceof String && st.getString("lastProblem").equals(CrashLog.minute(now - 60000) + " renderer-killed"),
                "lastProblem = time + kind: " + st.opt("lastProblem"));
        ok(st.get("problems7d") instanceof Integer && st.getInt("problems7d") == 1, "problems7d counts the last 7 days only");
        StringBuilder longKind = new StringBuilder();
        for (int i = 0; i < 300; i++) longKind.append('k');
        CrashLog.appendProblem(dir, now - 1000, longKind.toString(), "x");
        st = new JSONObject();
        Commands.putProblems(st, fc);
        ok(st.getString("lastProblem").length() <= 160, "lastProblem at most 160 chars");
        ok(!st.has("code") && st.length() == 2, "only the two new fields (no TV code)");

        System.out.println("CommandsTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    /** Office TV 4.9: a live meeting is never replaced (CastActivity.startDecision, Commands.cast). */
    private static void busy(Commands cmd) throws Exception {
        System.out.println("-- busy: the rules of startDecision");
        String a = "meetingsessiona1", b = "othersessionbb22";
        CastActivity.StartDecision.Kind ALLOW = CastActivity.StartDecision.Kind.ALLOW;
        CastActivity.StartDecision.Kind BUSY = CastActivity.StartDecision.Kind.BUSY;
        eq(ALLOW, CastActivity.startDecision(b, "", "", "", "", 0, false).kind, "nothing on screen -> ALLOW");
        eq(ALLOW, CastActivity.startDecision(a, "", a, "", "playing", 600000, false).kind, "the same session again -> ALLOW (kept)");
        for (String st : new String[] {"playing", "approval"}) {
            CastActivity.StartDecision d = CastActivity.startDecision(b, "", a, "", st, 3600000, false);
            ok(d.kind == BUSY && CastActivity.BUSY_LAPTOP.equals(d.message), st + " for an hour -> BUSY with the laptop text");
        }
        eq(BUSY, CastActivity.startDecision(b, "", a, "", "", 19000, false).kind, "opening for 19 s -> BUSY");
        eq(ALLOW, CastActivity.startDecision(b, "", a, "", "", 20000, false).kind, "opening for 20 s (no laptop came) -> ALLOW");
        eq(BUSY, CastActivity.startDecision(b, "", a, "", "waiting", 19999, false).kind, "waiting < 20 s -> BUSY");
        eq(ALLOW, CastActivity.startDecision(b, "", a, "", "waiting", 20000, false).kind, "waiting 20 s -> ALLOW");
        eq(BUSY, CastActivity.startDecision(b, "", a, "", "connecting", 59000, false).kind, "connecting < 60 s -> BUSY");
        eq(ALLOW, CastActivity.startDecision(b, "", a, "", "connecting", 60000, false).kind, "connecting 60 s -> ALLOW");
        eq(BUSY, CastActivity.startDecision(b, "", a, "", "reconnecting", 44000, false).kind, "reconnecting < 45 s -> BUSY");
        eq(ALLOW, CastActivity.startDecision(b, "", a, "", "reconnecting", 45000, false).kind, "reconnecting 45 s -> ALLOW");
        eq(ALLOW, CastActivity.startDecision(b, "", a, "", "ended", 0, false).kind, "ended -> ALLOW");
        CastActivity.StartDecision own = CastActivity.startDecision(b, "browser-1234", a, "browser-1234", "playing", 1000, false);
        ok(own.kind == ALLOW && own.detail.contains("same browser"), "the same owner may replace its own live share: " + own);
        eq(BUSY, CastActivity.startDecision(b, "browser-5678", a, "browser-1234", "playing", 1000, false).kind, "another owner -> BUSY");
        eq(BUSY, CastActivity.startDecision(b, "", a, "", "playing", 1000, false).kind, "no owner (older website) -> BUSY");
        CastActivity.StartDecision ph = CastActivity.startDecision(b, "", "", "", "", 0, true);
        ok(ph.kind == BUSY && CastActivity.BUSY_PHONE.startsWith("A phone is showing its screen on this TV."), "a phone mirroring -> BUSY with the phone text");
        eq("This TV is already showing another laptop. Ask that person to click Stop sharing (or press Back on the TV remote), "
                + "then share again.", CastActivity.BUSY_LAPTOP, "exact laptop text");
        eq("", CastActivity.cleanOwner("short"), "owner: too short ignored");
        eq("", CastActivity.cleanOwner("bad owner!"), "owner: bad characters ignored");
        eq("Ab3_-x9zQ", CastActivity.cleanOwner("Ab3_-x9zQ"), "owner: kept");

        System.out.println("-- busy: cast start while another session opens");
        eq(false, CastActivity.liveBlocking(), "idle: nothing live");
        CastActivity.expect(a, "browser-1234");
        ok(CastActivity.liveBlocking(), "a session opening counts as live");
        long t0 = System.currentTimeMillis();
        JSONObject r = cmd.onCommand("cast", new JSONObject().put("action", "start").put("session", b));
        long waited = System.currentTimeMillis() - t0;
        ok(!r.optBoolean("ok", true) && CastActivity.BUSY_LAPTOP.equals(r.optString("msg")),
                "another laptop -> ok=false \"" + r.optString("msg") + "\"");
        ok(waited >= CastActivity.END_WAIT_MS - 50 && waited < CastActivity.END_WAIT_MS + 1500,
                "it waited " + waited + " ms for the session on screen to end first");
        eq("", CastActivity.currentSession(), "nothing was opened or replaced");
        ok(CastActivity.liveBlocking(), "the opening session is untouched");
        JSONObject same = cmd.onCommand("cast", new JSONObject().put("action", "start").put("session", b).put("owner", "browser-1234"));
        ok(!CastActivity.BUSY_LAPTOP.equals(same.optString("msg")), "the same browser (owner) is not refused: \"" + same.optString("msg") + "\"");

        System.out.println("-- busy: \"Share again with sound\" (the old share ends within the wait)");
        CastActivity.expect(a, "");
        Thread ender = new Thread(() -> {
            try {
                Thread.sleep(300);
            } catch (InterruptedException ignored) {
            }
            CastActivity.cancelExpected(a); // the old share ended
        });
        ender.start();
        long t1 = System.currentTimeMillis();
        CastActivity.StartDecision d = CastActivity.awaitStartDecision(b, "", CastActivity.END_WAIT_MS);
        long w1 = System.currentTimeMillis() - t1;
        ender.join();
        ok(d.allowed() && w1 >= 250 && w1 < 1200, "ALLOW as soon as the old share ended (" + w1 + " ms)");
        eq(false, CastActivity.liveBlocking(), "idle again");
        CastActivity.expect(a, "");
        CastActivity.StartDecision late = CastActivity.awaitStartDecision(b, "", 200);
        ok(!late.allowed() && late.detail.contains("opening"), "still live after the wait -> BUSY: " + late);
        CastActivity.cancelExpected(a);
    }
}
