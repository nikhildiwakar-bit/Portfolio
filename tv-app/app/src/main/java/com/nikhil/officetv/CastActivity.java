package com.nikhil.officetv;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.nikhil.officetv.relay.Pairing;

import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Full-screen receiver for "Share my screen" (PROTOCOL.md section 8). A WebView loads the receiver page
 * at the website's https address (so WebRTC has a secure context), but the page and its scripts come from the
 * app's own copy of the website files (assets/receiver), so it opens at once and without the internet; files
 * the app does not have load from the network as usual. The pairing code and session
 * travel in the URL fragment, which the WebView never sends to any server; the page cannot navigate
 * anywhere else, so the code never reaches another site. The page does the WebRTC signaling itself over
 * the encrypted relay and calls OfficeTvCast.close() when sharing ends.
 *
 * <p>One receiver at a time (singleTask). Office TV 4.9+: a live meeting is never replaced by another laptop
 * ({@link #startDecision}); a new session replaces the old one in place only when that one is not live any more, or
 * when it comes from the same browser (args.owner). Back on the remote, the laptop's "Stop sharing", or the end of the
 * stream closes it and returns to Office TV's home screen.
 */
public class CastActivity extends Activity {
    static final String RECEIVER_URL = "https://fs-office-tv.up.railway.app/receive.html";
    static final String EXTRA_URL = "cast_url";
    static final String EXTRA_SESSION = "cast_session";
    static final String EXTRA_OWNER = "cast_owner";
    /** Line mode (4.9+): the ticket of the laptop whose turn it is ("" for older websites). */
    static final String EXTRA_TICKET = "cast_ticket";
    /** Office TV 5.1: who is sharing (args.presenter of "cast start", cleaned by Commands and again here). */
    static final String EXTRA_PRESENTER_NAME = "cast_presenter_name";
    static final String EXTRA_PRESENTER_EMAIL = "cast_presenter_email";
    static final String EXTRA_PRESENTER_SOURCE = "cast_presenter_source";
    /** The big "<Name> is sharing" banner stays this long after the picture appears, then a small corner label. */
    static final long PRESENTER_BIG_MS = 10000;
    /** Websites before 5.1 send no name: "Laptop is sharing" for this long, then nothing. */
    static final long PRESENTER_ANON_MS = 5000;

    private static final String TAG = "OfficeTV";
    /** The receiver page must finish loading within this time. */
    private static final long LOAD_TIMEOUT_MS = 45000;
    /** How long a problem message stays up before the TV goes back to the home screen. */
    private static final long MESSAGE_MS = 9000;
    /** The web engine stopped (Office TV 4.9): longer, so people at the TV can read what to do. */
    private static final long RENDERER_MESSAGE_MS = 20000;
    /**
     * Cast screen hidden this long: end the cast, free the resources. Another app on top (Home pressed): 2 min
     * (Office TV 4.9; was 30 s), so a panel's side menu or input overlay does not end a meeting.
     * The panel's screen off (a power or eco timer): 10 min, so the meeting carries on when it is woken up.
     */
    private static final long HIDDEN_END_MS = 120000;
    private static final long SCREEN_OFF_END_MS = 600000;

    // ---------- one receiver at a time: state shared with the relay command thread ----------

    private static final Object LOCK = new Object();
    private static WeakReference<CastActivity> current = new WeakReference<>(null);
    /** Session on screen, "" if none. */
    private static String currentSession = "";
    /** Session a "cast start" asked for whose screen has not opened yet. */
    private static String expected = "";

    /** Owner (args.owner of "cast start", see {@link #cleanOwner}) of the expected session, "" if none was given. */
    private static String expectedOwner = "";
    private static long expectedSince;

    /** True while a share is on screen or about to open (the TV waking for it must not bring up the home screen). */
    static boolean busy() {
        synchronized (LOCK) {
            return !currentSession.isEmpty() || !expected.isEmpty();
        }
    }
    /** A "cast stop" arrived before that screen opened: close it as soon as it does. */
    private static String cancelled = "";
    /** load() refused this session (a meeting became live meanwhile): "cast start" says the TV is busy. */
    private static String refused = "";
    private static Bitmap poster;

    // ---------- a live meeting is never replaced (Office TV 4.9+) ----------

    /** What a laptop is told when this TV is showing another laptop (PROTOCOL.md section 8). */
    static final String BUSY_LAPTOP = "This TV is already showing another laptop. Ask that person to click Stop "
            + "sharing (or press Back on the TV remote), then share again.";
    /** What a laptop is told while a phone mirrors to this TV. */
    static final String BUSY_PHONE = "A phone is showing its screen on this TV. Stop it on the phone (or press Back "
            + "on the TV remote), then share again.";
    /**
     * A session that has no laptop yet ("" = the page has not said anything yet, or "waiting") is live this long after
     * it opened; after that another laptop may take the TV (the first one evidently did not come).
     */
    static final long WAITING_LIVE_MS = 20000;
    /** "connecting" (the laptop's offer answered, the connection not up yet) is live this long. */
    static final long CONNECTING_LIVE_MS = 60000;
    /** "reconnecting" (the meeting's connection dropped) is live this long; the page itself waits 2 minutes. */
    static final long RECONNECTING_LIVE_MS = 45000;
    /**
     * "cast start" for another session waits this long for the session on screen to end before it is refused: the
     * website's "Share again with sound" ends its share (bye on the data channel), then starts a new one about
     * 300 ms later.
     */
    static final long END_WAIT_MS = 1500;
    /** The receiver page's states (tv/receive.js reports them through OfficeTvCast.state). */
    private static final String[] PAGE_STATES = {"waiting", "connecting", "playing", "approval", "reconnecting", "ended"};

    /** Owner of the session on screen ("" if unknown). Guarded by LOCK, like the fields below. */
    private static String liveOwner = "";
    /** The receiver page's last state for the session on screen; "" until the page says one. */
    private static String liveState = "";
    /** 5.1: the presenter's name of the session on screen ("" if the website sent none). */
    private static String livePresenter = "";
    /** {@link #now} when the session on screen opened or its page state last changed. */
    private static long liveSince;

    // ---------- Office TV 5.3: the TV asks before it shows any laptop ("Ask before showing a laptop") ----------

    /**
     * A new share by the same browser (args.owner) this soon after its allowed share ended is not asked again: the
     * website's "Share again with sound" ends its share, then starts a new one about 300 ms later.
     */
    static final long RESHARE_SKIP_MS = END_WAIT_MS;
    /** The last session someone at the TV allowed (or that inherited that OK), its owner, and when it ended. */
    private static String allowedSession = "";
    private static String allowedOwner = "";
    /** {@link #now} when allowedSession ended; 0 while it is still on screen (or none). */
    private static long allowedEndedAt;

    /**
     * Must this new share be allowed at the TV before anything of it is shown? every: the TV setting (Prefs.approveEvery);
     * owner: args.owner of the new share ("" from older websites: always asked); allowedOwner: the owner of the last
     * allowed share; allowedEndedAgoMs: how long ago that share ended (&lt; 0: it is still on screen; Long.MAX_VALUE:
     * none). Only the same browser's quick re-share (within {@link #RESHARE_SKIP_MS}) keeps the earlier OK.
     */
    static boolean mustAsk(boolean every, String owner, String allowedOwner, long allowedEndedAgoMs) {
        if (!every) return false;
        if (owner == null || owner.isEmpty() || !owner.equals(allowedOwner)) return true;
        return allowedEndedAgoMs > RESHARE_SKIP_MS;
    }

    /**
     * The receiver URL with the question turned on (5.3): &amp;ask=1, the presenter (pn, pe, ps) for its text and, in line
     * mode, aw = how long it waits (the turn window, seconds). Unchanged when ask is false. The fragment never leaves
     * the TV.
     */
    static String approvalUrl(String url, boolean ask, Presenter who, int waitS) {
        if (!ask || url == null) return url;
        StringBuilder b = new StringBuilder(url).append("&ask=1");
        if (who != null) {
            b.append("&pn=").append(Uri.encode(who.name));
            if (!who.email.isEmpty()) b.append("&pe=").append(Uri.encode(who.email));
            b.append("&ps=").append(Uri.encode(who.source));
        }
        if (waitS >= 15 && waitS <= 300) b.append("&aw=").append(waitS);
        return b.toString();
    }

    /** For the log and the Problem report: "Allowed Nikhil Diwakar 11:42", "Not allowed: laptop 11:50". */
    static String approvalLine(String answer, String who, long wallMs) {
        String w = who == null || who.trim().isEmpty() ? "laptop" : who.trim();
        String time = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(wallMs));
        if ("allowed".equals(answer)) return "Allowed " + w + " " + time;
        if ("timeout".equals(answer)) return "Not allowed (no answer at the TV): " + w + " " + time;
        return "Not allowed: " + w + " " + time;
    }

    /** JVM tests: how mustAsk sees the TV right now (owner of the last allowed share, ms since it ended or -1/MAX). */
    static long allowedEndedAgo(String owner) {
        synchronized (LOCK) {
            return allowedAgoLocked(owner);
        }
    }

    private static long allowedAgoLocked(String owner) {
        if (allowedSession.isEmpty() || owner == null || !owner.equals(allowedOwner)) return Long.MAX_VALUE;
        return allowedEndedAt == 0 ? -1 : now() - allowedEndedAt;
    }

    /** The page's answer for its session (OfficeTvCast.approval): an allowed share may be re-shared without asking. */
    static void approved(String session, String owner, boolean yes) {
        synchronized (LOCK) {
            if (yes) {
                allowedSession = session == null ? "" : session;
                allowedOwner = owner == null ? "" : owner;
                allowedEndedAt = 0;
            } else if (session != null && session.equals(allowedSession)) {
                allowedSession = "";
                allowedOwner = "";
            }
        }
    }

    /**
     * Debug builds (test API): answers the question on the receiver page, like its buttons (window.__otvAnswer).
     * False if no cast screen is open.
     */
    static boolean testAnswer(final boolean allow) {
        final CastActivity a;
        synchronized (LOCK) {
            a = current.get();
        }
        if (a == null) return false;
        a.ui.post(() -> {
            WebView v = a.web;
            if (v == null) return;
            try {
                v.evaluateJavascript("window.__otvAnswer && window.__otvAnswer(" + allow + ")", null);
            } catch (RuntimeException ignored) {
            }
        });
        return true;
    }

    /** JVM tests: forgets the last allowed share. */
    static void testResetApproval() {
        synchronized (LOCK) {
            allowedSession = "";
            allowedOwner = "";
            allowedEndedAt = 0;
        }
    }

    /** The allowed share ended (page state "ended", or its screen closed): the re-share window starts. Under LOCK. */
    private static void allowedEndedLocked(String session) {
        if (session != null && session.equals(allowedSession) && allowedEndedAt == 0) allowedEndedAt = Math.max(1, now());
    }

    /**
     * The answer to "may this new cast start now?" ({@link #startDecision}): ALLOW or BUSY, and in line mode (4.9+,
     * {@link QueueManager#admit}) QUEUED: the laptop is in the line and waits for its turn (queue = its place).
     */
    static final class StartDecision {
        enum Kind { ALLOW, BUSY, QUEUED }

        final Kind kind;
        /** For the log: what is live (BUSY), or what the new session replaces (ALLOW; "" = nothing on screen). */
        final String detail;
        /** BUSY: the text the laptop shows (ok:false); "" for ALLOW. */
        final String message;
        /** QUEUED: data.queue for the laptop (its place in the line), or null. */
        final org.json.JSONObject queue;

        private StartDecision(Kind kind, String detail, String message) {
            this(kind, detail, message, null);
        }

        private StartDecision(Kind kind, String detail, String message, org.json.JSONObject queue) {
            this.kind = kind;
            this.detail = detail;
            this.message = message;
            this.queue = queue;
        }

        static StartDecision queued(String detail, String message, org.json.JSONObject queue) {
            return new StartDecision(Kind.QUEUED, detail, message, queue);
        }

        static StartDecision allow(String replaces) {
            return new StartDecision(Kind.ALLOW, replaces, "");
        }

        static StartDecision busy(String detail, String message) {
            return new StartDecision(Kind.BUSY, detail, message);
        }

        boolean allowed() {
            return kind == Kind.ALLOW;
        }

        @Override
        public String toString() {
            return kind + (detail.isEmpty() ? "" : " (" + detail + ")");
        }
    }

    /**
     * THE decision whether a "cast start" for this session may open now; Commands.cast asks before it opens anything
     * and load() asks again as a safety net. owner: args.owner of the command ("" if none; older websites send none).
     */
    static StartDecision startDecision(String session, String owner) {
        boolean phone = PhoneServer.current() != null; // outside LOCK: PhoneServer has its own lock
        synchronized (LOCK) {
            long t = now();
            if (!currentSession.isEmpty()) {
                return startDecision(session, owner, currentSession, liveOwner, liveState, t - liveSince, phone);
            }
            return startDecision(session, owner, expected, expectedOwner, "", t - expectedSince, phone);
        }
    }

    /**
     * The rules of {@link #startDecision(String, String)}, without any state (for tests). live*: the session on screen
     * or opening ("" = none), its owner, its page state ("" = not reported yet) and for how long it has been in that
     * state; phone: a phone is mirroring to this TV.
     */
    static StartDecision startDecision(String session, String owner, String liveSession, String liveOwner,
            String state, long stateMs, boolean phone) {
        String s = session == null ? "" : session;
        String o = owner == null ? "" : owner;
        String live = liveSession == null ? "" : liveSession;
        if (!live.isEmpty() && live.equals(s)) return StartDecision.allow(""); // the same session again: kept
        if (phone) return StartDecision.busy("a phone is mirroring", BUSY_PHONE);
        if (live.isEmpty()) return StartDecision.allow("");
        String what = "session " + shortId(live) + " " + (state == null || state.isEmpty() ? "opening" : state);
        if (!o.isEmpty() && o.equals(liveOwner)) return StartDecision.allow(what + ", same browser");
        if (liveFor(state, stateMs)) return StartDecision.busy(what + " for " + (stateMs / 1000) + " s", BUSY_LAPTOP);
        return StartDecision.allow(what + " for " + (stateMs / 1000) + " s, not live");
    }

    /** True while a page in this state for this long counts as a live meeting (see the *_LIVE_MS times). */
    static boolean liveFor(String state, long ms) {
        String st = state == null ? "" : state;
        switch (st) {
            case "ended": return false;
            case "playing":
            case "approval": return true;
            case "connecting": return ms < CONNECTING_LIVE_MS;
            case "reconnecting": return ms < RECONNECTING_LIVE_MS;
            default: return ms < WAITING_LIVE_MS; // opening, waiting
        }
    }

    /** True while a laptop meeting is live on this TV (another laptop or a phone is refused). */
    static boolean liveBlocking() {
        synchronized (LOCK) {
            long t = now();
            if (!currentSession.isEmpty()) return liveFor(liveState, t - liveSince);
            return !expected.isEmpty() && liveFor("", t - expectedSince);
        }
    }

    /**
     * {@link #startDecision(String, String)}, waiting up to ms for a refusal to turn into ALLOW (the session on screen
     * ending: "Share again with sound", or a stop that is on its way).
     */
    static StartDecision awaitStartDecision(String session, String owner, long ms) {
        return awaitStartDecision(session, owner, "", ms);
    }

    /** The same with the line (4.9+): QueueManager.admit decides; a QUEUED answer is final (no waiting). */
    static StartDecision awaitStartDecision(String session, String owner, String ticket, long ms) {
        long end = now() + ms;
        StartDecision d = QueueManager.admit(session, owner, ticket);
        while (!d.allowed()) {
            long left = end - now();
            if (left <= 0) break;
            synchronized (LOCK) {
                try {
                    LOCK.wait(Math.min(left, 100)); // also wakes up for page states and ends (notifyAll)
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    return d;
                }
            }
            if (d.kind == StartDecision.Kind.QUEUED) break;
            d = QueueManager.admit(session, owner, ticket);
        }
        return d;
    }

    /** The receiver page's state for its session (OfficeTvCast.state). Unknown states and other sessions are ignored. */
    static void pageState(String session, String state) {
        String st = state == null ? "" : state;
        boolean known = false;
        for (String k : PAGE_STATES) known |= k.equals(st);
        if (!known) return;
        synchronized (LOCK) {
            if (session == null || !session.equals(currentSession) || st.equals(liveState) || "ended".equals(liveState)) return;
            if ("ended".equals(st)) allowedEndedLocked(session);
            liveState = st;
            liveSince = now();
            LOCK.notifyAll();
        }
    }

    /** The session on screen is over (a message is shown instead, or it is closing): not a live meeting any more. */
    private static void sessionEnded(String session) {
        synchronized (LOCK) {
            if (session == null || !session.equals(currentSession)) return;
            allowedEndedLocked(session);
            liveState = "ended";
            liveSince = now();
            LOCK.notifyAll();
        }
    }

    /** The page state of the session on screen ("" if none or not reported yet). */
    static String liveState() {
        synchronized (LOCK) {
            return currentSession.isEmpty() ? "" : liveState;
        }
    }

    /** args.owner of "cast start": a per-browser id from newer websites (8-64 of [A-Za-z0-9_-]), else "". */
    static String cleanOwner(String owner) {
        return owner != null && owner.matches("[A-Za-z0-9_-]{8,64}") ? owner : "";
    }

    /** The first characters of a session id, for logs ("k3j9x0…"). */
    static String shortId(String session) {
        if (session == null || session.isEmpty()) return "-";
        return session.length() <= 6 ? session : session.substring(0, 6) + "\u2026";
    }

    /** Monotonic milliseconds (System.nanoTime: also on a plain JVM, for the tests). */
    static long now() {
        return System.nanoTime() / 1000000L;
    }

    static boolean validSession(String s) {
        return s != null && s.matches("[a-z0-9]{12,32}");
    }

    static String receiverUrl(String session, String code, String relay) {
        return receiverUrl(session, code, relay, null);
    }

    /**
     * RECEIVER_URL#s=SESSION&code=CODE[&ip=TV_LAN_IPV4][&relay=URL] (same order as tv/cast.js receiverUrl). ip lets
     * the laptop reach the TV's real address at once and, for 4-digit codes, limits sharing to its network.
     */
    static String receiverUrl(String session, String code, String relay, String ip) {
        StringBuilder b = new StringBuilder(RECEIVER_URL).append("#s=").append(session).append("&code=").append(code);
        if (ip != null && IPV4.matcher(ip).matches()) b.append("&ip=").append(ip);
        if (relay != null && !Pairing.isDefaultRelay(relay)) b.append("&relay=").append(Uri.encode(relay));
        return b.toString();
    }

    // ---------- the receiver page from the app itself (no internet needed to open it) ----------

    /** Website files the app bundles (build.gradle copies ../tv/*.js and receive.html to assets/receiver/). */
    static final String SITE_BASE = "https://fs-office-tv.up.railway.app/";
    private static final String ASSET_DIR = "receiver";
    private static final Pattern IPV4 = Pattern.compile("(\\d{1,3}\\.){3}\\d{1,3}");
    private static final Pattern FILE_NAME = Pattern.compile("[A-Za-z0-9_-][A-Za-z0-9._-]*");
    private static volatile Set<String> bundled;

    /** The bundled file for a website URL (query and fragment ignored), or null if the app has none. */
    static String bundledFile(String url, Set<String> files) {
        if (url == null || !url.startsWith(SITE_BASE)) return null;
        String name = url.substring(SITE_BASE.length());
        int cut = name.length();
        int q = name.indexOf('?'), h = name.indexOf('#');
        if (q >= 0) cut = q;
        if (h >= 0 && h < cut) cut = h;
        name = name.substring(0, cut);
        if (!FILE_NAME.matcher(name).matches() || mimeType(name) == null) return null;
        return files != null && files.contains(name) ? name : null;
    }

    /** MIME type of a bundled file, or null for types the app does not serve. */
    static String mimeType(String name) {
        String n = name.toLowerCase(Locale.US);
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".js") || n.endsWith(".mjs")) return "text/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".svg")) return "image/svg+xml";
        return null;
    }

    private static Set<String> bundledFiles(Context c) {
        Set<String> s = bundled;
        if (s != null) return s;
        s = new HashSet<>();
        try {
            String[] names = c.getAssets().list(ASSET_DIR);
            if (names != null) Collections.addAll(s, names);
        } catch (IOException | RuntimeException e) {
            CrashLog.note(c, "Bundled receiver files: " + e);
        }
        bundled = s;
        return s;
    }

    /** The response for a GET of a bundled website file, or null to load it from the network as usual. */
    private WebResourceResponse bundledResponse(String url) {
        String name = bundledFile(url, bundledFiles(this));
        if (name == null) return null;
        try {
            InputStream in = getAssets().open(ASSET_DIR + "/" + name);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("Access-Control-Allow-Origin", "*");
            return new WebResourceResponse(mimeType(name), "UTF-8", 200, "OK", headers, in);
        } catch (IOException | RuntimeException e) {
            CrashLog.note(this, "Bundled receiver file " + name + ": " + e);
            return null;
        }
    }

    static Intent intent(Context c, String url, String session) {
        return intent(c, url, session, "");
    }

    static Intent intent(Context c, String url, String session, String owner) {
        return intent(c, url, session, owner, "");
    }

    static Intent intent(Context c, String url, String session, String owner, String ticket) {
        return intent(c, url, session, owner, ticket, null);
    }

    static Intent intent(Context c, String url, String session, String owner, String ticket, Presenter presenter) {
        Intent i = new Intent(c, CastActivity.class)
                .putExtra(EXTRA_URL, url)
                .putExtra(EXTRA_SESSION, session)
                .putExtra(EXTRA_OWNER, owner == null ? "" : owner)
                .putExtra(EXTRA_TICKET, ticket == null ? "" : ticket)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (presenter != null) {
            i.putExtra(EXTRA_PRESENTER_NAME, presenter.name)
                    .putExtra(EXTRA_PRESENTER_EMAIL, presenter.email)
                    .putExtra(EXTRA_PRESENTER_SOURCE, presenter.source);
        }
        return i;
    }

    /** The presenter in a cast intent, cleaned again (null if none: a website before 5.1). */
    static Presenter presenterOf(Intent intent) {
        if (intent == null) return null;
        return Presenter.of(intent.getStringExtra(EXTRA_PRESENTER_NAME), intent.getStringExtra(EXTRA_PRESENTER_EMAIL),
                intent.getStringExtra(EXTRA_PRESENTER_SOURCE));
    }

    /** JVM tests only (no Activity there): a session on screen with this presenter; "" ends it. */
    static void testOnScreen(String session, String presenter) {
        synchronized (LOCK) {
            currentSession = session == null ? "" : session;
            livePresenter = presenter == null ? "" : presenter;
            liveState = "";
            LOCK.notifyAll();
        }
    }

    /** 5.1 status "presenter": the name of whoever shares on this TV right now ("" if none or not known). */
    static String presenterName() {
        synchronized (LOCK) {
            return currentSession.isEmpty() ? "" : livePresenter;
        }
    }

    /** The session on screen, or "". */
    static String currentSession() {
        synchronized (LOCK) {
            return currentSession;
        }
    }

    /** Called right before the screen is started for a session. */
    static void expect(String session) {
        expect(session, "");
    }

    static void expect(String session, String owner) {
        synchronized (LOCK) {
            expected = session;
            expectedOwner = owner == null ? "" : owner;
            expectedSince = now();
            if (session.equals(cancelled)) cancelled = "";
            if (session.equals(refused)) refused = "";
        }
    }

    /** True if load() refused this session because a meeting became live meanwhile (checked after awaitOpened). */
    static boolean wasRefused(String session) {
        synchronized (LOCK) {
            return session != null && session.equals(refused);
        }
    }

    static void cancelExpected(String session) {
        synchronized (LOCK) {
            if (expected.equals(session)) expected = "";
        }
    }

    /** Waits until the screen for this session is open. False after ms (Android may have refused to open it). */
    static boolean awaitOpened(String session, long ms) {
        long end = System.currentTimeMillis() + ms;
        synchronized (LOCK) {
            while (!session.equals(currentSession)) {
                long left = end - System.currentTimeMillis();
                if (left <= 0 || session.equals(refused)) return false;
                try {
                    LOCK.wait(left);
                } catch (InterruptedException e) {
                    return session.equals(currentSession);
                }
            }
            return true;
        }
    }

    /** Closes the receiver if it shows this session (any session when empty). True if one was open or opening. */
    static boolean stop(String session) {
        final CastActivity a;
        synchronized (LOCK) {
            boolean any = session == null || session.isEmpty();
            if (!any && session.equals(expected) && !session.equals(currentSession)) {
                cancelled = session;
                expected = "";
                return true;
            }
            a = current.get();
            if (a == null || currentSession.isEmpty() || (!any && !session.equals(currentSession))) return false;
        }
        a.ui.post(() -> a.end("stopped", true));
        return true;
    }

    /** Line mode: the person at the TV ended the current turn (Call now): the share closes, the next is called. */
    static void endTurn() {
        final CastActivity a;
        synchronized (LOCK) {
            a = current.get();
            if (a == null || currentSession.isEmpty()) return;
        }
        a.ui.post(() -> a.end("turn", true));
    }

    // ---------- the screen ----------

    private final Handler ui = new Handler(Looper.getMainLooper());
    private UiKit kit;
    private FrameLayout root;
    private View overlay;
    private TextView overlayTitle, overlayText, overlayHint;
    private WebView web;
    /** The laptop's own H.264 stream decoded natively (low latency), when both sides support it. */
    private NativeVideo nativeVideo;
    private android.net.wifi.WifiManager.WifiLock lowLatencyWifi;
    private String session = "";
    private boolean pageLoaded, pageFailed, visible, ending;
    private String failTitle;
    /** The cast screen was hidden because the TV's screen went off (standby), not because of another app. */
    private boolean hiddenScreenOff, hiddenSince;
    /** The meeting breadcrumb (CrashLog) of this screen. */
    private long meetingId;
    /** Why the share of failEndSession ended, when the message alone does not say it ("renderer-killed"). */
    private String failEnd, failEndSession;
    /** Line mode (4.9+): the chip, hints and line panel over the picture; the double Back and the long OK. */
    private LinePanel linePanel;
    /** 5.1: who shares this session (null: the website sent no name), and the banner that says so. */
    private Presenter presenter;
    private PresenterBanner banner;
    /** The picture of this session has appeared (the banner's timer started). */
    private boolean bannerTimed;
    private long lastBackAt, okDownAt;
    private boolean okLong;

    private final Runnable loadTimeout = () -> {
        if (!pageLoaded) {
            fail("Can’t load screen sharing", "The TV could not load the screen sharing page. Check the TV's internet "
                    + "connection, then share again from your laptop.");
        }
    };
    private final Runnable endHidden = () -> end("hidden", false);
    private final Runnable endAfterMessage = () -> end("message", true);

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_FULLSCREEN
                | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        showOverLockScreen(w);
        kit = new UiKit(this);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        overlay = buildOverlay();
        root.addView(overlay, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        nativeVideo = new NativeVideo(this, root, name -> ui.post(() -> {
            WebView v = web;
            if (v == null) return;
            try {
                v.evaluateJavascript("window.__otvVideoEvent && window.__otvVideoEvent('" + name + "')", null);
            } catch (RuntimeException ignored) {
            }
        }));
        if (Build.VERSION.SDK_INT >= 30) minimalPostProcessing(w);
        try {
            linePanel = new LinePanel(this, root, kit, ui, () -> end("turn", true));
            linePanel.attach();
        } catch (RuntimeException e) {
            linePanel = null;
            CrashLog.note(this, "Line panel: " + e);
        }
        try {
            banner = new PresenterBanner(this, root, kit, ui);
        } catch (RuntimeException e) {
            banner = null;
            CrashLog.note(this, "Presenter banner: " + e);
        }
        synchronized (LOCK) {
            current = new WeakReference<>(this);
        }
        immersive();
        meetingId = CrashLog.meetingStarted(this, "laptop", "webrtc", "");
        load(getIntent());
    }

    @SuppressWarnings("deprecation")
    private void showOverLockScreen(Window w) {
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            w.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        load(intent);
    }

    private void load(Intent intent) {
        String url = intent == null ? null : intent.getStringExtra(EXTRA_URL);
        String s = intent == null ? null : intent.getStringExtra(EXTRA_SESSION);
        if (url == null || !url.startsWith(RECEIVER_URL + "#") || !validSession(s)) {
            if (web == null && !ending) end("invalid", false);
            return;
        }
        String owner = cleanOwner(intent.getStringExtra(EXTRA_OWNER));
        String ticket = intent.getStringExtra(EXTRA_TICKET);
        Presenter who = presenterOf(intent);
        // Line mode: the line's order is the same safety net (decided before LOCK: QueueManager asks startDecision).
        StartDecision lineD = QueueManager.lineMode(this) ? QueueManager.admit(s, owner, ticket == null ? "" : ticket) : null;
        boolean phone = PhoneServer.current() != null;
        StartDecision d;
        String replaced = "";
        // 5.3: "Ask before showing a laptop" (decided below, with the last allowed share, under LOCK).
        boolean every = Prefs.approveEvery(this);
        boolean ask = false;
        long agoMs = Long.MAX_VALUE;
        synchronized (LOCK) {
            if (s.equals(cancelled)) {
                // The laptop stopped before this screen opened.
                cancelled = "";
                if (web == null) end("cancelled", false);
                return;
            }
            if (s.equals(currentSession) && web != null) return; // same session again: keep it
            // Safety net behind Commands.cast: a meeting that became live meanwhile is never replaced.
            d = currentSession.isEmpty() || web == null ? StartDecision.allow("")
                    : startDecision(s, owner, currentSession, liveOwner, liveState, now() - liveSince, phone);
            if (d.allowed() && lineD != null && !lineD.allowed() && !s.equals(currentSession)) d = lineD;
            if (d.allowed()) {
                agoMs = allowedAgoLocked(owner);
                ask = mustAsk(every, owner, allowedOwner, agoMs);
                if (!every || ask) {
                    // Asked (the page tells approved()), or no question at all: nothing to carry over.
                    if (!s.equals(allowedSession)) allowedSession = "";
                } else {
                    // The same browser's quick re-share: it keeps the OK of the share it replaces.
                    allowedSession = s;
                    allowedEndedAt = 0;
                }
                if (web != null && !currentSession.isEmpty()) replaced = currentSession;
                session = s;
                currentSession = s;
                liveOwner = owner;
                liveState = "";
                livePresenter = who == null ? "" : who.name;
                liveSince = now();
                if (expected.equals(s)) expected = "";
            } else {
                refused = s;
                if (expected.equals(s)) expected = "";
            }
            LOCK.notifyAll();
        }
        if (!d.allowed()) {
            CrashLog.note(this, "Cast refused: TV busy (" + d.detail + "); new session " + shortId(s) + ".");
            DebugHooks.event("cast=refused session=" + s);
            // A fresh screen with nothing on it (its start was withdrawn meanwhile) must not stay black.
            if (web == null && currentSession().isEmpty()) finish();
            return; // the meeting on screen goes on
        }
        if (!replaced.isEmpty()) {
            CrashLog.note(this, "Cast replaced: session " + shortId(replaced) + " by " + shortId(s) + " (" + d.detail + ").");
            Prefs.lastCastEnd(this, "replaced", presenter == null ? "" : presenter.name);
        }
        RelayManager.meetingStarted(this);
        DebugHooks.event("cast=open session=" + s);
        if (every) {
            DebugHooks.event("cast=approval " + (ask ? "ask" : "kept (same browser re-shared)") + " session=" + s);
            if (!ask) CrashLog.note(this, "Shown without asking again: the same laptop shared again ("
                    + (agoMs < 0 ? "replacing its share" : agoMs + " ms after its share") + ").");
        }
        // Line mode: the question waits at most the turn window (the turn keeps running), not 90 s.
        int waitS = ask && QueueManager.lineMode(this) && ticket != null && !ticket.isEmpty() ? Prefs.turnWindowS(this) : 0;
        url = approvalUrl(url, ask, who, waitS);
        showPresenter(who, s);
        ending = false;
        ui.removeCallbacks(endAfterMessage);
        ui.removeCallbacks(loadTimeout);
        releaseWeb("replaced");
        pageLoaded = false;
        pageFailed = false;
        showOverlay("Getting ready…", "Your laptop screen will appear here in a moment.", "");

        WebView w;
        try {
            w = new WebView(this);
        } catch (Throwable t) {
            // No engine installed, or it is disabled or updating (MissingWebViewPackageException and friends).
            CrashLog.note(this, "Cast WebView could not be created: " + t);
            fail("Update needed", "Screen sharing needs “Android System WebView”. Install, turn on or update it "
                    + "in the TV's app store or app settings, then share again.");
            return;
        }
        int major = WebViewInfo.majorFromUserAgent(userAgent(w));
        if (major < 0) major = WebViewInfo.major(WebViewInfo.version(this));
        if (WebViewInfo.tooOld(major)) {
            destroyQuietly(w);
            fail("Update needed", WebViewInfo.tooOldMessage(major));
            return;
        }
        web = w;
        try {
            setUp(w, s);
            // On top of the "Getting ready" text; transparent until the page has drawn its black background.
            root.addView(w, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT));
            if (banner != null) banner.toFront(); // "<Name> is sharing" stays above the picture
            if (linePanel != null) linePanel.toFront(); // line chip, hints and panel above the picture too
            w.requestFocus();
            w.loadUrl(url);
            ui.postDelayed(loadTimeout, LOAD_TIMEOUT_MS);
        } catch (Throwable t) {
            CrashLog.note(this, "Cast WebView setup: " + t);
            fail("Can’t show your screen", "Screen sharing could not start on this TV. Please share again from your laptop.");
        }
    }

    private static String hostOf(String url) {
        try {
            String h = android.net.Uri.parse(url).getHost();
            return h != null ? h : "?";
        } catch (RuntimeException e) {
            return "?";
        }
    }

    private static String userAgent(WebView w) {
        try {
            return w.getSettings().getUserAgentString();
        } catch (Throwable t) {
            return null;
        }
    }

    @SuppressWarnings("deprecation")
    private void setUp(WebView w, String forSession) {
        w.setBackgroundColor(Color.TRANSPARENT);
        w.setFocusable(true);
        w.setFocusableInTouchMode(true);
        w.setKeepScreenOn(true);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);
        w.setScrollbarFadingEnabled(true);
        if (Build.VERSION.SDK_INT >= 26) {
            // Keep the page's renderer at foreground priority even if Android is short of memory, so video
            // decoding is never throttled; the page is the only thing on screen.
            w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setGeolocationEnabled(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // Safe Browsing and caching stay at their defaults.
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        // close(), closeWith(reason), state(state) and conflict(): no data comes back, so they are harmless even if
        // another page ever saw them.
        w.addJavascriptInterface(new Bridge(forSession), "OfficeTvCast");
        w.addJavascriptInterface(new VideoBridge(forSession), "OfficeTvVideo");
        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
    }

    private final class Bridge {
        private final String forSession;

        Bridge(String forSession) {
            this.forSession = forSession;
        }

        @JavascriptInterface
        public void close() {
            closeWith("");
        }

        /** Office TV 4.2+ pages: why sharing ended, for "Last share ended" on the home screen. */
        @JavascriptInterface
        public void closeWith(String reason) {
            String r = reason == null ? "" : reason.replaceAll("[^a-z]", "");
            ui.post(() -> {
                if (forSession.equals(session)) end(r.isEmpty() ? "receiver" : "page-" + r, true);
            });
        }

        /**
         * Office TV 4.9+ pages: the receiver's state (waiting, connecting, playing, approval, reconnecting, ended), so
         * the app knows whether a meeting is live ({@link #startDecision}). "ended" comes before the page's closing
         * text, so "Share again with sound" finds the TV free.
         */
        @JavascriptInterface
        public void state(String state) {
            String st = state == null ? "" : state.replaceAll("[^a-z]", "");
            pageState(forSession, st);
            DebugHooks.event("cast=state " + st + " session=" + forSession);
            if ("playing".equals(st)) ui.post(() -> picturePlaying(forSession));
        }

        /**
         * Office TV 5.3+ pages: the answer at the TV ("allowed", "denied" or "timeout") for a laptop that had to be
         * allowed first; logged (CrashLog note, Problem report) and remembered for the same browser's quick re-share.
         */
        @JavascriptInterface
        public void approval(String answer) {
            String a = answer == null ? "" : answer.replaceAll("[^a-z]", "");
            if (!"allowed".equals(a) && !"denied".equals(a) && !"timeout".equals(a)) return;
            String owner, who;
            synchronized (LOCK) {
                if (!forSession.equals(currentSession)) return;
                owner = liveOwner;
                who = livePresenter;
            }
            approved(forSession, owner, "allowed".equals(a));
            String line = approvalLine(a, who, System.currentTimeMillis());
            CrashLog.note(CastActivity.this, line + ".");
            Prefs.lastApproval(CastActivity.this, line);
            DebugHooks.event("cast=approval " + a + " session=" + forSession);
        }

        /**
         * Office TV 4.9+ pages: another TV answered this session, so two TVs have this code. This TV gets a new code
         * (right after the meeting, if one is live here).
         */
        @JavascriptInterface
        public void conflict() {
            CrashLog.note(CastActivity.this, "Another TV answered screen sharing session " + shortId(forSession)
                    + ": two TVs had the same code.");
            DebugHooks.event("cast=conflict session=" + forSession);
            RelayManager.conflict(CastActivity.this, "receiver");
        }
    }

    /**
     * The receiver page's way to the native decoder (PROTOCOL.md section 8, "direct video"). Called on the
     * WebView's bridge thread, never the UI thread. Only the page of this session can use it.
     */
    private final class VideoBridge {
        private final String forSession;

        VideoBridge(String forSession) {
            this.forSession = forSession;
        }

        private boolean ours() {
            return forSession.equals(session) && nativeVideo != null && !ending;
        }

        @JavascriptInterface
        public int version() {
            return 1;
        }

        /** {"codecs":[...],"maxWidth":1920,"maxHeight":1080,"maxFps":60} */
        @JavascriptInterface
        public String caps() {
            StringBuilder b = new StringBuilder("{\"codecs\":[");
            String[] c = NativeVideo.codecs();
            for (int i = 0; i < c.length; i++) b.append(i == 0 ? "" : ",").append('"').append(c[i]).append('"');
            return b.append("],\"maxWidth\":1920,\"maxHeight\":1080,\"maxFps\":60}").toString();
        }

        @JavascriptInterface
        public boolean start(String codec, int width, int height) {
            boolean ok = ours() && nativeVideo.start(codec, width, height);
            if (ok) ui.post(() -> seeThrough(true));
            return ok;
        }

        /** One encoded frame, base64 (standard alphabet). */
        @JavascriptInterface
        public void frame(String base64, boolean key) {
            if (!ours() || base64 == null) return;
            byte[] data;
            try {
                data = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                return;
            }
            nativeVideo.frame(data, key);
        }

        @JavascriptInterface
        public void stop() {
            if (nativeVideo != null) nativeVideo.stop();
            ui.post(() -> seeThrough(false));
        }

        @JavascriptInterface
        public String stats() {
            return nativeVideo == null ? "{}" : nativeVideo.stats();
        }
    }

    /** Android 11+: ask the panel for its low-latency picture mode (no extra picture processing), if it has one. */
    @android.annotation.TargetApi(30)
    private void minimalPostProcessing(Window w) {
        try {
            android.view.Display d = getWindowManager().getDefaultDisplay();
            if (d != null && d.isMinimalPostProcessingSupported()) w.setPreferMinimalPostProcessing(true);
        } catch (RuntimeException ignored) {
        }
    }

    private final class Client extends WebViewClient {
        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return true; // the receiver page never navigates; block everything else
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            // Called on a WebView background thread.
            if (request == null || request.getUrl() == null || !"GET".equalsIgnoreCase(request.getMethod())) return null;
            return bundledResponse(request.getUrl().toString());
        }

        @Override
        @SuppressWarnings("deprecation")
        public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
            // Only engines that do not call the overload above use this one; it knows no method, and pages only GET files.
            return bundledResponse(url);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pageReady(view);
        }

        @Override
        public void onPageCommitVisible(WebView view, String url) {
            // Android 6+: the page has drawn its first frame.
            pageReady(view);
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
            // Main-frame errors only (the newer overload forwards those here).
            if (view == web && failingUrl != null && failingUrl.startsWith(RECEIVER_URL)) {
                pageFailed = true;
                fail("Can’t load screen sharing", "The TV could not load the screen sharing page. Check the TV's "
                        + "internet connection, then share again from your laptop.");
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            // Android 6+ only.
            if (view == web && request != null && request.isForMainFrame() && response != null
                    && response.getStatusCode() >= 400) {
                pageFailed = true;
                fail("Can’t load screen sharing", "The screen sharing page is not available right now (error "
                        + response.getStatusCode() + "). Please try again in a few minutes.");
            }
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            handler.cancel();
            // Only the page itself matters. A relay socket with a bad certificate (school TLS inspection, a captive
            // portal) is one of several transports, and the picture goes over the LAN anyway.
            String url = error != null ? error.getUrl() : null;
            if (url != null && !url.startsWith(SITE_BASE)) {
                CrashLog.note(CastActivity.this, "Cast: certificate error on " + hostOf(url) + " (ignored).");
                return;
            }
            if (view == web) {
                pageFailed = true;
                fail("Secure connection failed", "The TV could not open a secure connection. Check that the TV's date "
                        + "and time are correct, then share again.");
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Android 8+: the page's process crashed or was killed for memory. Drop the WebView instead of the app.
            boolean crashed = Build.VERSION.SDK_INT >= 26 && detail != null && detail.didCrash();
            CrashLog.note(CastActivity.this, "Cast page process ended (" + (crashed ? "crashed" : "killed for memory") + ").");
            if (view == web) {
                String why = crashed ? "renderer-crashed" : "renderer-killed";
                Prefs.lastCastEnd(CastActivity.this, why, presenter == null ? "" : presenter.name);
                failEnd = why;
                failEndSession = session;
                CrashLog.problem(CastActivity.this, why, (crashed ? "The TV's web engine crashed during a meeting"
                        : "Android closed the TV's web engine during a meeting (low memory)") + rendererPriority(detail) + ".");
                web = null;
                root.removeView(view);
                destroyQuietly(view);
                fail("Screen sharing stopped", "The TV's web engine stopped. Press Share again on the laptop.",
                        RENDERER_MESSAGE_MS);
            } else {
                destroyQuietly(view);
            }
            return true;
        }
    }

    /** ", renderer priority at exit: important" (Android 8+). */
    private static String rendererPriority(RenderProcessGoneDetail detail) {
        if (Build.VERSION.SDK_INT < 26 || detail == null) return "";
        try {
            int p = detail.rendererPriorityAtExit();
            return ", renderer priority at exit: " + (p == WebView.RENDERER_PRIORITY_IMPORTANT ? "important"
                    : p == WebView.RENDERER_PRIORITY_BOUND ? "bound" : p == WebView.RENDERER_PRIORITY_WAIVED ? "waived" : String.valueOf(p));
        } catch (RuntimeException e) {
            return "";
        }
    }

    // ---------- the TV camera (Office TV 4.4+): the laptop's video meeting may use it ----------

    private static final int REQ_CAMERA = 41;
    private PermissionRequest pendingCamera;

    /**
     * Only the camera, and only for Office TV's own receiver page (the laptop asks for it over the sharing
     * connection; the page shows "TV camera on" while it is sent). The microphone and every other request are
     * refused. The first time, Android asks the person at the TV to allow the camera.
     */
    static boolean cameraRequestAllowed(String[] resources, String origin) {
        if (resources == null || resources.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) return false;
        if (origin == null) return false;
        String o = origin.endsWith("/") ? origin : origin + "/";
        return SITE_BASE.equals(o);
    }

    private void onCameraRequest(PermissionRequest request) {
        // The engine throws IllegalStateException for a request answered twice or already gone: never the app's end.
        try {
            Uri origin = request.getOrigin();
            if (!cameraRequestAllowed(request.getResources(), origin == null ? null : origin.toString())) {
                request.deny();
                return;
            }
            if (Build.VERSION.SDK_INT < 23) { // granted at install
                request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                return;
            }
            if (checkSelfPermission(android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                return;
            }
        } catch (RuntimeException e) {
            CrashLog.note(this, "Camera request: " + e);
            return;
        }
        if (pendingCamera != null) {
            try {
                pendingCamera.deny();
            } catch (RuntimeException e) {
                CrashLog.note(this, "Camera request (older one): " + e);
            }
        }
        pendingCamera = request;
        requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_CAMERA);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        // No super call: Activity only has it on Android 6+ (and it does nothing there).
        if (requestCode != REQ_CAMERA) return;
        PermissionRequest r = pendingCamera;
        pendingCamera = null;
        if (r == null) return;
        boolean ok = results != null && results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
        try {
            if (ok) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else r.deny();
        } catch (RuntimeException e) {
            CrashLog.note(this, "Camera permission answer: " + e);
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            // The TV camera for the laptop's meeting; nothing else (see onCameraRequest).
            runOnUiThread(() -> onCameraRequest(request));
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingCamera == request) pendingCamera = null;
        }

        @Override
        public Bitmap getDefaultVideoPoster() {
            // A transparent poster instead of the engine's grey "play" picture before the stream starts.
            synchronized (LOCK) {
                if (poster == null) poster = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
                return poster;
            }
        }

        @Override
        public void onProgressChanged(WebView view, int progress) {
            if (progress >= 100) pageReady(view);
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            if (BuildConfig.DEBUG && m != null) Log.d(TAG, "cast page: " + m.message() + " (" + m.lineNumber() + ")");
            return true;
        }
    }

    /** Direct video plays on a SurfaceView behind the WebView: no opaque layer above it while it plays. */
    private void seeThrough(boolean on) {
        int c = on ? Color.TRANSPARENT : Color.BLACK;
        if (root != null) root.setBackgroundColor(c);
        if (web != null && pageLoaded) web.setBackgroundColor(c);
    }

    /** The receiver page is up (first of: first frame, progress 100, load finished). */
    private void pageReady(WebView view) {
        if (view != web || pageFailed || pageLoaded) return;
        pageLoaded = true;
        ui.removeCallbacks(loadTimeout);
        view.setBackgroundColor(Color.BLACK); // opaque from now on: cheaper to draw under video
        overlay.setVisibility(View.GONE);
        DebugHooks.event("cast=page-loaded session=" + session);
    }

    // ---------- 5.1: who is sharing ----------

    /**
     * A new session opened: "<Name> is sharing" (large, top centre) right away, over "Getting ready" and the page's
     * "Waiting for the laptop"; it becomes a small corner label 10 s after the picture appears. Without a name (a
     * website before 5.1) "Laptop is sharing" shows for 5 s once the picture appears, then nothing.
     */
    private void showPresenter(Presenter who, String forSession) {
        presenter = who;
        bannerTimed = false;
        String name = who == null ? "" : who.name;
        CrashLog.meetingPresenter(meetingId, name);
        if (who != null) {
            CrashLog.note(this, "Sharing: " + who.name + " (" + who.source + ").");
            DebugHooks.event("cast=presenter " + who.describe() + " session=" + forSession);
        } else {
            DebugHooks.event("cast=presenter none session=" + forSession);
        }
        if (banner == null) return;
        if (who != null) banner.showBig(who.title(), who.detail());
        else banner.hide();
    }

    /** The receiver page shows the laptop's picture: the banner's clock starts (once per session). */
    private void picturePlaying(String forSession) {
        if (ending || banner == null || !forSession.equals(session) || bannerTimed) return;
        bannerTimed = true;
        if (presenter != null) {
            final Presenter p = presenter;
            banner.showBig(p.title(), p.detail());
            banner.later(() -> {
                if (p != presenter || ending) return;
                banner.showSmall(p.title());
                DebugHooks.event("cast=presenter corner session=" + forSession);
            }, PRESENTER_BIG_MS);
        } else {
            banner.showBig("Laptop is sharing", "");
            banner.later(() -> {
                if (presenter == null) banner.hide();
            }, PRESENTER_ANON_MS);
        }
    }

    // ---------- native status / messages (black screen, centred text) ----------

    private View buildOverlay() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int side = Math.round(getResources().getDisplayMetrics().widthPixels * 0.12f);
        box.setPadding(side, kit.dp(24), side, kit.dp(24));
        TextView eyebrow = kit.text("OFFICE TV · SCREEN SHARING", 14, UiKit.ACCENT, true);
        eyebrow.setLetterSpacing(0.14f);
        eyebrow.setGravity(Gravity.CENTER);
        box.addView(eyebrow, centered(0, 0, 0, kit.dp(14)));
        overlayTitle = kit.text("", 32, UiKit.FG, true);
        overlayTitle.setGravity(Gravity.CENTER);
        box.addView(overlayTitle, centered(0, 0, 0, kit.dp(10)));
        overlayText = kit.text("", 19, UiKit.MUTED, false);
        overlayText.setGravity(Gravity.CENTER);
        box.addView(overlayText, centered(0, 0, 0, 0));
        overlayHint = kit.text("", 15, UiKit.MUTED, false);
        overlayHint.setGravity(Gravity.CENTER);
        overlayHint.setAlpha(0.8f);
        box.addView(overlayHint, centered(0, kit.dp(22), 0, 0));
        return box;
    }

    private static LinearLayout.LayoutParams centered(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private void showOverlay(String title, String text, String hint) {
        overlayTitle.setText(title);
        overlayText.setText(text);
        overlayHint.setText(hint);
        overlayHint.setVisibility(hint.isEmpty() ? View.GONE : View.VISIBLE);
        overlay.setVisibility(View.VISIBLE);
    }

    /** Shows a problem on the TV for a few seconds, then goes back to the home screen. */
    private void fail(final String title, final String text) {
        fail(title, text, MESSAGE_MS);
    }

    private void fail(final String title, final String text, final long messageMs) {
        ui.post(() -> {
            if (ending || isFinishing()) return;
            ui.removeCallbacks(loadTimeout);
            sessionEnded(session); // a message instead of the laptop: no meeting to protect any more
            releaseWeb("tv-error");
            if (banner != null) banner.hide();
            showOverlay(title, text, "Press Back to close.");
            failTitle = title;
            CrashLog.note(CastActivity.this, "Cast: " + title + ".");
            DebugHooks.event("cast=message session=" + session + " text=" + text);
            ui.removeCallbacks(endAfterMessage);
            ui.postDelayed(endAfterMessage, messageMs);
        });
    }

    /** The TV's screen state for the laptop while the share goes on: "screen-off", "other-app", "screen-on". */
    private void tellPage(String state) {
        WebView w = web;
        if (w == null || !pageLoaded) return;
        try {
            w.evaluateJavascript("window.__otvTvState&&window.__otvTvState('" + state + "')", null);
        } catch (Throwable ignored) {
        }
    }

    /** What the laptop is told when the TV ends the share for `reason` (null: the page or the laptop ended it). */
    private String laptopReason(String reason) {
        if ("hidden".equals(reason)) return hiddenScreenOff ? "screen-off" : "other-app";
        if ("turn".equals(reason)) return "turn-ended";
        if ("back".equals(reason)) return QueueManager.lineMode(this) ? "turn-ended" : "back";
        if ("message".equals(reason)) return "tv-error";
        return null;
    }

    /** Ends the cast. goHome: show Office TV's home screen (only if this screen is visible). */
    private void end(String reason, boolean goHome) {
        if (ending || isFinishing()) return;
        ending = true;
        DebugHooks.event("cast=closed reason=" + reason + " session=" + session);
        String endReason = failEnd != null && session.equals(failEndSession) ? failEnd
                : "message".equals(reason) && failTitle != null ? "message: " + failTitle : reason;
        Prefs.lastCastEnd(this, endReason, presenter == null ? "" : presenter.name);
        CrashLog.meetingEnded(this, meetingId, endReason);
        if (banner != null) banner.hide();
        ui.removeCallbacks(loadTimeout);
        ui.removeCallbacks(endAfterMessage);
        ui.removeCallbacks(endHidden);
        if ("back".equals(reason) && "approval".equals(liveState())) {
            // 5.3: Back while the question is on screen refuses that laptop (the page never answered it).
            String line = approvalLine("denied", presenter == null ? "" : presenter.name, System.currentTimeMillis());
            CrashLog.note(this, line + " (Back on the remote).");
            Prefs.lastApproval(this, line);
            DebugHooks.event("cast=approval denied (back) session=" + session);
        }
        sessionEnded(session);
        releaseWeb(laptopReason(reason));
        synchronized (LOCK) {
            if (current.get() == this) {
                currentSession = "";
                liveState = "";
                liveOwner = "";
                livePresenter = "";
                LOCK.notifyAll();
            }
        }
        RelayManager.meetingEnded(this);
        // Line mode: the TV ended this turn (Back, Call now, hidden, a problem): the next person is called at once; the
        // laptop's own end keeps its seat 3 s for "Share again with sound".
        // 5.3: "Don't allow" (or no answer) at the TV ends the turn like the TV did (page-denied): the next one is called.
        boolean byLaptop = "stopped".equals(reason) || "receiver".equals(reason)
                || (reason.startsWith("page-") && !"page-denied".equals(reason));
        QueueManager.presenterEnded(this, session, !byLaptop);
        if (goHome && visible) {
            try {
                startActivity(new Intent(this, MainActivity.class));
            } catch (RuntimeException e) {
                CrashLog.note(this, "Back to home screen: " + e);
            }
        }
        finish();
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    }

    /** Line mode: Back twice within this time ends the current turn. */
    private static final long DOUBLE_BACK_MS = 3000;
    /** Line mode: OK held this long opens the line panel. */
    private static final long LONG_OK_MS = 600;

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int k = event.getKeyCode();
        boolean up = event.getAction() == KeyEvent.ACTION_UP;
        boolean line = linePanel != null && QueueManager.lineMode(this);
        boolean back = k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE;
        boolean menu = k == KeyEvent.KEYCODE_MENU || k == KeyEvent.KEYCODE_INFO || k == KeyEvent.KEYCODE_GUIDE;
        if (line && linePanel.isOpen()) {
            if (back || menu) {
                if (up) linePanel.close();
                return true;
            }
            return super.dispatchKeyEvent(event); // the panel's buttons
        }
        if (back) {
            // Handled here so the page can never swallow it; acted on when the key is released.
            if (up && !event.isCanceled()) {
                if (!line) {
                    end("back", true);
                } else if (now() - lastBackAt < DOUBLE_BACK_MS) {
                    linePanel.hideHint();
                    end("back", true);
                } else {
                    // Line mode: a second press ends the turn (one stray press does not cut a presenter off).
                    lastBackAt = now();
                    String who = linePanel.presenterName();
                    linePanel.hint(who.isEmpty() ? "Press Back again to end this turn" : "Press Back again to end " + who + "'s turn",
                            DOUBLE_BACK_MS);
                }
            }
            return true;
        }
        // The guest question in the page keeps the remote (no panel while it is shown).
        boolean guest = "approval".equals(liveState());
        if (line && !guest && menu) {
            if (up) linePanel.open();
            return true;
        }
        if (line && !guest && (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                if (event.getRepeatCount() == 0) {
                    okDownAt = now();
                    okLong = false;
                } else if (!okLong && now() - okDownAt >= LONG_OK_MS) {
                    okLong = true;
                    linePanel.open();
                }
                return true;
            }
            if (up) {
                if (!okLong && !event.isCanceled()) {
                    // A short press: the page gets it as usual (unmute, buttons).
                    super.dispatchKeyEvent(new KeyEvent(event.getDownTime(), event.getEventTime(), KeyEvent.ACTION_DOWN, k, 0));
                    super.dispatchKeyEvent(event);
                }
                okLong = false;
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent ev) {
        // Touch panels in line mode: a tap shows [Line (n)] [End turn] for 5 s, and still reaches the page.
        if (linePanel != null && ev.getActionMasked() == android.view.MotionEvent.ACTION_DOWN && QueueManager.lineMode(this)) {
            linePanel.showTouchBar();
        }
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onBackPressed() {
        end("back", true);
    }

    @Override
    protected void onStart() {
        super.onStart();
        visible = true;
        // Wi-Fi without power-save pauses while a picture is shown (Android 10+).
        if (Build.VERSION.SDK_INT >= 29 && lowLatencyWifi == null) lowLatencyWifi = wifiLock();
        if (lowLatencyWifi != null && !lowLatencyWifi.isHeld()) {
            try {
                lowLatencyWifi.acquire();
            } catch (RuntimeException ignored) {
            }
        }
        ui.removeCallbacks(endHidden);
        if (hiddenSince) {
            hiddenSince = false;
            tellPage("screen-on"); // the TV is back: the laptop hears that the share goes on
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        immersive();
        if (web != null) web.requestFocus();
    }

    @android.annotation.TargetApi(29)
    @SuppressWarnings("deprecation")
    private android.net.wifi.WifiManager.WifiLock wifiLock() {
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext()
                    .getSystemService(Context.WIFI_SERVICE);
            if (wm == null) return null;
            android.net.wifi.WifiManager.WifiLock l = wm.createWifiLock(
                    android.net.wifi.WifiManager.WIFI_MODE_FULL_LOW_LATENCY, "OfficeTV:cast");
            l.setReferenceCounted(false);
            return l;
        } catch (RuntimeException e) {
            return null;
        }
    }

    @Override
    protected void onStop() {
        visible = false;
        if (lowLatencyWifi != null && lowLatencyWifi.isHeld()) {
            try {
                lowLatencyWifi.release();
            } catch (RuntimeException ignored) {
            }
        }
        // Android's "Allow Office TV to use the camera?" may cover the cast screen: that is not another app.
        if (!isChangingConfigurations() && !isFinishing() && pendingCamera == null) {
            boolean screenOn = true;
            try {
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) screenOn = pm.isInteractive();
            } catch (RuntimeException ignored) {
            }
            hiddenScreenOff = !screenOn;
            hiddenSince = true;
            tellPage(screenOn ? "other-app" : "screen-off"); // the laptop shows it at once
            CrashLog.note(this, "Cast screen hidden (" + (screenOn ? "another app on top" : "TV screen turned off") + ").");
            ui.postDelayed(endHidden, screenOn ? HIDDEN_END_MS : SCREEN_OFF_END_MS);
        }
        super.onStop();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    private void releaseWeb() {
        releaseWeb(null);
    }

    /**
     * why: the reason the laptop is told ("screen-off", "other-app", "back", "tv-error", "replaced"), or null.
     * The page says it first (window.__otvClosing), then navigating away closes the connection; the WebView is
     * destroyed a moment later.
     */
    private void releaseWeb(String why) {
        if (nativeVideo != null) nativeVideo.stop();
        WebView w = web;
        web = null;
        if (w == null) return;
        root.removeView(w);
        final boolean[] blanked = {false};
        Runnable blank = () -> {
            if (blanked[0]) return;
            blanked[0] = true;
            try {
                w.loadUrl("about:blank");
            } catch (Throwable ignored) {
            }
        };
        android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        if (why != null && pageLoaded) {
            try {
                w.evaluateJavascript("window.__otvClosing&&window.__otvClosing('" + why.replaceAll("[^a-z-]", "") + "')",
                        v -> h.postDelayed(blank, 300)); // a moment for the goodbye to leave
            } catch (Throwable t) {
                blank.run();
            }
            h.postDelayed(blank, 800);
            h.postDelayed(() -> destroyQuietly(w), 1400);
        } else {
            blank.run();
            h.postDelayed(() -> destroyQuietly(w), 600);
        }
    }

    private static void destroyQuietly(WebView w) {
        try {
            w.stopLoading();
            w.removeJavascriptInterface("OfficeTvCast");
            w.removeJavascriptInterface("OfficeTvVideo");
            w.destroy();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        if (linePanel != null) linePanel.detach();
        ui.removeCallbacksAndMessages(null);
        CrashLog.meetingEnded(this, meetingId, ending ? "closed" : "destroyed");
        releaseWeb();
        synchronized (LOCK) {
            if (current.get() == this) {
                current = new WeakReference<>(null);
                currentSession = "";
                liveState = "";
                liveOwner = "";
                livePresenter = "";
                LOCK.notifyAll();
            }
        }
        if (!ending) {
            DebugHooks.event("cast=closed reason=destroyed session=" + session);
            RelayManager.meetingEnded(this);
            QueueManager.presenterEnded(this, session, true);
        }
        super.onDestroy();
    }
}
