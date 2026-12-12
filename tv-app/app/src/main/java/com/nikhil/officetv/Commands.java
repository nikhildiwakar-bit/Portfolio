package com.nikhil.officetv;

import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.nikhil.officetv.relay.RelayClient;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Runs the commands that arrive through the relay (PROTOCOL.md section 5). Office TV 3.0 is screen
 * sharing only, so there are two: "ping" (status) and "cast" (open or close the receiver). Every other
 * command, including the ones older apps had, gets ok=false with {@link #NOT_AVAILABLE}. Also told by the relay
 * client when another TV answers on this code ({@link #onConflict}).
 */
final class Commands implements RelayClient.SlotHandler {
    static final String NOT_AVAILABLE = "This feature is not available on this TV app version.";
    static final String NEEDS_SETUP = "The TV needs a one-time setup before it can show your screen: on the TV, "
            + "open Office TV and follow “Allow Office TV to open automatically”.";
    /** How long "cast start" waits for the receiver screen to appear before it answers. */
    private static final long OPEN_WAIT_MS = 4000;

    private final Context ctx;
    /** The TV code of the relay connection these commands arrive on (null: the current one). */
    private final String code;

    Commands(Context ctx) {
        this(ctx, null);
    }

    /**
     * code: the code the laptop used. The receiver page gets this one even if the TV code changes while the
     * command is running, so it listens where that laptop sends its offer.
     */
    Commands(Context ctx, String code) {
        this.ctx = ctx.getApplicationContext() != null ? ctx.getApplicationContext() : ctx;
        this.code = code;
    }

    @Override
    public JSONObject onCommand(String cmd, JSONObject args) {
        return onCommand(cmd, args, null);
    }

    /**
     * from: the code whose key opened the command (Office TV 4.9+ line mode: the TV code or a personal code) and its
     * transport; null = the TV code (the debug test API).
     */
    @Override
    public JSONObject onCommand(String cmd, JSONObject args, RelayClient.Origin from) {
        if (args == null) args = new JSONObject();
        try {
            switch (cmd == null ? "" : cmd) {
                case "ping": return withData(Actions.result(true, "The TV is online."), status(ctx));
                case "cast": return cast(args, from);
                case "queue": return QueueManager.command(ctx, args, from);
                default: return Actions.result(false, NOT_AVAILABLE);
            }
        } catch (Throwable e) {
            // Never let a command take the relay client down; the laptop gets a message it can act on.
            CrashLog.note(ctx, "Relay command " + cmd + " failed: " + e);
            return Actions.result(false, "The TV could not do that right now. Please try again.");
        }
    }

    @Override
    public void onState(RelayClient.State state, String detail) {
        RelayManager.setState(state, detail);
    }

    @Override
    public void onConflict(String why) {
        // Another TV answered a command this TV ran: both have this code (Office TV 4.9+).
        CrashLog.note(ctx, "Another TV answers on this code (" + why + ").");
        RelayManager.conflict(ctx, why);
    }

    /**
     * Share my screen (PROTOCOL.md section 8): opens or closes the full-screen WebRTC receiver. Office TV 4.9+: a live
     * meeting is never replaced; CastActivity.startDecision says whether a start may open now.
     */
    private JSONObject cast(JSONObject args, RelayClient.Origin from) throws JSONException {
        String session = args.optString("session", "");
        if ("stop".equals(args.optString("action"))) {
            // 4.9+: "stop whatever is shown" (no session) does not end a live meeting; a laptop stops its own session.
            if (session.isEmpty() && CastActivity.liveBlocking()) {
                return Actions.result(false, "Screen sharing was not stopped: a meeting is live on the TV. Stop it on "
                        + "the laptop that shares, or press Back on the TV remote.");
            }
            boolean was = CastActivity.stop(session);
            return Actions.result(true, was ? "Screen sharing stopped on the TV." : "Screen sharing was not running on the TV.");
        }
        if (!CastActivity.validSession(session)) {
            return Actions.result(false, "Invalid screen sharing session. Please reload the page and try again.");
        }
        // Newer websites send a random id per browser: the same browser may replace its own share.
        String owner = CastActivity.cleanOwner(args.optString("owner", ""));
        // Line mode (4.9+): the laptop's ticket from "queue join" ("" from older websites).
        String ticket = args.optString("ticket", "");
        if (!QueueManager.validTicket(ticket)) ticket = "";
        // 5.1+ websites: who is sharing ({name, email?, source}); null from older websites (the TV then shows
        // "Laptop is sharing" for a moment).
        Presenter presenter = presenter(args);
        // The one decision (a meeting on screen that is still live, or a phone, keeps the TV; in line mode also the
        // line's order), after waiting a moment for the share on screen to end: "Share again with sound" says bye,
        // then starts again ~300 ms later.
        CastActivity.StartDecision d = CastActivity.awaitStartDecision(session, owner, ticket, CastActivity.END_WAIT_MS);
        switch (d.kind) {
            case QUEUED:
                return queued(d);
            case BUSY:
                return refused(session, d);
            case ALLOW:
            default:
                break;
        }
        JSONObject r = open(session, owner, ticket, presenter, from);
        if (!r.optBoolean("ok", false)) {
            QueueManager.startFailed(session);
            // A planned after-meeting code renewal waited for this start; it did not happen, so it may go ahead.
            try {
                RelayManager.meetingEnded(ctx);
            } catch (RuntimeException e) {
                CrashLog.note(ctx, "Code renewal after a failed start: " + e);
            }
        }
        return r;
    }

    /** Opens the receiver for an admitted "cast start" (the line knows this person presents now). */
    private JSONObject open(String session, String owner, String ticket, Presenter presenter, RelayClient.Origin from)
            throws JSONException {
        QueueManager.started(session, ticket, presenter == null ? "" : presenter.name);
        // An engine that is known to be too old still gets the cast screen, which explains it on the TV too.
        String engine = WebViewInfo.problem(ctx);
        // A personal code (line mode): the receiver listens with that laptop's key, so only that laptop can signal it.
        String receiverCode = from != null && from.personal() ? from.code : code != null ? code : Prefs.pairCode(ctx);
        String url = CastActivity.receiverUrl(session, receiverCode, Prefs.relayUrl(ctx), Qr.lanAddress());
        Intent i = CastActivity.intent(ctx, url, session, owner, ticket, presenter);
        CastActivity.expect(session, owner);
        Actions.wake(ctx);
        try {
            ctx.startActivity(i);
        } catch (RuntimeException e) {
            CastActivity.cancelExpected(session);
            CrashLog.note(ctx, "Cast screen did not start: " + e);
            return Actions.result(false, "The TV could not open the screen sharing view. Please restart Office TV on the TV.");
        }
        if (engine != null) return Actions.result(false, engine);
        boolean opened = CastActivity.awaitOpened(session, OPEN_WAIT_MS);
        if (!opened && CastActivity.wasRefused(session)) {
            // A meeting became live while this screen was opening: the screen kept it (CastActivity.load).
            return refused(session, CastActivity.StartDecision.busy("live while opening", CastActivity.BUSY_LAPTOP));
        }
        if (!opened && !Actions.canOpenFromBackground(ctx) && !OfficeTvApp.inForeground()) {
            // Android 10+ silently refuses screens from background apps without the one-time setup.
            CastActivity.cancelExpected(session);
            return Actions.result(false, NEEDS_SETUP);
        }
        if (!opened && !CastActivity.awaitOpened(session, OPEN_WAIT_MS)) {
            CastActivity.cancelExpected(session);
            if (CastActivity.wasRefused(session)) {
                return refused(session, CastActivity.StartDecision.busy("live while opening", CastActivity.BUSY_LAPTOP));
            }
            return Actions.result(false, "The TV did not open the screen sharing view. Open Office TV on the TV once, "
                    + "then share again.");
        }
        return withData(Actions.result(true, "The TV is ready to show your screen."), status(ctx));
    }

    /** args.presenter of "cast start" (Office TV 5.1), cleaned; null if absent or without a usable name. */
    static Presenter presenter(JSONObject args) {
        return args == null ? null : Presenter.from(args.optJSONObject("presenter"));
    }

    /** "cast start" refused because the TV is busy: nothing was opened; logged for the next field report. */
    private JSONObject refused(String session, CastActivity.StartDecision d) throws JSONException {
        CrashLog.note(ctx, "Cast refused: TV busy (" + d.detail + "); new session " + CastActivity.shortId(session) + ".");
        try {
            Prefs.castRefused(ctx, CastActivity.BUSY_PHONE.equals(d.message) ? "a laptop while a phone was mirroring"
                    : "another laptop while this TV was showing one");
        } catch (RuntimeException e) {
            // No settings store (JVM tests): the log line above is enough.
        }
        JSONObject r = Actions.result(false, d.message);
        JSONObject st = statusOrNull(ctx);
        return st == null ? r : withData(r, st);
    }

    /** Line mode: this laptop waits in the line (ok:false with its place in data.queue); nothing is opened. */
    private JSONObject queued(CastActivity.StartDecision d) throws JSONException {
        JSONObject r = Actions.result(false, d.message);
        JSONObject data = new JSONObject();
        if (d.queue != null) data.put("queue", d.queue);
        JSONObject st = statusOrNull(ctx);
        if (st != null) data.put("status", st);
        r.put("data", data);
        return r;
    }

    /** The status object, or null if it cannot be built (it only adds detail to a refusal). */
    static JSONObject statusOrNull(Context c) {
        try {
            return status(c);
        } catch (Throwable t) {
            return null;
        }
    }

    /** Status object (PROTOCOL.md section 5). */
    static JSONObject status(Context c) throws JSONException {
        JSONObject o = new JSONObject();
        String engine = WebViewInfo.version(c);
        o.put("name", Prefs.tvName(c));
        o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
        o.put("android", Build.VERSION.RELEASE);
        o.put("appVersion", BuildConfig.VERSION_NAME);
        // Office TV 5.0 has one APK (the "lite" flavor is gone); "full" stays for websites that read it.
        o.put("flavor", "full");
        org.json.JSONArray features = new org.json.JSONArray().put("cast");
        if (PhoneServer.ENABLED) features.put("phone");
        features.put("sos");
        o.put("features", features);
        o.put("phone", PhoneServer.ENABLED);
        o.put("phonePort", PhoneServer.port());
        o.put("phoneConnected", PhoneServer.current() != null);
        o.put("accessibility", Actions.accessibilityOn());
        o.put("needsPermission", !Actions.canOpenFromBackground(c));
        o.put("keepAwake", Prefs.keepAwake(c));
        // Office TV 4.9 (additive): the last automatic opening at power-on ("ok", "blocked-setup", "lost-race",
        // "" before the first; "off" when "When the TV turns on" is set to the TV's home) and whether Office TV is
        // the TV's home app.
        o.put("autoOpen", Prefs.autoOpen(c) ? Prefs.lastAutoOpenResult(c) : "off");
        o.put("homeApp", HomeScreen.isDefault(c));
        o.put("webview", engine == null ? "" : engine);
        o.put("webviewOk", WebViewInfo.problem(c) == null);
        o.put("casting", !CastActivity.currentSession().isEmpty());
        // 4.9+: true while a laptop meeting is live (another laptop's "cast start" is refused), and this TV's
        // permanent id (never renewed): two TVs answering one code differ in it. Older websites ignore both.
        o.put("busy", CastActivity.liveBlocking() || PhoneServer.current() != null);
        o.put("tvId", Prefs.tvId(c));
        // 5.0+ (additive): "active" while an earthquake SOS or drill is on this TV, else "".
        o.put("sos", SosManager.status());
        // 5.1+ (additive): who shares on this TV right now (the name only, never the e-mail), "" if nobody or unknown.
        o.put("presenter", presenterStatus());
        // 5.2+ (additive): the TV has a built-in Google Cast receiver, and its name in the phone's Cast list.
        BuiltInCast.putStatus(o, c);
        // 5.3+ (additive): the TV asks before it shows any laptop or phone ("Ask before showing a laptop").
        putApproval(o, c);
        putProblems(o, c);
        lineStatus(c, o, features);
        return o;
    }

    /** 5.3 status "approveEvery": true while someone at the TV must allow every share first (the default). */
    static void putApproval(JSONObject o, Context c) throws JSONException {
        o.put("approveEvery", Prefs.approveEvery(c));
    }

    /** The status "presenter": the laptop's presenter while casting, else the mirroring phone's name, else "". */
    static String presenterStatus() {
        String p = CastActivity.presenterName();
        if (p.isEmpty()) {
            PhoneServer.Session s = PhoneServer.current();
            if (s != null) p = s.deviceName();
        }
        return p;
    }

    /** 4.9+ line mode: "queue" (the TV knows the "queue" command), the mode and how many laptops are in the line. */
    static void lineStatus(Context c, JSONObject o, org.json.JSONArray features) throws JSONException {
        features.put("queue");
        boolean line = QueueManager.lineMode(c);
        o.put("mode", line ? "line" : "single");
        o.put("line", line ? QueueManager.lineCount() : 0);
    }

    /**
     * Office TV 4.9 (additive): "lastProblem" = "2026-12-11 11:47 renderer-killed" ("" if none, at most 160 chars) and
     * "problems7d" = problems in the last 7 days (the TV's Problem report has the details).
     */
    static void putProblems(JSONObject o, Context c) throws JSONException {
        o.put("lastProblem", CrashLog.lastProblemStatus(c));
        o.put("problems7d", CrashLog.problems7d(c));
    }

    private static JSONObject withData(JSONObject result, JSONObject data) throws JSONException {
        result.put("data", data);
        return result;
    }
}
