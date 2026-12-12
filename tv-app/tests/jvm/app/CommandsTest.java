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
        line(cmd, ctx);
        presenter();
        builtInCast();
        approval();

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

    /** Office TV 5.3: "Ask before showing a laptop": the setting, the status field, when the TV asks, the URL. */
    private static void approval() throws Exception {
        System.out.println("-- 5.3 ask before showing: setting and status field");
        FakeContext fc = new FakeContext(java.nio.file.Files.createTempDirectory("otv-approve").toFile());
        ok(Prefs.approveEvery(fc), "default ON (a new TV asks before showing any laptop)");
        JSONObject st = new JSONObject();
        Commands.putApproval(st, fc);
        ok(Boolean.TRUE.equals(st.get("approveEvery")) && st.length() == 1, "status approveEvery is a boolean true: " + st);
        Prefs.setApproveEvery(fc, false);
        st = new JSONObject();
        Commands.putApproval(st, fc);
        ok(Boolean.FALSE.equals(st.get("approveEvery")), "turned off: false " + st);
        ok(fc.getSharedPreferences("cfg", 0).getBoolean("approve_every", true) == false, "stored under approve_every");
        Prefs.setApproveEvery(fc, true);
        ok(Prefs.approveEvery(fc), "on again");
        eq(null, Prefs.lastApproval(fc), "no answer yet");
        Prefs.lastApproval(fc, "Allowed Nikhil Diwakar 11:42");
        eq("Allowed Nikhil Diwakar 11:42", Prefs.lastApproval(fc), "last answer kept for the Problem report");

        System.out.println("-- 5.3 ask before showing: when the TV asks");
        long none = Long.MAX_VALUE;
        ok(!CastActivity.mustAsk(false, "browser-aaaa1", "", none), "setting off: never asked here (guests: the page asks)");
        ok(CastActivity.mustAsk(true, "browser-aaaa1", "", none), "on: a new laptop is asked");
        ok(CastActivity.mustAsk(true, "", "", none), "on: an older website (no owner) is always asked");
        ok(!CastActivity.mustAsk(true, "browser-aaaa1", "browser-aaaa1", -1), "same browser replacing its allowed share on screen: not asked");
        ok(!CastActivity.mustAsk(true, "browser-aaaa1", "browser-aaaa1", 400), "\"Share again with sound\" 400 ms later: not asked");
        ok(!CastActivity.mustAsk(true, "browser-aaaa1", "browser-aaaa1", CastActivity.RESHARE_SKIP_MS), "at the 1.5 s edge: not asked");
        ok(CastActivity.mustAsk(true, "browser-aaaa1", "browser-aaaa1", CastActivity.RESHARE_SKIP_MS + 1), "later: asked again");
        ok(CastActivity.mustAsk(true, "browser-bbbb2", "browser-aaaa1", -1), "another browser: asked");
        eq(1500L, CastActivity.RESHARE_SKIP_MS, "the 1.5 s replace window");

        CastActivity.testResetApproval();
        eq(Long.MAX_VALUE, CastActivity.allowedEndedAgo("browser-aaaa1"), "nothing allowed yet");
        CastActivity.testOnScreen("approvesess0001", "Nikhil Diwakar");
        CastActivity.approved("approvesess0001", "browser-aaaa1", true);
        eq(-1L, CastActivity.allowedEndedAgo("browser-aaaa1"), "allowed and on screen");
        eq(Long.MAX_VALUE, CastActivity.allowedEndedAgo("browser-bbbb2"), "another browser has no OK");
        CastActivity.pageState("approvesess0001", "ended"); // "Share again with sound": the page ends first
        long ago = CastActivity.allowedEndedAgo("browser-aaaa1");
        ok(ago >= 0 && ago < 500, "the re-share window starts when the allowed share ends (" + ago + " ms)");
        ok(!CastActivity.mustAsk(true, "browser-aaaa1", "browser-aaaa1", ago), "so the same browser's re-share is not asked");
        CastActivity.approved("approvesess0001", "browser-aaaa1", false);
        eq(Long.MAX_VALUE, CastActivity.allowedEndedAgo("browser-aaaa1"), "not allowed: no OK to keep");
        CastActivity.testOnScreen("", "");
        CastActivity.testResetApproval();

        System.out.println("-- 5.3 ask before showing: the receiver URL and the log lines");
        String url = CastActivity.receiverUrl("abcdefabcdef12", "4821", "https://ntfy.sh", "192.168.1.40");
        eq(url, CastActivity.approvalUrl(url, false, null, 0), "not asked: the URL is unchanged (older pages too)");
        Presenter nik = Presenter.of("Nikhil Diwakar", "Nikhil.Diwakar@FSKSurat.in", "chrome");
        eq(url + "&ask=1&pn=Nikhil%20Diwakar&pe=nikhil.diwakar%40fsksurat.in&ps=chrome",
                CastActivity.approvalUrl(url, true, nik, 0), "ask=1 with the presenter (encoded; tv/cast.js parseReceiverFragment)");
        eq(url + "&ask=1&pn=Ravi&ps=typed&aw=60", CastActivity.approvalUrl(url, true, Presenter.of("Ravi", "", "typed"), 60),
                "typed name without e-mail; line mode waits the turn window (60 s)");
        eq(url + "&ask=1", CastActivity.approvalUrl(url, true, null, 5), "an older website (no presenter); aw only 15..300");
        java.util.Calendar c = java.util.Calendar.getInstance();
        c.set(2026, 11, 12, 11, 42, 0);
        eq("Allowed Nikhil Diwakar 11:42", CastActivity.approvalLine("allowed", "Nikhil Diwakar", c.getTimeInMillis()), "allowed line");
        c.set(2026, 11, 12, 11, 50, 0);
        eq("Not allowed: laptop 11:50", CastActivity.approvalLine("denied", "", c.getTimeInMillis()), "refused, no name");
        eq("Not allowed (no answer at the TV): laptop 11:50", CastActivity.approvalLine("timeout", null, c.getTimeInMillis()), "no answer");
        eq("Pixel 8 wants to show its screen", PhoneMirrorActivity.phoneQuestion("Pixel 8"), "phone question with its name");
        eq("A phone wants to show its screen", PhoneMirrorActivity.phoneQuestion(""), "phone question without a name");
        eq("nobody at the TV allowed it at 11:50", Prefs.lastCastEndText("page-denied", c.getTimeInMillis()), "last share ended: denied");
    }

    /** Office TV 5.2: the status' castReceiver and castName (additive), and the home screen's phone card text. */
    private static void builtInCast() throws Exception {
        System.out.println("-- 5.2 built-in Cast: status fields");
        JSONObject st = new JSONObject();
        BuiltInCast.putStatus(st, true, "  Board\u202e   Room \n");
        ok(Boolean.TRUE.equals(st.get("castReceiver")), "castReceiver is a boolean true: " + st);
        eq("Board Room", st.get("castName"), "castName cleaned (no bidi, single spaces)");
        eq(2, st.length(), "only the two new fields");
        st = new JSONObject();
        BuiltInCast.putStatus(st, false, "Board Room");
        ok(Boolean.FALSE.equals(st.get("castReceiver")) && "".equals(st.get("castName")), "no receiver: false and \"\" " + st);
        // A Context without a PackageManager (this JVM): no receiver, never an exception (status() must not fail).
        st = new JSONObject();
        BuiltInCast.putStatus(st, new FakeContext(java.nio.file.Files.createTempDirectory("otv-cast").toFile()));
        ok(Boolean.FALSE.equals(st.get("castReceiver")) && "".equals(st.get("castName")), "unknown -> castReceiver false " + st);
        StringBuilder longName = new StringBuilder();
        for (int i = 0; i < 70; i++) longName.append('n');
        st = new JSONObject();
        BuiltInCast.putStatus(st, true, longName.toString());
        eq(40, st.getString("castName").length(), "castName at most 40 characters");

        System.out.println("-- 5.2 built-in Cast: receiver detection");
        final java.util.Set<String> installed = new java.util.HashSet<>();
        BuiltInCast.Packages fake = new BuiltInCast.Packages() {
            @Override
            public boolean enabled(String pkg) {
                return installed.contains(pkg);
            }
        };
        ok(!BuiltInCast.available(fake), "nothing installed -> false");
        installed.add("com.google.android.apps.mediashell");
        ok(BuiltInCast.available(fake), "Chromecast built-in (mediashell) -> true");
        ok(!BuiltInCast.available((BuiltInCast.Packages) null), "null -> false");
        ok(!BuiltInCast.available(new BuiltInCast.Packages() {
            @Override
            public boolean enabled(String pkg) {
                throw new SecurityException("blocked");
            }
        }), "a lookup that throws -> false");
        String manifest = new String(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(
                System.getProperty("otv.app", "app"), "src/main/AndroidManifest.xml")), "UTF-8");
        for (String pkg : BuiltInCast.RECEIVER_PACKAGES) {
            ok(manifest.contains("<package android:name=\"" + pkg + "\" />"), "manifest <queries> lists " + pkg + " (Android 11+ visibility)");
        }

        System.out.println("-- 5.2 built-in Cast: the TV's name in the phone's Cast list");
        eq("Board Room", BuiltInCast.pickName("Board Room", "BT name", "MODEL"), "Settings.Global device_name first");
        eq("BT name", BuiltInCast.pickName(null, "BT name", "MODEL"), "else bluetooth_name");
        eq("MODEL", BuiltInCast.pickName(" ", "", "MODEL"), "else the model");
        eq("Android TV", BuiltInCast.pickName(null, null, null), "else Android TV");
        ok(BuiltInCast.sameName("Board Room", "board  room ") && BuiltInCast.sameName("BoardRoom", "Board Room")
                && !BuiltInCast.sameName("Board Room", "BRAVIA 4K VH2"), "sameName ignores case and spaces");

        System.out.println("-- 5.2 built-in Cast: home screen phone card");
        eq("Phone, no app: open Quick Settings \u2192 Cast / Screen cast / Smart View \u2192 Board Room",
                BuiltInCast.homeLine(true, "Board Room"), "with a receiver: the steps and the Cast name");
        eq("This TV has no built-in Cast: install the Office TV app on the phone, then scan this code.",
                BuiltInCast.homeLine(false, ""), "without a receiver: the app");
        eq(null, BuiltInCast.renameHint(true, "Board Room", "board room"), "same names: no hint");
        eq("Rename TV in Office TV and in TV Settings \u2192 Device name to the same room name",
                BuiltInCast.renameHint(true, "BRAVIA 4K VH2", "Board Room"), "different names: the rename hint");
        eq(null, BuiltInCast.renameHint(false, "", "Board Room"), "no receiver: no hint");
    }

    /** Office TV 5.1: who is sharing (args.presenter of "cast start"), cleaned, passed to the cast screen, in the status. */
    private static void presenter() throws Exception {
        System.out.println("-- 5.1 presenter: cleaned");
        Presenter p = Commands.presenter(new JSONObject().put("presenter", new JSONObject()
                .put("name", "  Nikhil \u202e Diwakar\n\t").put("email", " Nikhil.Diwakar@FSKSurat.in ").put("source", "chrome")));
        ok(p != null && "Nikhil Diwakar".equals(p.name) && "nikhil.diwakar@fsksurat.in".equals(p.email) && "chrome".equals(p.source),
                "name trimmed, single spaces, no bidi override; e-mail lower case: " + (p == null ? null : p.describe()));
        eq("Nikhil Diwakar is sharing", p.title(), "banner title");
        eq("nikhil.diwakar@fsksurat.in", p.detail(), "banner second line: the e-mail");
        eq(null, Commands.presenter(new JSONObject()), "no presenter (website before 5.1) -> null");
        eq(null, Commands.presenter(new JSONObject().put("presenter", "Nikhil")), "presenter not an object -> null");
        eq(null, Commands.presenter(new JSONObject().put("presenter", new JSONObject().put("name", " \u200b ").put("source", "typed"))),
                "only invisible characters -> null");
        Presenter typed = Commands.presenter(new JSONObject().put("presenter", new JSONObject()
                .put("name", "Asha").put("email", "asha@school.in").put("source", "typed")));
        ok(typed != null && "Asha".equals(typed.name) && typed.email.isEmpty() && "typed".equals(typed.source),
                "typed: the e-mail is dropped (only Chrome's account is shown)");
        eq("name typed on the laptop", typed.detail(), "typed: second line");
        Presenter odd = Commands.presenter(new JSONObject().put("presenter", new JSONObject().put("name", "X").put("source", "evil")));
        eq("typed", odd.source, "unknown source -> typed");
        StringBuilder longName = new StringBuilder();
        for (int i = 0; i < 60; i++) longName.append('n');
        Presenter lp = Presenter.of(longName.toString(), "", "typed");
        eq(40, lp.name.length(), "name at most 40 characters");
        StringBuilder longMail = new StringBuilder();
        for (int i = 0; i < 80; i++) longMail.append('m');
        eq("", Presenter.cleanEmail(longMail + "@school.in"), "e-mail over 80 characters dropped");
        for (String bad : new String[] {"nikhil", "nikhil@", "@school.in", "a b@school.in", "nikhil@school", "x@-school.in",
            "<script>@x.in", "nikhil@sch\nool.in"}) {
            eq("", Presenter.cleanEmail(bad), "bad e-mail shape dropped: " + bad.replace("\n", "\\n"));
        }
        Presenter fromMail = Presenter.of("", "nikhil.diwakar@fsksurat.in", "chrome");
        ok(fromMail != null && "Nikhil Diwakar".equals(fromMail.name), "no name but a Chrome e-mail: name from it");
        eq("Nikhil Diwakar", Presenter.nameFromEmail("nikhil.diwakar@fsksurat.in"), "nameFromEmail");
        eq("Ravi Kumar", Presenter.nameFromEmail("ravi_kumar-2019@school.in"), "nameFromEmail: _ - and digits-only parts");
        eq("Asha", Presenter.nameFromEmail("asha+tv@school.in"), "nameFromEmail: +tag dropped");
        eq("12345", Presenter.nameFromEmail("12345@school.in"), "nameFromEmail: digits only keeps the local part");
        eq("", Presenter.nameFromEmail("not an email"), "nameFromEmail: not an e-mail");

        System.out.println("-- 5.1 presenter: passed to the cast screen");
        // Commands.open builds the intent this way (the rest of the cast start needs a real Android: Build, WebView).
        java.io.File dir = java.nio.file.Files.createTempDirectory("otv-presenter").toFile();
        FakeContext fc = new FakeContext(dir);
        Presenter sent = Commands.presenter(new JSONObject().put("presenter", new JSONObject()
                .put("name", "Nikhil\u0007 Diwakar").put("email", "NIKHIL.DIWAKAR@fsksurat.in").put("source", "chrome")));
        android.content.Intent i = CastActivity.intent(fc, CastActivity.RECEIVER_URL + "#s=presentersess001&code=4821",
                "presentersess001", "", "", sent);
        eq("Nikhil Diwakar", i.getStringExtra(CastActivity.EXTRA_PRESENTER_NAME), "intent extra: cleaned name");
        eq("nikhil.diwakar@fsksurat.in", i.getStringExtra(CastActivity.EXTRA_PRESENTER_EMAIL), "intent extra: cleaned e-mail");
        eq("chrome", i.getStringExtra(CastActivity.EXTRA_PRESENTER_SOURCE), "intent extra: source");
        Presenter again = CastActivity.presenterOf(i);
        ok(again != null && "Nikhil Diwakar".equals(again.name) && "nikhil.diwakar@fsksurat.in".equals(again.email),
                "CastActivity reads the intent's presenter and cleans it again");
        i.putExtra(CastActivity.EXTRA_PRESENTER_NAME, "Evil\u202eName").putExtra(CastActivity.EXTRA_PRESENTER_SOURCE, "typed");
        Presenter forged = CastActivity.presenterOf(i);
        ok(forged != null && "Evil Name".equals(forged.name) && forged.email.isEmpty(), "a changed intent is cleaned too (no bidi, no e-mail for typed)");
        android.content.Intent old = CastActivity.intent(fc, CastActivity.RECEIVER_URL + "#s=oldwebsitesess01&code=4821",
                "oldwebsitesess01", "", "", Commands.presenter(new JSONObject().put("action", "start")));
        ok(old.getStringExtra(CastActivity.EXTRA_PRESENTER_NAME) == null && CastActivity.presenterOf(old) == null,
                "an older website's cast start: no presenter (the TV shows \"Laptop is sharing\")");
        eq("cast_presenter_name", CastActivity.EXTRA_PRESENTER_NAME, "extra name");

        System.out.println("-- 5.1 presenter: status field");
        eq("", Commands.presenterStatus(), "nothing on screen: \"\"");
        CastActivity.testOnScreen("presentersess001", "Nikhil Diwakar");
        eq("Nikhil Diwakar", Commands.presenterStatus(), "while casting: the name (never the e-mail)");
        JSONObject st = new JSONObject();
        st.put("presenter", Commands.presenterStatus());
        ok(!st.toString().contains("@"), "no e-mail in the status");
        CastActivity.testOnScreen("", "");
        eq("", Commands.presenterStatus(), "after the meeting: \"\"");

        System.out.println("-- 5.1 presenter: the last share line");
        long when = new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm", java.util.Locale.US).parse("2026-12-11 11:47").getTime();
        eq("Last share: Nikhil Diwakar, ended 11:47 (the laptop stopped sharing)",
                Prefs.lastShareLine("page-stopped", when, "Nikhil Diwakar"), "with a name");
        eq("Last share ended: Back was pressed on the remote at 11:47", Prefs.lastShareLine("back", when, ""), "without a name (older website)");
        eq(null, Prefs.lastShareLine(null, 0, "x"), "no share yet");
        Prefs.lastCastEnd(fc, "back", when, "  Nikhil   Diwakar ");
        eq("Last share: Nikhil Diwakar, ended 11:47 (Back was pressed on the remote)", Prefs.lastShareLine(fc), "saved and read back");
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

    // ---------------------------------------------------------------- Office TV 4.9+ line mode

    /** Settings in memory (no SharedPreferences on a plain JVM). */
    static final class Mem implements QueueManager.Store {
        boolean line = true, seen;
        String code = "4821", name = "Room 5", saved = "";
        int turn = 60;

        public boolean lineMode() { return line; }
        public void setLineMode(boolean on) { line = on; }
        public String tvCode() { return code; }
        public String tvName() { return name; }
        public int turnS() { return turn; }
        public void setTurnS(int s) { turn = s; }
        public String saved() { return saved; }
        public void save(String json) { saved = json; }
        public boolean siteSeen() { return seen; }
        public void setSiteSeen() { seen = true; }
    }

    private static JSONObject queue(Commands cmd, String action, String ticket, RelayClientOrigin o) throws Exception {
        return cmd.onCommand("queue", new JSONObject().put("action", action).put("ticket", ticket).put("mqtt", true), o == null ? null : o.o);
    }

    /** A tiny wrapper so the helper reads well. */
    static final class RelayClientOrigin {
        final com.nikhil.officetv.relay.RelayClient.Origin o;

        RelayClientOrigin(int slot, String code) {
            o = new com.nikhil.officetv.relay.RelayClient.Origin(slot, code, true);
        }
    }

    private static void line(Commands cmd, Context ctx) throws Exception {
        System.out.println("-- line mode: the 'queue' command");
        Mem mem = new Mem();
        QueueManager.useStore(mem);
        String t1 = "ticketaaaaaaaaa1", t2 = "ticketbbbbbbbbb2", t3 = "ticketccccccccc3";
        JSONObject j1 = queue(cmd, "join", t1, null);
        JSONObject q1 = j1.optJSONObject("data") == null ? null : j1.getJSONObject("data").optJSONObject("queue");
        ok(j1.optBoolean("ok") && "It is your turn.".equals(j1.optString("msg")), "join while free: \"" + j1.optString("msg") + "\"");
        ok(q1 != null && q1.optInt("v") == 1 && "line".equals(q1.optString("mode")) && "called".equals(q1.optString("state"))
                && q1.optInt("pos") == 1 && q1.optInt("of") == 1 && q1.optString("code").matches("4821[0-9]{2}")
                && q1.optLong("turnMs") == 60000 && q1.optLong("beatMs") == 30000 && q1.has("left"),
                "data.queue: v, mode, state called, pos 1 of 1, a personal code, turnMs, beatMs: " + q1);
        ok(mem.seen, "a website that knows the line contacted this TV (queue_site_seen)");
        JSONObject j2 = queue(cmd, "join", t2, null);
        JSONObject q2 = j2.getJSONObject("data").getJSONObject("queue");
        ok(j2.optBoolean("ok") && "You are number 2 in line for Room 5.".equals(j2.optString("msg")), "second laptop: \"" + j2.optString("msg") + "\"");
        ok("waiting".equals(q2.optString("state")) && q2.optInt("pos") == 2 && q2.optInt("of") == 2 && !q2.optString("code").equals(q1.optString("code")),
                "waiting at 2 of 2 with its own code: " + q2);
        JSONObject taken = queue(cmd, "join", t3, new RelayClientOrigin(0, q2.optString("code")));
        ok(!taken.optBoolean("ok", true) && QueueManager.CODE_TAKEN.equals(taken.optString("msg"))
                && taken.getJSONObject("data").getJSONObject("queue").optString("state").equals("refused"),
                "another laptop on a used personal code: refused (with data.queue): \"" + taken.optString("msg") + "\"");
        JSONObject beat = queue(cmd, "beat", t2, null);
        ok(beat.optBoolean("ok") && beat.getJSONObject("data").getJSONObject("queue").optInt("pos") == 2, "beat: ok with the place");
        JSONObject gone = queue(cmd, "beat", "nobodyinline0000", null);
        ok(!gone.optBoolean("ok", true) && QueueManager.NOT_IN_LINE.equals(gone.optString("msg")), "beat of an unknown ticket: \"" + gone.optString("msg") + "\"");
        JSONObject bad = queue(cmd, "join", "BAD TICKET", null);
        ok(!bad.optBoolean("ok", true) && bad.optString("msg").startsWith("Invalid line ticket"), "invalid ticket refused");
        String status0 = new JSONObject().toString();
        JSONObject st = new JSONObject(status0);
        org.json.JSONArray feats = new org.json.JSONArray().put("cast");
        Commands.lineStatus(ctx, st, feats);
        ok(feats.toString().contains("\"queue\"") && "line".equals(st.optString("mode")) && st.optInt("line") == 2,
                "status: the 'queue' feature, mode line, line 2: " + st + " " + feats);

        System.out.println("-- line mode: cast decisions");
        JSONObject w = cmd.onCommand("cast", new JSONObject().put("action", "start").put("session", "waitingsession02").put("ticket", t2));
        ok(!w.optBoolean("ok", true) && w.optString("msg").startsWith("You are number 2 in line for Room 5.")
                && "waiting".equals(w.getJSONObject("data").getJSONObject("queue").optString("state")),
                "a waiting ticket's cast start: QUEUED, its place in data.queue: \"" + w.optString("msg") + "\"");
        eq("", CastActivity.currentSession(), "nothing opened");
        ok(!CastActivity.liveBlocking(), "nothing expected");
        JSONObject walk = cmd.onCommand("cast", new JSONObject().put("action", "start").put("session", "olderwebsite0001"));
        ok(!walk.optBoolean("ok", true) && "Someone is presenting on Room 5. Please wait until the TV is free, then share again.".equals(walk.optString("msg")),
                "no ticket (older website) while a line exists: \"" + walk.optString("msg") + "\"");
        eq(CastActivity.StartDecision.Kind.QUEUED, CastActivity.awaitStartDecision("waitingsession02", "", t2, 0).kind, "QUEUED kind");
        eq(CastActivity.StartDecision.Kind.ALLOW, QueueManager.admit("calledsession001", "", t1).kind, "the called ticket: ALLOW");
        // A live presenter is still never replaced, even for the called ticket.
        CastActivity.expect("livemeeting00001", "");
        CastActivity.StartDecision d = QueueManager.admit("calledsession001", "", t1);
        ok(d.kind == CastActivity.StartDecision.Kind.BUSY && CastActivity.BUSY_LAPTOP.equals(d.message), "called, but a meeting is live: BUSY");
        JSONObject stop = cmd.onCommand("cast", new JSONObject().put("action", "stop"));
        ok(!stop.optBoolean("ok", true) && stop.optString("msg").contains("a meeting is live"), "an empty-session stop does not end a live meeting");
        ok(CastActivity.liveBlocking(), "still live");
        JSONObject ownStop = cmd.onCommand("cast", new JSONObject().put("action", "stop").put("session", "livemeeting00001"));
        ok(ownStop.optBoolean("ok"), "its own session's stop works");
        CastActivity.cancelExpected("livemeeting00001");
        JSONObject leave = queue(cmd, "leave", t2, null);
        ok(leave.optBoolean("ok") && "You left the line.".equals(leave.optString("msg")), "leave");
        JSONObject leave2 = queue(cmd, "leave", t2, null);
        ok(leave2.optBoolean("ok") && "You were not in the line.".equals(leave2.optString("msg")), "leave again: ok");

        System.out.println("-- line mode: envelope sizes (largest join ack, pushes)");
        JSONObject big = new JSONObject();
        String forty = "Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww";
        big.put("name", forty).put("model", "Some Very Long Manufacturer Name Interactive Panel Model X-9000 Pro Max")
                .put("android", "14").put("appVersion", "4.9").put("flavor", "full")
                .put("features", new org.json.JSONArray().put("cast").put("phone").put("queue"))
                .put("phone", true).put("phonePort", 47309).put("phoneConnected", false).put("accessibility", true)
                .put("needsPermission", false).put("keepAwake", true).put("webview", "131.0.6778.135").put("webviewOk", true)
                .put("casting", true).put("busy", true).put("tvId", "abcdefghij123456").put("mode", "line").put("line", 10)
                .put("autoOpen", "blocked-setup-needed").put("homeApp", "com.google.android.apps.tv.launcherx")
                .put("lastProblem", forty + forty).put("problems7d", 99)
                .put("sos", "active").put("presenter", forty).put("castReceiver", true).put("castName", forty)
                .put("approveEvery", true);
        JSONObject queueData = q2;
        JSONObject ack = new JSONObject().put("v", 1).put("dir", "t2c").put("id", "abcdefghijkl").put("re", "abcdefghijkl")
                .put("ts", 1760000000000L).put("ok", true).put("msg", "You are number 10 in line for " + forty + ".")
                .put("data", new JSONObject().put("queue", queueData).put("status", big)).put("part", 0).put("parts", 1);
        int len = com.nikhil.officetv.relay.RelayCrypto.envelopeLength(ack.toString().getBytes("UTF-8").length);
        ok(len < 3900, "the largest join ack (full status, queue, 40-char names) is " + len + " bytes (< 3900)");
        for (String body : new String[] {
            "{\"v\":1,\"dir\":\"t2l\",\"id\":\"abcdefghijkl\",\"ts\":1760000000000,\"ticket\":\"abcdefghijklmnopqrstuvwxyz012345\",\"q\":\"pos\",\"pos\":10,\"of\":11}",
            "{\"v\":1,\"dir\":\"t2l\",\"id\":\"abcdefghijkl\",\"ts\":1760000000000,\"ticket\":\"abcdefghijklmnopqrstuvwxyz012345\",\"q\":\"turn\",\"ms\":120000}",
            "{\"v\":1,\"dir\":\"t2l\",\"id\":\"abcdefghijkl\",\"ts\":1760000000000,\"ticket\":\"abcdefghijklmnopqrstuvwxyz012345\",\"q\":\"removed\",\"why\":\"new-meeting\"}"}) {
            int n = com.nikhil.officetv.relay.RelayCrypto.envelopeLength(body.getBytes("UTF-8").length);
            ok(n < 3900 && n < 500, "push " + new JSONObject(body).optString("q") + ": " + n + " bytes");
        }

        System.out.println("-- one laptop at a time: join says whether the TV is free");
        mem.line = false;
        QueueManager.useStore(mem);
        JSONObject s1 = queue(cmd, "join", t3, null);
        ok(s1.optBoolean("ok") && "single".equals(s1.getJSONObject("data").getJSONObject("queue").optString("mode"))
                && "called".equals(s1.getJSONObject("data").getJSONObject("queue").optString("state")), "free: your turn");
        CastActivity.expect("livemeeting00002", "");
        JSONObject s2 = queue(cmd, "join", t3, null);
        ok(!s2.optBoolean("ok", true) && CastActivity.BUSY_LAPTOP.equals(s2.optString("msg"))
                && "busy".equals(s2.getJSONObject("data").getJSONObject("queue").optString("state")), "busy: the TV's busy text");
        CastActivity.cancelExpected("livemeeting00002");
        JSONObject st2 = new JSONObject();
        Commands.lineStatus(ctx, st2, new org.json.JSONArray());
        ok("single".equals(st2.optString("mode")) && st2.optInt("line") == 0, "status: mode single, line 0");
        QueueManager.useStore(null);
    }
}
