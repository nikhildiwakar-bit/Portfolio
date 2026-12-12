package com.nikhil.officetv.relay;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.MalformedURLException;
import java.net.Socket;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicInteger;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLException;
import javax.net.ssl.SSLSocketFactory;

/**
 * TV side of the relay protocol (PROTOCOL.md sections 4-6): subscribes to the ntfy topic, runs fresh c2t
 * commands through the {@link Handler} and posts encrypted acks. Pure Java, safe on Android API 21.
 * <p>
 * 10-symbol codes (Office TV 3.5 and older): ntfy only, exactly as before. 4-digit codes (3.6+,
 * {@link Pairing#isShort}): the three public MQTT brokers of {@link MqttBrokers#DEFAULT_URLS} as well, all at the
 * same time, next to the ntfy stream (topic {@code "officetv/" + topic()}, same envelopes). A command is handled
 * once, whichever transport brings it first, and its ack goes back the way it came: over MQTT to every connected
 * broker (or ntfy if none is connected any more), over ntfy to ntfy. MQTT has no server clock: a command that came
 * over MQTT must be within 300 s of the ntfy server's clock when that is known, otherwise only the id check applies.
 * The state is CONNECTED while any transport is, with a detail like "ntfy.sh + 2 of 3 brokers".
 * <p>
 * API for the app: {@link #start}, {@link #stop} (both return at once, safe on the main thread), {@link #state},
 * {@link #topic}, {@link #brokersConnected}, {@link #usesMqtt} and {@link #probe}, which blocks (call it on a worker
 * thread after {@link #start}) and tells whether another TV answers on this code's topic, i.e. whether a 4-digit code
 * collides with a TV that is already using it.
 * <p>
 * Two TVs on one code are also noticed without any extra message (Office TV 4.9+): an ack from another TV for a
 * command this TV ran ({@link Handler#onConflict}). "ping" runs on its own thread, so a slow "cast start" never keeps
 * this TV from answering another TV's check.
 */
public final class RelayClient {
    public enum State { STOPPED, CONNECTING, CONNECTED, OFFLINE, RATE_LIMITED }

    public interface Handler {
        /** Runs one decrypted, fresh, de-duplicated c2t command. Never throws; returns {"ok":bool,"msg":String,"data":JSONObject?}. */
        JSONObject onCommand(String cmd, JSONObject args);

        /** Connection state changes, for the TV UI. detail may be null. Called from background threads. */
        void onState(State state, String detail);

        /**
         * Another TV answered a command that this TV ran too (its ack has an id this TV never sent): both have this
         * code. Called once per command, from a background thread. why: a short description for the log.
         */
        void onConflict(String why);
    }

    /**
     * Office TV 4.9+ line mode: a Handler that also wants to know which key a command was sealed with (the TV code or
     * one of the personal codes of {@link #setSlotCodes}) and how it came. RelayClient calls this instead of
     * {@link Handler#onCommand(String, JSONObject)} when the handler implements it. Its ack is sealed with the same key.
     */
    public interface SlotHandler extends Handler {
        JSONObject onCommand(String cmd, JSONObject args, Origin origin);
    }

    /** Where a command came from: the code whose key opened it (slot -1 = the TV code) and its transport. */
    public static final class Origin {
        public final int slot;
        public final String code;
        public final boolean viaMqtt;

        public Origin(int slot, String code, boolean viaMqtt) {
            this.slot = slot;
            this.code = code;
            this.viaMqtt = viaMqtt;
        }

        public boolean personal() {
            return slot >= 0;
        }
    }

    /** {@link #push} over ntfy: never (MQTT only), only when no broker is connected, or in addition to the brokers. */
    public static final int NTFY_NEVER = 0, NTFY_IF_NO_BROKER = 1, NTFY_ALSO = 2;

    /** Result of {@link #probe}: nobody answered, another TV answered, or the ping could not go out (check again). */
    public enum Probe { FREE, TAKEN, UNKNOWN }

    /** Every envelope must be strictly shorter than this (ntfy turns bigger bodies into attachments). */
    public static final int MAX_ENVELOPE = 3900;
    public static final long FRESH_WINDOW_MS = 300000L;

    private static final long[] BACKOFF_S = {1, 2, 4, 8, 16, 30, 60};
    /** Ids remembered against replays (Office TV 4.9+: 1024, up to 10 laptops in a line send beats). */
    static final int SEEN_MAX = 1024;
    private static final int MAX_LINE = 64 * 1024;
    private static final String UA = "OfficeTV-relay/1";
    private static final String ID_CHARS = "0123456789abcdefghijklmnopqrstuvwxyz";
    private static final SecureRandom RNG = new SecureRandom();

    // Timings; package-private so JVM tests can shorten them.
    volatile long backoffUnitMs = 1000;
    volatile long rateLimitMinMs = 60000;
    volatile long stableStreamMs = 15000;
    volatile int connectTimeoutMs = 15000;
    volatile int readTimeoutMs = 90000;

    /** Probe: how long to wait for a broker before a ping goes out over ntfy instead (ntfy costs daily quota). */
    static final long PROBE_GRACE_MS = 1500;
    /** Probe: wait this long (from its start) for a second broker, so the ping reaches TVs on either of them. */
    volatile long probeBrokersMs = 5000;

    // MQTT timings passed to the brokers at start(); package-private so JVM tests can shorten them.
    volatile long mqttBackoffUnitMs = 1000;
    volatile long mqttPingMs = 25000;
    volatile long mqttPongTimeoutMs = 10000;

    private final String relay;
    private final URL relayUrl;
    private final RelayCrypto crypto;
    /** The TV code (normalized). */
    private final String code;
    /** Line mode: the personal codes' keys, tried after the TV code's (index = slot). Replaced as a whole. */
    private volatile Slot[] ring = new Slot[0];
    private final Handler handler;
    private final SSLSocketFactory ssl;
    /** MQTT broker URLs; empty for 10-symbol codes (ntfy only). */
    private final String[] brokerUrls;
    private MqttBrokers brokers; // guarded by lock; the running generation's, null when stopped

