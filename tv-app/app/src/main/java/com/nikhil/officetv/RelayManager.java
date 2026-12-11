package com.nikhil.officetv;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import com.nikhil.officetv.relay.RelayClient;

import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Owns the single relay connection that lets laptops reach this TV by its code, without its IP address, and the TV
 * code itself. Office TV 4.9+: one 4-digit code per TV that survives restarts; it is renewed only by "New TV code",
 * when another TV uses it, and 2 minutes after a meeting ended (CodeLifetime). It is checked for another TV through the
 * relay on start, after a relay outage, when the screen turns on and every 5 minutes (MQTT only), and the relay client
 * notices another TV's answers by itself. A TV in a live meeting never gets a new code; it gets one right after.
 */
final class RelayManager {
    private RelayManager() {}

    /** How often a connected TV checks again that no other TV has the same code (MQTT only: no ntfy quota). */
    static final long CHECK_EVERY_MS = 5 * 60 * 1000L;
    /** Up to this much is added at random to each regular check, so hundreds of TVs never check in step. */
    static final long CHECK_JITTER_MS = 60 * 1000L;
    /** A check whose ping could not go out is unknown, not free: again after this long. */
    static final long CHECK_RETRY_MS = 30 * 1000L;
    /** How long a check waits for another TV to answer. */
    static final int CHECK_WAIT_MS = 4000;
    /** Another TV has the code: pick a new one at most this many times in a row, then wait for the next check. */
    static final int MAX_TRIES = 5;
    /** The relay was down (offline, rate-limited, connecting) this long: check the code again once it is back. */
    static final long OUTAGE_MS = 30 * 1000L;

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final SecureRandom RNG = new SecureRandom();
    private static final ExecutorService CHECKS = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "otv-code-check");
        t.setDaemon(true);
        return t;
    });

    private static Context app;
    private static RelayClient client;
    private static volatile String code, relay;
    private static volatile RelayClient.State state = RelayClient.State.STOPPED;
    private static volatile String detail;
    private static volatile Runnable listener;
    /** Check the code for another TV as soon as the relay is connected (true at process start). */
    private static boolean checkDue = true;
    /** The next check also goes over ntfy (the first one after a start or a new code). */
    private static boolean firstCheck = true;
    /** elapsedRealtime of the next regular check (0 = none planned). */
    private static long nextCheckAt;
    private static boolean checking;
    private static int tries;
    /** elapsedRealtime since when the relay is not connected (0 = connected). Written by the client's threads. */
    private static volatile long downSince;
    private static volatile boolean outageEnded;
    /** When the code is renewed; loaded from Prefs on first use. Guarded by the class lock. */
    private static CodeLifetime life;

    private static final Runnable timedCheck = () -> {
        synchronized (RelayManager.class) {
            checkIfDue();
        }
    };
    private static final Runnable checkWhenConnected = () -> {
        synchronized (RelayManager.class) {
            if (outageEnded) {
                outageEnded = false;
                checkDue = true;
            }
            checkIfDue();
        }
    };
    private static final Runnable renewWhenDue = () -> {
        synchronized (RelayManager.class) {
            renewIfDue();
        }
    };

    /**
     * Office TV's process started (OfficeTvApp): the code stays (no new code on start any more). A meeting that was
     * live when the app stopped ended with it, so the code is renewed in 2 minutes (at once if that time has passed).
     * The code is checked for another TV once the relay is connected.
     */
    static synchronized void appStarted(Context c) {
        setApp(c);
        QueueManager.appStarted(app); // the line comes back first (after a crash or power cut): it holds the code
        lifetime().meetingEnded(Prefs.pairCode(app), System.currentTimeMillis());
        Prefs.saveCodeLifetime(app, life);
        checkDue = true;
        renewIfDue();
    }

    /** Starts (or keeps) the connection for the current pairing code and relay URL. */
    static synchronized void start(Context c) {
        setApp(c);
        String newCode = Prefs.pairCode(app);
        String newRelay = Prefs.relayUrl(app);
        if (client != null && newCode.equals(code) && newRelay.equals(relay)) return;
        stop();
        code = newCode;
        relay = newRelay;
        try {
            client = new RelayClient(relay, code, new Commands(app, code), Tls.socketFactory(app));
            client.setSlotCodes(QueueManager.slotCodes(app)); // line mode: the personal codes' keys (4.9+)
            client.start();
        } catch (RuntimeException e) {
            client = null;
            setState(RelayClient.State.OFFLINE, e.getMessage());
            CrashLog.note(app, "Relay start failed: " + e);
        }
    }

    static synchronized void stop() {
        if (client != null) client.stop();
        client = null;
        setState(RelayClient.State.STOPPED, null);
    }

    /** Call after the pairing code changed. */
    static synchronized void restart(Context c) {
        stop();
        code = null;
        start(c);
    }

    /**
     * A new 4-digit code right away (why: button, taken, after-meeting). Reconnects with it if the relay is running
     * (otherwise the next start uses it); the home screen and its phone QR code update through the listener.
     */
    static synchronized String newCode(Context c, String why) {
        setApp(c);
        if (!"taken".equals(why)) tries = 0;
        // Line mode: every personal code changes with the TV code, so this is a new meeting. Each person in the line is
        // told ("removed", sealed with their old code) through the old connection before it closes.
        java.util.List<String> last = QueueManager.newMeeting(app, client);
        String v = Prefs.newPairCode(app);
        QueueManager.codeChanged(app, v);
        boolean handedOver = false;
        if (client != null && !last.isEmpty()) {
            client.stopAfter(last, true);
            client = null;
            code = null;
            handedOver = true;
        }
        lifetime().renewed();
        Prefs.saveCodeLifetime(app, life);
        MAIN.removeCallbacks(renewWhenDue);
        checkDue = true;
        firstCheck = true;
        CrashLog.note(app, "New TV code (" + why + ").");
        DebugHooks.codeChanged(v, why);
        if (client != null) restart(app);
        else if (handedOver) start(app);
        else notifyListener();
        return v;
    }

    // ---------- meetings: the code is never renewed during one, and renewed 2 minutes after one ----------

    /** A laptop share opened or a phone started mirroring (also a laptop replacing its own share). */
    static void meetingStarted(Context c) {
        synchronized (RelayManager.class) {
            setApp(c);
            lifetime().meetingStarted(Prefs.pairCode(app));
            Prefs.saveCodeLifetime(app, life);
            MAIN.removeCallbacks(renewWhenDue);
        }
    }

    /** A laptop share or phone mirroring ended: a new code in 2 minutes, or now if another TV has this one. */
    static void meetingEnded(Context c) {
        synchronized (RelayManager.class) {
            setApp(c);
            if (meetingLive()) return; // another one is on screen or opening (it was replaced): it goes on
            lifetime().meetingEnded(Prefs.pairCode(app), System.currentTimeMillis());
            Prefs.saveCodeLifetime(app, life);
            renewIfDue();
        }
    }

    /**
     * Another TV uses this code (a receiver page saw its answer, another TV acked a command this TV ran, or a check got
     * an answer): a new code now, or right after the meeting that is live here. Safe from any thread.
     */
    static void conflict(Context c, String why) {
        final Context ctx = c.getApplicationContext() != null ? c.getApplicationContext() : c;
        MAIN.post(() -> {
            synchronized (RelayManager.class) {
                setApp(ctx);
                if (lifetime().conflict(meetingLive())) {
                    newCode(app, "taken");
                } else {
                    Prefs.saveCodeLifetime(app, life);
                    DebugHooks.event("code-conflict pending (meeting live) why=" + why);
                }
            }
        });
    }

    /** True while a laptop share is on screen or opening, or a phone is mirroring: the code must not change. */
    private static boolean meetingLive() {
        return CastActivity.busy() || PhoneServer.current() != null;
    }

    /** Renews the code if CodeLifetime says so; otherwise plans the next look. Caller holds the lock. */
    private static void renewIfDue() {
        if (app == null) return;
        long now = System.currentTimeMillis();
        boolean live = meetingLive();
        boolean lineHolds = QueueManager.holdsCode(app);
        if (lifetime().due(live, lineHolds, now)) {
            newCode(app, life.reason());
            return;
        }
        long wait = life.waitMs(now);
        MAIN.removeCallbacks(renewWhenDue);
        // While the line holds the code, QueueManager calls lineEmptied() when it is empty or expired.
        if (wait >= 0 && !live && !lineHolds) MAIN.postDelayed(renewWhenDue, wait + 500);
    }

    /** Line mode: the line became empty or expired; a planned after-meeting renewal may happen now. */
    static void lineEmptied(Context c) {
        final Context ctx = c.getApplicationContext() != null ? c.getApplicationContext() : c;
        MAIN.post(() -> {
            synchronized (RelayManager.class) {
                setApp(ctx);
                renewIfDue();
            }
        });
    }

    /** Line mode: the personal codes changed (a slot got a new code, the mode changed): new keys for the relay. */
    static void slotsChanged(Context c) {
        RelayClient cl;
        synchronized (RelayManager.class) {
            cl = client;
        }
        if (cl != null) cl.setSlotCodes(QueueManager.slotCodes(c));
    }

    /** The running relay client (pushes to laptops in the line), or null. */
    static RelayClient client() {
        synchronized (RelayManager.class) {
            return client;
        }
    }

    private static CodeLifetime lifetime() {
        if (life == null) life = Prefs.codeLifetime(app);
        return life;
    }

    private static void setApp(Context c) {
        if (app == null) app = c.getApplicationContext() != null ? c.getApplicationContext() : c;
    }

    // ---------- relay state and the check for another TV on this code ----------

    static void setState(RelayClient.State s, String d) {
        RelayClient.State old = state;
        state = s;
        detail = d;
        if (old != s) DebugHooks.event("relay=" + s.name() + " code=" + code);
        // Called from the client's threads while it holds its own lock: never take ours here (deadlock).
        long t = SystemClock.elapsedRealtime();
        if (s == RelayClient.State.CONNECTED) {
            long since = downSince;
            downSince = 0;
            if (since != 0 && t - since >= OUTAGE_MS) outageEnded = true; // back after an outage: check again
            MAIN.post(checkWhenConnected);
        } else if (downSince == 0) {
            downSince = t;
        }
        notifyListener();
    }

    /** The TV's screen turned on (standby ended): check the code again, and renew it if that is due. */
    static void screenOn(Context c) {
        synchronized (RelayManager.class) {
            setApp(c);
            checkDue = true;
            renewIfDue();
            checkIfDue();
        }
    }

    private static void notifyListener() {
        Runnable l = listener;
        if (l != null) MAIN.post(l);
    }

    /** Plans a check in ms (a regular one also on elapsedRealtime: Handler delays stop in deep sleep). */
    private static void planCheck(long ms) {
        nextCheckAt = SystemClock.elapsedRealtime() + ms;
        MAIN.removeCallbacks(timedCheck);
        MAIN.postDelayed(timedCheck, ms);
    }

    /** Asks the relay, off the main thread, whether another TV answers on this code. Caller holds the lock. */
    private static void checkIfDue() {
        final RelayClient c = client;
        if (checking || c == null || state != RelayClient.State.CONNECTED || !c.usesMqtt()) return;
        long t = SystemClock.elapsedRealtime();
        if (!checkDue && (nextCheckAt == 0 || t < nextCheckAt)) return;
        checkDue = false;
        checking = true;
        final String forCode = code;
        final boolean ntfyToo = firstCheck;
        MAIN.removeCallbacks(timedCheck);
        try {
            CHECKS.execute(() -> {
                RelayClient.Probe r = RelayClient.Probe.UNKNOWN;
                try {
                    r = c.probe(CHECK_WAIT_MS, ntfyToo);
                } catch (Throwable e) {
                    CrashLog.note(app, "Code check failed: " + e);
                }
                checked(c, forCode, r, ntfyToo);
            });
        } catch (RejectedExecutionException e) {
            checking = false;
        }
    }

    private static synchronized void checked(RelayClient c, String forCode, RelayClient.Probe r, boolean ntfyToo) {
        checking = false;
        if (c != client) {
            // The code or relay changed meanwhile: check the new one.
            checkIfDue();
            return;
        }
        DebugHooks.event("code-check code=" + forCode + " result=" + r + " tries=" + tries);
        long regular = CHECK_EVERY_MS + (long) (RNG.nextDouble() * CHECK_JITTER_MS);
        switch (r) {
            case FREE:
                tries = 0;
                firstCheck = false;
                planCheck(regular);
                break;
            case UNKNOWN:
                // Not proof of anything: soon again (firstCheck stays). A regular check without any broker (MQTT
                // blocked on this network) waits for the next regular time instead; the TV still notices other TVs
                // by their answers.
                planCheck(!ntfyToo && c.brokersConnected() == 0 ? regular : CHECK_RETRY_MS);
                break;
            case TAKEN:
            default:
                CrashLog.note(app, "Another TV uses code " + forCode + ".");
                if (tries < MAX_TRIES && lifetime().conflict(meetingLive())) {
                    tries++;
                    newCode(app, "taken");
                } else {
                    // A meeting is live (the new code comes right after it), or five codes in a row were taken.
                    Prefs.saveCodeLifetime(app, life);
                    if (tries >= MAX_TRIES) tries = 0;
                    planCheck(regular);
                }
                break;
        }
    }

    static RelayClient.State state() {
        return state;
    }

    static String detail() {
        return detail;
    }

    /** One UI callback (run on the main thread) for state and code changes; null to remove it. */
    static void setListener(Runnable r) {
        listener = r;
    }
}