    private final Object lock = new Object();
    private volatile boolean running;
    private volatile int generation;
    private Thread reader;
    private Thread lastReader;
    private ExecutorService exec;
    /** "ping" only: answered even while a command (a "cast start" waits up to 10 s) keeps exec busy. */
    private ExecutorService quick;
    /** Every other command ("queue", 4.9+): never waits behind a blocking "cast start" (the fast lane). */
    private ExecutorService fast;
    private HttpURLConnection streamConn;
    private TrackingFactory streamSockets;

    private final Object stateLock = new Object();
    private volatile State state = State.STOPPED;
    private String stateDetail;
    /** The ntfy stream's own state (for 10-symbol codes the same as state). Guarded by stateLock. */
    private volatile State ntfyState = State.STOPPED;
    private String ntfyDetail;
    private volatile boolean streamOpen;

    private volatile String lastId;
    private volatile long lastServerTime;
    private volatile long serverOffsetMs;
    private volatile boolean serverClockKnown;
    private int rateFailures;
    private final Map<String, Boolean> seen = new LinkedHashMap<String, Boolean>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Boolean> e) {
            return size() > SEEN_MAX;
        }
    };
    /** Running probes: ping id -> answered by another TV. Guarded by itself. */
    private final Map<String, Boolean> probes = new HashMap<>();
    /**
     * Passive detection of another TV on this code: ids of commands this TV ran, of the acks it sent, and of commands
     * another TV acked before this TV saw them (all guarded by {@link #ran}); conflicts are reported once per command.
     */
    private final Map<String, Boolean> ran = lru(SEEN_MAX);
    private final Map<String, Boolean> ownAcks = lru(SEEN_MAX);
    private final Map<String, Boolean> othersAcked = lru(SEEN_MAX);
    private final Map<String, Boolean> conflicts = lru(64);

    /** Commands accepted by the reader (fresh, new, valid). For tests. */
    final AtomicInteger accepted = new AtomicInteger();
    /** Stream connections attempted. For tests. */
    final AtomicInteger connects = new AtomicInteger();

    /** Commands accepted from MQTT (a subset of accepted). For tests. */
    final AtomicInteger acceptedMqtt = new AtomicInteger();
    /** Other TVs noticed by their acks (onConflict calls). For tests. */
    final AtomicInteger conflictsSeen = new AtomicInteger();

    private static Map<String, Boolean> lru(final int max) {
        return new LinkedHashMap<String, Boolean>() {
            private static final long serialVersionUID = 1L;

            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Boolean> e) {
                return size() > max;
            }
        };
    }

    /**
     * @param relayUrl relay base URL, e.g. https://ntfy.sh (null, empty or malformed -> default relay)
     * @param code     normalized pairing code (4-digit codes also use the MQTT brokers)
     */
    public RelayClient(String relayUrl, String code, Handler handler, SSLSocketFactory sslOrNull) {
        this(relayUrl, code, handler, sslOrNull, MqttBrokers.DEFAULT_URLS);
    }

    /** For tests: other MQTT broker URLs (ws:// allowed; null or empty = none). Ignored for 10-symbol codes. */
    RelayClient(String relayUrl, String code, Handler handler, SSLSocketFactory sslOrNull, String[] brokerUrls) {
        if (handler == null) throw new IllegalArgumentException("handler");
        String base = normalizeRelay(relayUrl);
        URL u;
        try {
            u = new URL(base);
        } catch (MalformedURLException e) {
            base = Pairing.DEFAULT_RELAY;
            try {
                u = new URL(base);
            } catch (MalformedURLException impossible) {
                throw new IllegalStateException(impossible);
            }
        }
        this.relay = base;
        this.relayUrl = u;
        this.crypto = new RelayCrypto(code);
        this.code = Pairing.normalize(code);
        this.handler = handler;
        this.ssl = sslOrNull;
        String n = Pairing.normalize(code);
        this.brokerUrls = Pairing.isShort(n) && brokerUrls != null ? brokerUrls.clone() : new String[0];
    }

    static String normalizeRelay(String r) {
        if (r == null || r.trim().isEmpty()) return Pairing.DEFAULT_RELAY;
        r = Pairing.stripSlashes(r.trim());
        if (!r.matches("(?i)^https?://.+")) r = "https://" + r;
        return r;
    }

    public String topic() {
        return crypto.topic();
    }

    private static final class Slot {
        final String code;
        final RelayCrypto crypto;

        Slot(String code) {
            this.code = code;
            this.crypto = new RelayCrypto(code);
        }
    }

    /**
     * Line mode (4.9+): the personal codes this TV answers besides its TV code (index = slot; null or "" = none). Each
     * must belong to this TV code (same topic); others are ignored. Thread-safe; replaces the whole ring.
     */
    public void setSlotCodes(String[] codes) {
        Slot[] old = ring;
        Slot[] next = new Slot[codes == null ? 0 : codes.length];
        for (int i = 0; i < next.length; i++) {
            String c = Pairing.normalize(codes[i]);
            if (c == null || !Pairing.isSlot(c) || code == null || !c.startsWith(code)) continue;
            next[i] = i < old.length && old[i] != null && old[i].code.equals(c) ? old[i] : new Slot(c);
        }
        ring = next;
    }

    /** The personal codes in the ring (for tests). */
    String[] slotCodes() {
        Slot[] r = ring;
        String[] out = new String[r.length];
        for (int i = 0; i < r.length; i++) out[i] = r[i] == null ? null : r[i].code;
        return out;
    }

    /** The crypto for a code of this TV (the TV code or one of its personal codes), or null. */
    private RelayCrypto cryptoFor(String c) {
        String n = Pairing.normalize(c);
        if (n == null) return null;
        if (n.equals(code)) return crypto;
        if (!Pairing.isSlot(n) || code == null || !n.startsWith(code)) return null;
        for (Slot sl : ring) if (sl != null && sl.code.equals(n)) return sl.crypto;
        return new RelayCrypto(n); // a code that just left the ring (a last "removed" push)
    }

    /** Seals a plaintext with the key of a code of this TV (TV code or personal code); null if it is not one. */
    public String sealFor(String c, String plaintext) {
        RelayCrypto rc = cryptoFor(c);
        return rc == null ? null : rc.seal(plaintext);
    }

    /** The relay base URL in use (no trailing slash). */
    public String relayUrl() {
        return relay;
    }

    public State state() {
        return state;
    }

    /** True for 4-digit codes: the MQTT brokers are used next to ntfy. */
    public boolean usesMqtt() {
        return brokerUrls.length > 0;
    }

    /**
     * Office TV 5.0 (SOS age checks): now by the ntfy server's clock when it is known (stream open/keepalive, or the
     * Date header of a code check), else the TV's own clock.
     */
    public long serverNowMs() {
        return System.currentTimeMillis() + (serverClockKnown ? serverOffsetMs : 0);
    }

    /** True once the ntfy server's clock is known (see {@link #serverNowMs}). */
    public boolean serverClockKnown() {
        return serverClockKnown;
    }

    /** MQTT brokers connected right now (0 for 10-symbol codes and while stopped). */
    public int brokersConnected() {
        MqttBrokers b = currentBrokers();
        return b == null ? 0 : b.connectedCount();
    }

    private MqttBrokers currentBrokers() {
        synchronized (lock) {
            return running ? brokers : null;
        }
    }

    // ---------------------------------------------------------------- lifecycle

    /** Starts the background reader. Safe to call repeatedly. */
    public void start() {
        synchronized (lock) {
            if (running) return;
            running = true;
            final int g = ++generation;
            synchronized (stateLock) {
                ntfyState = State.CONNECTING;
                ntfyDetail = relayUrl.getHost();
            }
            exec = Executors.newSingleThreadExecutor(r -> {
                Thread t = new Thread(r, "otv-relay-cmd-" + g);
                t.setDaemon(true);
                return t;
            });
            quick = Executors.newSingleThreadExecutor(r -> {
                Thread t = new Thread(r, "otv-relay-ping-" + g);
                t.setDaemon(true);
                return t;
            });
            fast = Executors.newSingleThreadExecutor(r -> {
                Thread t = new Thread(r, "otv-relay-fast-" + g);
                t.setDaemon(true);
                return t;
            });
            if (brokerUrls.length > 0) {
                brokers = new MqttBrokers(brokerUrls, MqttBrokers.TOPIC_PREFIX + topic(), ssl != null ? ssl
                        : HttpsURLConnection.getDefaultSSLSocketFactory(), new MqttBrokers.Listener() {
                    @Override
                    public void onMessage(String text, String brokerUrl) {
                        onMqttMessage(g, text);
                    }

                    @Override
                    public void onChange(int connected, int total) {
                        refreshState(g);
                    }
                });
                brokers.backoffUnitMs = mqttBackoffUnitMs;
                brokers.pingMs = mqttPingMs;
                brokers.pongTimeoutMs = mqttPongTimeoutMs;
                brokers.start();
            }
            reader = new Thread(() -> readLoop(g), "otv-relay-read-" + g);
            reader.setDaemon(true);
            reader.start();
            lastReader = reader;
        }
    }

    /** Stops reading and drops queued commands. Returns at once; the stream is closed on a helper thread. */
    public void stop() {
        stopAfter(null, false);
    }

    /**
     * Like {@link #stop}, but these already sealed envelopes (last pushes, e.g. "removed" to every laptop in the line
     * before the TV code changes) still go out first, on a helper thread, to every connected broker (and over ntfy when
     * none is connected and ntfyIfNoBroker). Commands are no longer handled from the moment this is called.
     */
    public void stopAfter(final List<String> lastEnvelopes, final boolean ntfyIfNoBroker) {
        HttpURLConnection conn;
        TrackingFactory socks;
        ExecutorService ex, q, f;
        MqttBrokers b;
        int g;
        synchronized (lock) {
            if (!running) return;
            running = false;
            g = ++generation;
            conn = streamConn;
            socks = streamSockets;
            streamConn = null;
            streamSockets = null;
            ex = exec;
            exec = null;
            q = quick;
            quick = null;
            f = fast;
            fast = null;
            reader = null;
            b = brokers;
            brokers = null;
            lock.notifyAll();
        }
        if (ex != null) ex.shutdownNow();
        if (q != null) q.shutdownNow();
        if (f != null) f.shutdownNow();
        if (lastEnvelopes != null && !lastEnvelopes.isEmpty()) {
            final MqttBrokers last = b;
            final boolean ntfyUp = streamOpen && ntfyState == State.CONNECTED;
            Thread t = new Thread(() -> {
                for (String env : lastEnvelopes) {
                    int n = last == null ? 0 : last.publish(env);
                    if (n == 0 && ntfyIfNoBroker && ntfyUp) {
                        try {
                            post(relay + "/" + topic() + "?firebase=no&cache=no", env);
                        } catch (IOException | RuntimeException ignored) {
                        }
                    }
                }
                if (last != null) last.stop();
            }, "otv-relay-last");
            t.setDaemon(true);
            t.start();
            b = null;
        }
        if (b != null) b.stop();
        closeAsync(conn, socks);
        streamOpen = false;
        setState(g, State.STOPPED, null);
    }

    /** For tests: the most recently started reader thread (kept after stop). */
    Thread readerThread() {
        synchronized (lock) {
            return lastReader;
        }
    }

    private boolean alive(int g) {
        return running && generation == g;
    }

    private void sleep(int g, long ms) {
        long end = System.currentTimeMillis() + ms;
        synchronized (lock) {
            while (alive(g)) {
                long left = end - System.currentTimeMillis();
                if (left <= 0) return;
                try {
                    lock.wait(left);
                } catch (InterruptedException e) {
                    return;
                }
            }
        }
    }

    /** Sets the ntfy stream's state; the reported state also counts the MQTT brokers (4-digit codes). */
    private void setState(int g, State s, String detail) {
        synchronized (stateLock) {
            if (g != generation) return;
            ntfyState = s;
            ntfyDetail = detail;
            emitState();
        }
    }

    /** A broker connected or disconnected. */
    private void refreshState(int g) {
        synchronized (stateLock) {
            if (g != generation) return;
            emitState();
        }
    }

    /** Reports ntfy's state as is (10-symbol codes), or combined with the brokers. Holds stateLock. */
    private void emitState() {
        State s = ntfyState;
        String detail = ntfyDetail;
        MqttBrokers b = currentBrokers();
        if (b != null && s != State.STOPPED) {
            int n = b.connectedCount();
            String mq = n + " of " + b.size() + " brokers";
            String host = relayUrl.getHost();
            if (s == State.CONNECTED) {
                detail = host + " + " + mq;
            } else if (s == State.CONNECTING) {
                detail = mq + ", connecting to " + host;
            } else {
                detail = mq + ". " + (detail == null ? host + " offline." : detail);
            }
            if (n > 0) s = State.CONNECTED;
        }
        if (s == state && (detail == null ? stateDetail == null : detail.equals(stateDetail))) return;
        state = s;
        stateDetail = detail;
        try {
            handler.onState(s, detail);
        } catch (Throwable ignored) {
            // UI callbacks must never break the client.
        }
    }

    // ---------------------------------------------------------------- reader

    private void readLoop(int g) {
        int failures = 0;
        while (alive(g)) {
            long[] opened = {0};
            boolean limited = false;
            String why;
            try {
                setState(g, State.CONNECTING, relayUrl.getHost());
                stream(g, opened);
                why = "The relay closed the connection.";
            } catch (RateLimitedException e) {
                limited = true;
                why = relayUrl.getHost() + " rate limit reached (HTTP 429).";
            } catch (Throwable t) {
                why = describe(t);
            } finally {
                streamOpen = false;
                clearStream(g);
            }
            if (!alive(g)) break;

            boolean stable = opened[0] > 0 && System.currentTimeMillis() - opened[0] >= stableStreamMs;
            failures = stable ? 1 : failures + 1;
            long wait = BACKOFF_S[Math.min(failures, BACKOFF_S.length) - 1] * backoffUnitMs;
            if (limited) {
                rateFailures = Math.min(rateFailures + 1, 5);
                wait = Math.max(wait, rateLimitMinMs * rateFailures);
                setState(g, State.RATE_LIMITED, why + " Retrying in " + seconds(wait) + ".");
            } else if (stable) {
                setState(g, State.CONNECTING, relayUrl.getHost());
            } else {
                setState(g, State.OFFLINE, why + " Retrying in " + seconds(wait) + ".");
            }
            sleep(g, wait);
        }
    }

    private static String seconds(long ms) {
        return Math.max(1, (ms + 500) / 1000) + " sec";
    }

    private void clearStream(int g) {
        synchronized (lock) {
            if (generation == g) {
                streamConn = null;
                streamSockets = null;
            }
        }
    }

    private void stream(int g, long[] opened) throws IOException {
        connects.incrementAndGet();
        URL url = new URL(relay + "/" + topic() + "/json" + sinceParam());
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        // A private socket factory per stream: sockets can be closed from stop(), and are never pooled.
        TrackingFactory tf = new TrackingFactory(ssl != null ? ssl : HttpsURLConnection.getDefaultSSLSocketFactory());
        if (c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(tf);
        c.setConnectTimeout(connectTimeoutMs);
        c.setReadTimeout(readTimeoutMs);
        c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding", "identity");
        c.setRequestProperty("User-Agent", UA);
        synchronized (lock) {
            if (!alive(g)) return;
            streamConn = c;
            streamSockets = tf;
        }
        try {
            int code = c.getResponseCode();
            if (code == 429) throw new RateLimitedException();
            if (code != 200) throw new HttpStatusException(code);
            LineReader in = new LineReader(c.getInputStream(), MAX_LINE);
            String line;
            while (alive(g) && (line = in.readLine()) != null) {
                if (line.isEmpty()) continue;
                try {
                    handleLine(g, line, opened);
                } catch (Throwable t) {
                    // One bad line must not end the stream.
                }
            }
        } finally {
            try {
                c.disconnect();
            } catch (Throwable ignored) {
            }
        }
    }

    private String sinceParam() {
        String id = lastId;
        if (id != null) return "?since=" + Pairing.encode(id);
        long t = lastServerTime;
        return t > 0 ? "?since=" + (t - 1) : "";
    }

    private void handleLine(int g, String line, long[] opened) {
        JSONObject ev;
        try {
            ev = new JSONObject(line);
        } catch (Exception e) {
            return;
        }
        String event = ev.optString("event", "");
        long time = ev.optLong("time", 0);
        long now = System.currentTimeMillis();
        if (time > 0) lastServerTime = time;
        if (time > 0 && ("open".equals(event) || "keepalive".equals(event))) {
            serverOffsetMs = time * 1000L - now;
            serverClockKnown = true;
        }
        if ("open".equals(event)) {
            opened[0] = System.currentTimeMillis();
            streamOpen = true;
            rateFailures = 0;
            setState(g, State.CONNECTED, relayUrl.getHost());
            return;
        }
        if (!"message".equals(event)) return;

        String eventId = ev.optString("id", "");
        int[] slot = {-1};
        JSONObject msg = decode(ev.optString("message", ""), slot);
        String dir = msg == null ? "" : msg.optString("dir", "");
        // Our own acks, pushes (t2l, 4.9+) and probes are sent with cache=no, so their ids are useless for ?since=.
        if (!"t2c".equals(dir) && !"t2l".equals(dir) && !isProbe(msg) && !eventId.isEmpty() && eventId.length() <= 64) {
            lastId = eventId;
        }
        if (msg == null || msg.optInt("v", 0) != 1) return;
        if ("t2c".equals(dir)) {
            onAck(msg, "ntfy");
            return;
        }
        if (!"c2t".equals(dir)) return;

        String id = msg.optString("id", "");
        String cmd = msg.optString("cmd", "");
        if (id.isEmpty() || id.length() > 64 || cmd.isEmpty()) return;
        if (!isFresh(msg.optLong("ts", 0), time, now)) return;
        // Also drop commands the relay received more than 300 s ago (backlog after a long outage).
        if (time > 0 && serverClockKnown && now + serverOffsetMs - time * 1000L > FRESH_WINDOW_MS + 1000) return;
        if (!markSeen(id)) return;
        JSONObject args = msg.optJSONObject("args");
        accepted.incrementAndGet();
        ranCommand(id);
        submit(g, id, cmd, args != null ? args : new JSONObject(), origin(slot[0], false));
    }

    /**
     * An envelope from an MQTT broker (4-digit codes). There is no server time: the command must be within 300 s
     * of the ntfy server's clock when that is known, otherwise only the id check applies. The same message from
     * several brokers and ntfy is handled once (the seen ids are shared).
     */
    private void onMqttMessage(int g, String envelope) {
        if (!alive(g) || envelope == null || !envelope.startsWith(RelayCrypto.PREFIX)) return;
        int[] slot = {-1};
        JSONObject msg = decode(envelope, slot);
        if (msg == null || msg.optInt("v", 0) != 1) return;
        String dir = msg.optString("dir", "");
        if ("t2c".equals(dir)) {
            onAck(msg, "mqtt");
            return;
        }
        if (!"c2t".equals(dir)) return;
        String id = msg.optString("id", "");
        String cmd = msg.optString("cmd", "");
        if (id.isEmpty() || id.length() > 64 || cmd.isEmpty()) return;
        long ts = msg.optLong("ts", 0);
        if (ts <= 0) return;
        // A "ping" is answered even when its time is off: it changes nothing, and another TV's check must reach this TV
        // although that TV's clock is wrong (MQTT keeps no history, so this is never an old copy).
        if (serverClockKnown && !isFresh(ts, 0, System.currentTimeMillis() + serverOffsetMs) && !"ping".equals(cmd)) return;
        if (!markSeen(id)) return;
        JSONObject args = msg.optJSONObject("args");
        accepted.incrementAndGet();
        acceptedMqtt.incrementAndGet();
        ranCommand(id);
        submit(g, id, cmd, args != null ? args : new JSONObject(), origin(slot[0], true));
    }

    // ---------------------------------------------------------------- another TV on this code (passive)

    /** This TV accepted command id: an ack from another TV for it means two TVs have this code. */
    private void ranCommand(String id) {
        boolean other;
        synchronized (ran) {
            ran.put(id, Boolean.TRUE);
            other = othersAcked.remove(id) != null;
        }
        if (other) conflict(id, "another TV answered command " + id + " first");
    }

    /**
     * A t2c ack on this topic: an answer to one of this TV's probes, an echo of this TV's own ack, or another TV's
     * ack. Another TV's ack for a command this TV ran (or runs a moment later) means both have this code.
     */
    private void onAck(JSONObject ack, String via) {
        probeAnswered(ack);
        String re = ack.optString("re", "");
        String id = ack.optString("id", "");
        if (re.isEmpty() || id.isEmpty() || isProbeId(re)) return;
        boolean ours;
        synchronized (ran) {
            if (ownAcks.containsKey(id)) return;
            ours = ran.containsKey(re);
            if (!ours) othersAcked.put(re, Boolean.TRUE);
        }
        if (ours) conflict(re, "another TV answered command " + re + " (" + via + ")");
    }

    private void conflict(String re, String why) {
        synchronized (ran) {
            if (conflicts.put(re, Boolean.TRUE) != null) return;
        }
        conflictsSeen.incrementAndGet();
        try {
            handler.onConflict(why);
        } catch (Throwable ignored) {
            // App callbacks must never break the client.
        }
    }

    /** Opens an envelope with the TV code's key, then the personal codes' keys; slot[0] = the key's slot (-1 = TV code). */
    private JSONObject decode(String body, int[] slot) {
        String plain = crypto.open(body);
        slot[0] = -1;
        if (plain == null && body != null && body.startsWith(RelayCrypto.PREFIX)) {
            Slot[] r = ring;
            for (int i = 0; i < r.length && plain == null; i++) {
                if (r[i] == null) continue;
                plain = r[i].crypto.open(body);
                if (plain != null) slot[0] = i;
            }
        }
        if (plain == null) return null;
        try {
            return new JSONObject(plain);
        } catch (Exception e) {
            return null;
        }
    }

    private boolean markSeen(String id) {
        synchronized (seen) {
            if (seen.containsKey(id)) return false;
            seen.put(id, Boolean.TRUE);
            return true;
        }
    }

    /** PROTOCOL.md section 4: |ts/1000 - serverTime| <= 300 s, or against the local clock when serverTime is 0. */
    public static boolean isFresh(long tsMillis, long serverTimeSecOrZero, long nowMillis) {
        if (tsMillis <= 0) return false;
        long ref = serverTimeSecOrZero > 0 ? serverTimeSecOrZero * 1000L : nowMillis;
        long d = tsMillis - ref;
        return d <= FRESH_WINDOW_MS && d >= -FRESH_WINDOW_MS;
    }

    // ---------------------------------------------------------------- commands and acks

    private Origin origin(int slot, boolean viaMqtt) {
        Slot[] r = ring;
        String c = slot >= 0 && slot < r.length && r[slot] != null ? r[slot].code : code;
        return new Origin(slot >= 0 && c != null && !c.equals(code) ? slot : -1, c, viaMqtt);
    }

    /** Lanes: "cast" (may block for seconds) on its own thread, "ping" on its own, every other command on the fast lane. */
    private void submit(final int g, final String id, final String cmd, final JSONObject args, final Origin from) {
        ExecutorService ex;
        synchronized (lock) {
            ex = !alive(g) ? null : "ping".equals(cmd) ? quick : "cast".equals(cmd) ? exec : fast;
        }
        if (ex == null) return;
        try {
            ex.execute(() -> runCommand(g, id, cmd, args, from));
        } catch (RejectedExecutionException ignored) {
            // Stopped meanwhile.
        }
    }

    /** Runs a command; the ack goes back the way the command came (MQTT: every connected broker, else ntfy). */
    private void runCommand(int g, String id, String cmd, JSONObject args, Origin from) {
        boolean viaMqtt = from.viaMqtt;
        try {
            JSONObject result;
            try {
                result = handler instanceof SlotHandler ? ((SlotHandler) handler).onCommand(cmd, args, from)
                        : handler.onCommand(cmd, args);
            } catch (Throwable t) {
                result = result(false, "Something went wrong on the TV: " + t);
            }
            if (result == null) result = result(false, "The TV did not respond.");
            if (!alive(g)) return;
            String ackId = newId();
            synchronized (ran) {
                ownAcks.put(ackId, Boolean.TRUE); // before it goes out: the brokers echo it back at once
            }
            RelayCrypto rc = from.personal() ? cryptoFor(from.code) : crypto;
            if (rc == null) rc = crypto;
            for (String env : buildAcks(rc, id, result, System.currentTimeMillis(), ackId)) {
                if (!alive(g)) return;
                if (viaMqtt && publishMqtt(g, env) > 0) continue;
                postAck(g, env);
            }
        } catch (Throwable ignored) {
            // Never let one command kill the executor thread.
        }
    }

    /**
     * Office TV 4.9+: a push from the TV to one laptop (dir "t2l", PROTOCOL.md section 11), sealed with that laptop's
     * personal code (or the TV code). Goes to every connected broker; over ntfy (cache=no) per ntfyPolicy
     * ({@link #NTFY_NEVER}, {@link #NTFY_IF_NO_BROKER}, {@link #NTFY_ALSO}). Blocks on the network (call it off the main
     * thread). Returns the number of transports it went to (0 = not sent).
     */
    public int push(String toCode, JSONObject body, int ntfyPolicy) {
        int g;
        synchronized (lock) {
            if (!running) return 0;
            g = generation;
        }
        String env = sealPush(toCode, body);
        if (env == null) return 0;
        int n = publishMqtt(g, env);
        boolean ntfy = ntfyPolicy == NTFY_ALSO || (ntfyPolicy == NTFY_IF_NO_BROKER && n == 0);
        if (ntfy && ntfyState != State.RATE_LIMITED && postAck(g, env)) n++;
        pushes.incrementAndGet();
        return n;
    }

    /**
     * The envelope of a t2l push: body (ticket, q, ...) plus v, dir "t2l", a new id and ts (by the ntfy server's clock
     * when known, so a TV with a wrong clock is still fresh for the laptop), sealed with toCode's key. Null if toCode
     * is not a code of this TV or the envelope would be too big.
     */
    public String sealPush(String toCode, JSONObject body) {
        try {
            JSONObject o = new JSONObject();
            o.put("v", 1);
            o.put("dir", "t2l");
            o.put("id", newId());
            o.put("ts", System.currentTimeMillis() + (serverClockKnown ? serverOffsetMs : 0));
            java.util.Iterator<String> it = body.keys();
            while (it.hasNext()) {
                String k = it.next();
                if (!o.has(k)) o.put(k, body.get(k));
            }
            String plain = o.toString();
            if (RelayCrypto.envelopeLength(plain.getBytes(Pairing.UTF8).length) >= MAX_ENVELOPE) return null;
            return sealFor(toCode, plain);
        } catch (JSONException e) {
            return null;
        }
    }

    /** The ntfy message id the next subscription resumes from (for tests). */
    String lastIdForTest() {
        return lastId;
    }

    /** Pushes sent (for tests). */
    final AtomicInteger pushes = new AtomicInteger();

    /** Publishes to every connected broker of generation g; returns how many it went to. */
    private int publishMqtt(int g, String envelope) {
        MqttBrokers b;
        synchronized (lock) {
            b = alive(g) ? brokers : null;
        }
        return b == null ? 0 : b.publish(envelope);
    }

    /** Posts to ntfy (retries once). Returns true when ntfy accepted it. */
    private boolean postAck(int g, String envelope) {
        for (int attempt = 0; attempt < 2 && alive(g); attempt++) {
            try {
                int code = post(relay + "/" + topic() + "?firebase=no&cache=no", envelope);
                if (code == 429) {
                    if (ntfyState == State.CONNECTED) {
                        setState(g, State.RATE_LIMITED,
                                relayUrl.getHost() + " rate limit reached (HTTP 429). Could not send the reply.");
                    }
                    return false;
                }
                if (code >= 200 && code < 300) {
                    if (ntfyState == State.RATE_LIMITED && streamOpen) setState(g, State.CONNECTED, relayUrl.getHost());
                    return true;
                }
                if (code < 500) return false;
            } catch (IOException e) {
                // Retry once below.
            }
            sleep(g, backoffUnitMs);
        }
        return false;
    }

    // ---------------------------------------------------------------- probe

    /**
     * Does another TV use this code right now? Like {@link #probe}(timeoutMs, true): true only when another TV
     * answered.
     */
    public boolean probeForOtherTv(long timeoutMs) {
        return probe(timeoutMs, true) == Probe.TAKEN;
    }

    /**
     * Does another TV use this code right now? Publishes a c2t "ping" with a fresh id on this TV's own topic and waits
     * up to answerMs for an ack of that id. This TV never answers its own ping (its id is marked as seen first), so any
     * ack comes from another TV: {@link Probe#TAKEN}.
     * <p>
     * The ping goes to every connected broker, after waiting up to probeBrokersMs (5 s) for a second one (a TV
     * that holds the code may be connected to other brokers than this one). ntfyToo: over ntfy when no broker is up
     * (the first check after a start or a new code; ntfy's daily quota is shared by the whole office, so regular checks
     * never use it). Without the ntfy server's clock, its Date header is read first (no quota), so a TV with a wrong
     * clock still sends a time that other TVs accept.
     * <p>
     * {@link Probe#UNKNOWN} when the ping could not go out (nothing connected, ntfy refused it), when stopped meanwhile
     * and when interrupted: not "free", check again soon. Blocks for up to about probeBrokersMs + answerMs: call it
     * from a worker thread, after {@link #start}.
     */
    public Probe probe(long answerMs, boolean ntfyToo) {
        int g;
        MqttBrokers b;
        synchronized (lock) {
            if (!running) return Probe.UNKNOWN;
            g = generation;
            b = brokers;
        }
        long start = System.currentTimeMillis();
        String id = newId();
        markSeen(id);
        synchronized (probes) {
            probes.put(id, Boolean.FALSE);
        }
        try {
            // Transports: two brokers (or all there are), or what is up after probeBrokersMs; ntfy alone (when
            // allowed) once the brokers had PROBE_GRACE_MS.
            int want = b == null ? 0 : Math.min(2, b.size());
            while (true) {
                if (!alive(g)) return Probe.UNKNOWN;
                long waited = System.currentTimeMillis() - start;
                int n = b == null ? 0 : b.connectedCount();
                if (b != null && n >= want) break;
                if (waited >= probeBrokersMs) break; // whatever is up now (nothing: see below)
                if (ntfyToo && n == 0 && streamOpen && (b == null || waited >= PROBE_GRACE_MS)) break;
                if (!waitProbe(id, 50)) return Probe.UNKNOWN;
            }
            if (!serverClockKnown) readServerClock();
            JSONObject o = new JSONObject();
            o.put("v", 1);
            o.put("dir", "c2t");
            o.put("id", id);
            // The other TV checks the time against the ntfy server's clock, so ours must not be off.
            o.put("ts", System.currentTimeMillis() + (serverClockKnown ? serverOffsetMs : 0));
            o.put("cmd", "ping");
            o.put("args", new JSONObject());
            String env = crypto.seal(o.toString());
            int mqtt = b == null ? 0 : b.publish(env);
            boolean ntfy = false;
            if (mqtt == 0 && ntfyToo && ntfyState != State.RATE_LIMITED) {
                int code;
                try {
                    code = post(relay + "/" + topic() + "?firebase=no&cache=no", env);
                } catch (IOException e) {
                    code = 0;
                }
                ntfy = code >= 200 && code < 300;
            }
            if (mqtt == 0 && !ntfy) return Probe.UNKNOWN;
            long answerBy = System.currentTimeMillis() + answerMs;
            while (alive(g)) {
                synchronized (probes) {
                    if (Boolean.TRUE.equals(probes.get(id))) return Probe.TAKEN;
                }
                long left = answerBy - System.currentTimeMillis();
                if (left <= 0) return Probe.FREE;
                if (!waitProbe(id, Math.min(100, left))) return Probe.UNKNOWN;
            }
            return Probe.UNKNOWN;
        } catch (JSONException e) {
            return Probe.UNKNOWN;
        } finally {
            synchronized (probes) {
                probes.remove(id);
            }
        }
    }

    /** The ntfy server's clock from the Date header of a HEAD of the relay's root (no topic, no quota). */
    private void readServerClock() {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(relay + "/").openConnection();
            if (ssl != null && c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(ssl);
            c.setConnectTimeout(3000);
            c.setReadTimeout(3000);
            c.setUseCaches(false);
            c.setRequestMethod("HEAD");
            c.setRequestProperty("User-Agent", UA);
            c.getResponseCode();
            long date = c.getHeaderFieldDate("Date", 0);
            // The stream's own open/keepalive time wins if it came meanwhile (it is more precise).
            if (date > 0 && !serverClockKnown) {
                serverOffsetMs = date + 500 - System.currentTimeMillis(); // Date has whole seconds
                serverClockKnown = true;
            }
        } catch (IOException | RuntimeException ignored) {
            // No clock: the ping goes with the TV's own time.
        } finally {
            if (c != null) {
                try {
                    c.disconnect();
                } catch (Throwable ignored) {
                }
            }
        }
    }

    /** Waits up to ms for a probe answer; false if the thread was interrupted. */
    private boolean waitProbe(String id, long ms) {
        synchronized (probes) {
            if (ms <= 0 || Boolean.TRUE.equals(probes.get(id))) return true;
            try {
                probes.wait(ms);
                return true;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
    }

    private boolean isProbe(JSONObject msg) {
        return msg != null && isProbeId(msg.optString("id", ""));
    }

    private boolean isProbeId(String id) {
        synchronized (probes) {
            return probes.containsKey(id);
        }
    }

    /** A t2c ack: if it answers one of our probes, another TV has this code. */
    private void probeAnswered(JSONObject ack) {
        String re = ack.optString("re", "");
        if (re.isEmpty()) return;
        synchronized (probes) {
            if (!probes.containsKey(re)) return;
            probes.put(re, Boolean.TRUE);
            probes.notifyAll();
        }
    }

    private int post(String url, String body) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        if (ssl != null && c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(ssl);
        c.setConnectTimeout(connectTimeoutMs);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setDoOutput(true);
        c.setRequestMethod("POST");
        c.setRequestProperty("Content-Type", "text/plain");
        c.setRequestProperty("User-Agent", UA);
        byte[] b = body.getBytes(Pairing.UTF8);
        c.setFixedLengthStreamingMode(b.length);
        OutputStream out = c.getOutputStream();
        try {
            out.write(b);
        } finally {
            out.close();
        }
        int code = c.getResponseCode();
        InputStream in = null;
        try {
            in = code < 400 ? c.getInputStream() : c.getErrorStream();
            if (in != null) {
                byte[] buf = new byte[1024];
                while (in.read(buf) > 0) { /* drain so the connection can be reused */ }
            }
        } catch (IOException ignored) {
        } finally {
            closeQuietly(in);
        }
        return code;
    }

    static JSONObject result(boolean ok, String msg) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", ok);
            o.put("msg", msg);
        } catch (JSONException ignored) {
        }
        return o;
    }

    /**
     * Builds the encrypted ack for a handler result: one envelope shorter than MAX_ENVELOPE. An oversized
     * result keeps ok, drops data, then trims msg (acks in Office TV 3.0 are small; this is a safety net).
     * Returns a list so the protocol's part/parts can grow again without changing callers.
     */
    static List<String> buildAcks(RelayCrypto crypto, String re, JSONObject result, long now) {
        return buildAcks(crypto, re, result, now, newId());
    }

    /** ackId: the ack's own id (the client remembers it, to tell its own acks from another TV's). */
    static List<String> buildAcks(RelayCrypto crypto, String re, JSONObject result, long now, String ackId) {
        boolean ok = result.optBoolean("ok", false);
        String msg = result.isNull("msg") ? "" : result.optString("msg", "");
        JSONObject data = result.optJSONObject("data");
        if (data == null) data = new JSONObject();
        try {
            JSONObject one = ack(re, now, ok, msg, data, ackId);
            if (envLength(one) < MAX_ENVELOPE) return Collections.singletonList(crypto.seal(one.toString()));
            return Collections.singletonList(crypto.seal(shrink(re, now, ok, msg, ackId).toString()));
        } catch (JSONException e) {
            return Collections.singletonList(crypto.seal(result(ok, msg).toString()));
        }
    }

    private static JSONObject ack(String re, long now, boolean ok, String msg, JSONObject data, String ackId)
            throws JSONException {
        JSONObject o = new JSONObject();
        o.put("v", 1);
        o.put("dir", "t2c");
        o.put("id", ackId);
        o.put("re", re);
        o.put("ts", now);
        o.put("ok", ok);
        o.put("msg", msg);
        o.put("data", data);
        o.put("part", 0);
        o.put("parts", 1);
        return o;
    }

    private static int envLength(JSONObject o) {
        return RelayCrypto.envelopeLength(o.toString().getBytes(Pairing.UTF8).length);
    }

    /** Oversized ack: drop data, then trim msg until the envelope fits. */
    private static JSONObject shrink(String re, long now, boolean ok, String msg, String ackId) throws JSONException {
        for (int n = msg.length(); ; n = n * 3 / 4) {
            JSONObject o = ack(re, now, ok, cut(msg, n), new JSONObject(), ackId);
            if (envLength(o) < MAX_ENVELOPE || n == 0) return o;
        }
    }

    /** First n chars of s plus an ellipsis (s itself if it is not longer than n). */
    private static String cut(String s, int n) {
        if (n >= s.length()) return s;
        if (n > 0 && Character.isHighSurrogate(s.charAt(n - 1))) n--;
        return n <= 0 ? "" : s.substring(0, n) + "\u2026";
    }

    static String newId() {
        char[] c = new char[12];
        for (int i = 0; i < c.length; i++) c[i] = ID_CHARS.charAt(RNG.nextInt(ID_CHARS.length()));
        return new String(c);
    }

    // ---------------------------------------------------------------- helpers

    private String describe(Throwable t) {
        String host = relayUrl.getHost();
        if (t instanceof HttpStatusException) return "The relay returned HTTP " + ((HttpStatusException) t).code + ".";
        if (t instanceof UnknownHostException) return "No internet connection (" + host + " not found).";
        if (t instanceof SocketTimeoutException) return "The relay did not respond (timeout).";
        if (t instanceof ConnectException) return "Could not connect to the relay (" + host + ").";
        if (t instanceof SSLException) {
            return "Secure connection failed (" + t.getClass().getSimpleName() + "). Check the TV's date and time.";
        }
        return "Lost connection to the relay (" + t.getClass().getSimpleName() + ").";
    }

    private static void closeAsync(final HttpURLConnection c, final TrackingFactory f) {
        if (c == null && f == null) return;
        Thread t = new Thread(() -> {
            if (f != null) f.closeAll();
            if (c != null) {
                try {
                    c.disconnect();
                } catch (Throwable ignored) {
                }
            }
        }, "otv-relay-close");
        t.setDaemon(true);
        t.start();
    }

    static void closeQuietly(Closeable c) {
        if (c == null) return;
        try {
            c.close();
        } catch (Throwable ignored) {
        }
    }

    private static void closeQuietly(Socket s) {
        if (s == null) return;
        try {
            s.close();
        } catch (Throwable ignored) {
        }
    }

    private static final class RateLimitedException extends IOException {
        private static final long serialVersionUID = 1L;

        RateLimitedException() {
            super("HTTP 429");
        }
    }

    private static final class HttpStatusException extends IOException {
        private static final long serialVersionUID = 1L;
        final int code;

        HttpStatusException(int code) {
            super("HTTP " + code);
            this.code = code;
        }
    }

    /** Reads '\n'-terminated UTF-8 lines; lines longer than max are returned as "" (ignored). */
    static final class LineReader {
        private final InputStream in;
        private final int max;
        private final byte[] buf = new byte[8192];
        private int pos;
        private int lim;
        private final ByteArrayOutputStream line = new ByteArrayOutputStream(512);

        LineReader(InputStream in, int max) {
            this.in = in;
            this.max = max;
        }

        String readLine() throws IOException {
            line.reset();
            boolean any = false;
            boolean overflow = false;
            while (true) {
                if (pos >= lim) {
                    int n = in.read(buf);
                    if (n < 0) {
                        if (!any) return null;
                        break;
                    }
                    pos = 0;
                    lim = n;
                    continue;
                }
                byte b = buf[pos++];
                any = true;
                if (b == '\n') break;
                if (b == '\r') continue;
                if (line.size() < max) line.write(b);
                else overflow = true;
            }
            if (overflow) return "";
            try {
                return line.toString("UTF-8");
            } catch (java.io.UnsupportedEncodingException e) {
                return "";
            }
        }
    }

    /** Wraps an SSLSocketFactory and remembers its sockets so stop() can close a blocked stream at once. */
    static final class TrackingFactory extends SSLSocketFactory {
        private final SSLSocketFactory d;
        private final List<Socket> raw = new ArrayList<>();
        private final List<Socket> tls = new ArrayList<>();
        private boolean closed;

        TrackingFactory(SSLSocketFactory delegate) {
            d = delegate;
        }

        private Socket track(Socket rawSocket, Socket s) throws IOException {
            synchronized (this) {
                if (!closed) {
                    if (rawSocket != null) raw.add(rawSocket);
                    tls.add(s);
                    return s;
                }
            }
            closeQuietly(s);
            throw new SocketException("Relay client stopped");
        }

        void closeAll() {
            List<Socket> all = new ArrayList<>();
            synchronized (this) {
                closed = true;
                all.addAll(raw);
                all.addAll(tls);
                raw.clear();
                tls.clear();
            }
            // Raw sockets first: that wakes up a blocked TLS read even if the TLS close would wait for it.
            for (Socket s : all) closeQuietly(s);
        }

        @Override
        public String[] getDefaultCipherSuites() {
            return d.getDefaultCipherSuites();
        }

        @Override
        public String[] getSupportedCipherSuites() {
            return d.getSupportedCipherSuites();
        }

        @Override
        public Socket createSocket() throws IOException {
            return track(null, d.createSocket());
        }

        @Override
        public Socket createSocket(Socket s, String host, int port, boolean autoClose) throws IOException {
            return track(s, d.createSocket(s, host, port, autoClose));
        }

        @Override
        public Socket createSocket(String host, int port) throws IOException {
            return track(null, d.createSocket(host, port));
        }

        @Override
        public Socket createSocket(String host, int port, InetAddress local, int localPort) throws IOException {
            return track(null, d.createSocket(host, port, local, localPort));
        }

        @Override
        public Socket createSocket(InetAddress host, int port) throws IOException {
            return track(null, d.createSocket(host, port));
        }

        @Override
        public Socket createSocket(InetAddress host, int port, InetAddress local, int localPort) throws IOException {
            return track(null, d.createSocket(host, port, local, localPort));
        }
    }
}
