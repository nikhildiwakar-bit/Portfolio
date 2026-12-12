package com.nikhil.officetv;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Debug builds only (src/debug; release builds get the no-op version in src/release).
 *
 * <p>For the emulator smoke test (tv-app/ci/smoke.sh): logs "OTV_TEST ..." lines and serves a tiny JSON API
 * on 127.0.0.1 only (reach it with "adb forward"), protected by a random token that is printed in the log:
 * <pre>
 *   OTV_TEST port=8080 token=&lt;hex&gt; code=&lt;pairing code&gt;   (logged again whenever the code changes)
 *   GET  /api/status   (header X-Token)      status object + relay state + cast state
 *   GET  /api/report                         the Problem report text and its QR code text (Office TV 4.9)
 *   POST /api/cmd      {"cmd":..,"args":{}}  runs a command exactly like one that came through the relay
 *   POST /api/mode?line=1                    line mode on (1) or off (0) (Office TV 4.9+, "Many laptops")
 *   POST /api/approve?every=1               Office TV 5.3: "Ask before showing a laptop" on (1) or off (0)
 *   POST /api/approval?allow=1              answers the question on screen (cast page or phone mirror): Allow (1) or
 *                                            Don't allow (0)
 *   POST /api/tone?ms=8000                   plays a 440 Hz test tone (USAGE_MEDIA) for that long (ms=0 stops
 *                                            it), for the phone sound test (tv-app/ci/phone-smoke.sh)
 *   POST /api/other-tv-apps                  does what the home screen's "Other TV apps" button does
 *   POST /api/sos?key=<b64>&retained=0|1     Office TV 5.0: body = a signed SOS message, handled as if it came from
 *                                            the SOS topic; key (optional) = a test public key (X.509, base64url) that
 *                                            this debug build trusts from now on next to the school's key
 * </pre>
 */
final class DebugHooks {
    private static final String TAG = "OfficeTV";
    private static final int FIRST_PORT = 8080;
    private static final int LAST_PORT = 8090;
    private static final int MAX_HEAD = 16 * 1024;
    private static final int MAX_BODY = 64 * 1024;
    private static final int TONE_RATE = 48000;
    private static final int TONE_HZ = 440;
    private static final int TONE_AMPLITUDE = 12000;
    private static final int TONE_MAX_MS = 30000;

    private static ServerSocket server;
    private static String token;
    private static int port;
    private static volatile Context app;
    /** Bumped by every tone request: a new tone ends the one playing. */
    private static final AtomicInteger toneGen = new AtomicInteger();

    private DebugHooks() {}

    /** Starts the loopback API (idempotent) and logs the OTV_TEST line the smoke test waits for. */
    static synchronized void start(Context c) {
        app = c.getApplicationContext() != null ? c.getApplicationContext() : c;
        if (server != null && !server.isClosed()) return;
        if (token == null) token = randomHex(8);
        IOException last = null;
        for (int p = FIRST_PORT; p <= LAST_PORT; p++) {
            ServerSocket s = null;
            try {
                s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), p), 8);
                server = s;
                port = p;
                break;
            } catch (IOException e) {
                last = e;
                closeQuietly(s);
            }
        }
        if (server == null) {
            Log.e(TAG, "OTV_TEST server failed: " + last);
            return;
        }
        final ServerSocket s = server;
        Thread t = new Thread(() -> acceptLoop(s), "otv-debug-api");
        t.setDaemon(true);
        t.start();
        Log.i(TAG, "OTV_TEST port=" + port + " token=" + token + " code=" + Prefs.pairCode(app));
        // Phone mirroring secret, so tv-app/ci/phone-smoke.sh can build the QR link (debug builds only).
        Log.i(TAG, "OTV_TEST phonekey=" + com.nikhil.officetv.mirror.MirrorProtocol.base64UrlEncode(Prefs.phoneSecret(app)));
    }

    static synchronized void stop() {
        closeQuietly(server);
        server = null;
    }

    /** One "OTV_TEST <what>" log line (relay state, cast screen, accessibility). */
    static void event(String what) {
        Log.i(TAG, "OTV_TEST " + what);
    }

    /**
     * The TV code changed (why: button, taken, after-meeting): logs "OTV_TEST code=&lt;code&gt; reason=&lt;why&gt;" and,
     * once the test API runs, the port line again with the new code, so the last "OTV_TEST port=" line always has
     * the current code (GET /api/status "code" has it too).
     */
    static synchronized void codeChanged(String code, String why) {
        Log.i(TAG, "OTV_TEST code=" + code + " reason=" + why);
        if (server != null && !server.isClosed()) {
            Log.i(TAG, "OTV_TEST port=" + port + " token=" + token + " code=" + code);
        }
    }

    private static void acceptLoop(ServerSocket s) {
        while (!s.isClosed()) {
            final Socket c;
            try {
                c = s.accept();
            } catch (IOException e) {
                return;
            }
            Thread t = new Thread(() -> handle(c), "otv-debug-req");
            t.setDaemon(true);
            t.start();
        }
    }

    private static void handle(Socket sock) {
        try {
            sock.setSoTimeout(15000);
            InputStream in = new BufferedInputStream(sock.getInputStream());
            String request = readLine(in);
            if (request == null) return;
            String[] parts = request.split(" ");
            String method = parts.length > 0 ? parts[0] : "";
            String path = parts.length > 1 ? parts[1] : "";
            String route = path.indexOf('?') >= 0 ? path.substring(0, path.indexOf('?')) : path;
            int len = 0;
            String tok = null;
            int head = request.length();
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                head += line.length();
                if (head > MAX_HEAD) break;
                int colon = line.indexOf(':');
                if (colon <= 0) continue;
                String k = line.substring(0, colon).trim().toLowerCase(Locale.US);
                String v = line.substring(colon + 1).trim();
                if (k.equals("content-length")) {
                    try {
                        len = Integer.parseInt(v);
                    } catch (NumberFormatException ignored) {
                    }
                } else if (k.equals("x-token")) {
                    tok = v;
                }
            }
            byte[] body = new byte[Math.max(0, Math.min(len, MAX_BODY))];
            int got = 0;
            while (got < body.length) {
                int n = in.read(body, got, body.length - got);
                if (n < 0) break;
                got += n;
            }
            int status;
            JSONObject out;
            if (!token.equals(tok)) {
                status = 401;
                out = Actions.result(false, "Wrong or missing X-Token.");
            } else if (method.equals("GET") && route.equals("/api/status")) {
                status = 200;
                out = status();
            } else if (method.equals("GET") && route.equals("/api/report")) {
                status = 200;
                out = report();
            } else if (method.equals("POST") && route.equals("/api/mode")) {
                status = 200;
                QueueManager.setLineMode(app, queryInt(path, "line", 0) == 1);
                out = Actions.result(true, QueueManager.lineMode(app) ? "Line mode on." : "Line mode off.");
            } else if (method.equals("POST") && route.equals("/api/approve")) {
                status = 200;
                Prefs.setApproveEvery(app, queryInt(path, "every", 1) == 1);
                out = Actions.result(true, Prefs.approveEvery(app) ? "Ask before showing: on." : "Ask before showing: off.");
            } else if (method.equals("POST") && route.equals("/api/approval")) {
                status = 200;
                boolean allow = queryInt(path, "allow", 0) == 1;
                boolean any = PhoneMirrorActivity.testAnswer(allow) | CastActivity.testAnswer(allow);
                out = Actions.result(any, any ? (allow ? "Allowed." : "Not allowed.") : "No question on screen.");
            } else if (method.equals("POST") && route.equals("/api/tone")) {
                status = 200;
                out = tone(queryInt(path, "ms", 3000));
            } else if (method.equals("POST") && route.equals("/api/other-tv-apps")) {
                // The "Other TV apps" button's own code path, for when the button cannot be tapped (scrolled away).
                status = 200;
                final Context a = app;
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> HomeScreen.leaveForTvApps(a));
                out = Actions.result(true, "Opening the TV's own apps.");
            } else if (method.equals("POST") && route.equals("/api/sos")) {
                status = 200;
                out = sos(path, new String(body, 0, got, "UTF-8"));
            } else if (method.equals("POST") && route.equals("/api/cmd")) {
                status = 200;
                JSONObject req = new JSONObject(new String(body, 0, got, "UTF-8"));
                JSONObject args = req.optJSONObject("args");
                out = new Commands(app).onCommand(req.optString("cmd", ""), args != null ? args : new JSONObject());
            } else {
                status = 404;
                out = Actions.result(false, "Not found.");
            }
            respond(sock.getOutputStream(), status, out);
        } catch (Throwable t) {
            try {
                respond(sock.getOutputStream(), 500, Actions.result(false, "Debug API error: " + t));
            } catch (Throwable ignored) {
            }
        } finally {
            closeQuietly(sock);
        }
    }

    /** Debug builds only: a public key the smoke test made (its private half stays on the CI runner). */
    private static volatile java.security.PublicKey sosTestKey;

    static java.security.PublicKey sosTestKey() {
        return sosTestKey;
    }

    /** POST /api/sos: registers the test key (if given), then hands the body to SosManager like a received message. */
    private static JSONObject sos(String path, String text) throws Exception {
        String key = queryString(path, "key");
        if (key != null && !key.isEmpty()) sosTestKey = com.nikhil.officetv.sos.SosCrypto.publicKey(key);
        if (text != null && !text.trim().isEmpty()) {
            SosManager.received(text.trim(), queryInt(path, "retained", 0) == 1, "debug-api");
        }
        SosManager.View v = SosManager.view();
        JSONObject o = Actions.result(true, "SOS message handled.");
        o.put("screen", v.screen.name());
        o.put("siren", v.siren);
        o.put("sos", SosManager.status());
        return o;
    }

    /** A string query parameter of a request path, URL-decoded, or null. */
    private static String queryString(String path, String name) {
        int q = path.indexOf('?');
        if (q < 0) return null;
        for (String kv : path.substring(q + 1).split("&")) {
            int e = kv.indexOf('=');
            if (e > 0 && kv.substring(0, e).equals(name)) {
                try {
                    return java.net.URLDecoder.decode(kv.substring(e + 1), "UTF-8");
                } catch (java.io.UnsupportedEncodingException ex) {
                    return null;
                }
            }
        }
        return null;
    }

    private static JSONObject status() throws Exception {
        JSONObject s = Commands.status(app);
        s.put("code", Prefs.pairCode(app));
        s.put("relay", RelayManager.state().name());
        String d = RelayManager.detail();
        s.put("relayDetail", d == null ? "" : d);
        s.put("castSession", CastActivity.currentSession());
        s.put("castState", CastActivity.liveState());
        s.put("castLive", CastActivity.liveBlocking());
        String lastShare = Prefs.lastShareLine(app);
        s.put("lastShare", lastShare == null ? "" : lastShare); // 5.1: "Last share: <name>, ended HH:MM (...)"
        org.json.JSONArray codes = new org.json.JSONArray();
        for (String c : QueueManager.slotCodes(app)) codes.put(c);
        s.put("lineCodes", codes); // 4.9+ line mode: the 10 personal codes (empty in single mode)
        s.put("canOpenFromBackground", Actions.canOpenFromBackground(app));
        s.put("inForeground", OfficeTvApp.inForeground());
        s.put("resumed", OfficeTvApp.resumed());
        s.put("leftOnPurpose", AutoOpen.hasLeftOnPurpose());
        SosManager.View sv = SosManager.view(); // Office TV 5.0
        s.put("sosScreen", sv.screen.name());
        s.put("sosSiren", sv.siren);
        s.put("sosResumed", SosActivity.resumed());
        s.put("sosTransport", SosManager.transport());
        return s;
    }

    /** Office TV 4.9: the Problem report as the TV screen shows it, and its QR code text (CrashLog). */
    private static JSONObject report() throws Exception {
        CrashLog.flush(2000);
        String r = CrashLog.report(app);
        JSONObject o = Actions.result(true, "Problem report.");
        o.put("report", r);
        o.put("compact", CrashLog.compact(r));
        o.put("lastProblem", CrashLog.lastProblemStatus(app));
        o.put("problems7d", CrashLog.problems7d(app));
        o.put("restartedAt", CrashLog.restartedAfterProblemAt());
        return o;
    }

    /** Starts a test tone on its own thread and answers at once (ms 0: stops the tone playing). */
    private static JSONObject tone(int ms) throws Exception {
        final int gen = toneGen.incrementAndGet();
        if (ms <= 0) return Actions.result(true, "Test tone stopped.");
        final int len = Math.max(100, Math.min(ms, TONE_MAX_MS));
        Thread t = new Thread(() -> playTone(gen, len), "otv-debug-tone");
        t.setDaemon(true);
        t.start();
        JSONObject o = Actions.result(true, "Playing a " + TONE_HZ + " Hz test tone for " + len + " ms.");
        o.put("ms", len);
        return o;
    }

    /**
     * 440 Hz sine, stereo 48 kHz 16-bit, as USAGE_MEDIA with the default capture policy, so the phone role's
     * playback capture takes it like the sound of any other app (the TV role's own player opts out of capture).
     */
    private static void playTone(int gen, int ms) {
        AudioTrack track = null;
        try {
            int chunk = TONE_RATE / 50; // frames per write (20 ms)
            int min = AudioTrack.getMinBufferSize(TONE_RATE, AudioFormat.CHANNEL_OUT_STEREO,
                    AudioFormat.ENCODING_PCM_16BIT);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
            AudioFormat format = new AudioFormat.Builder()
                    .setSampleRate(TONE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .build();
            track = new AudioTrack(attrs, format, Math.max(min, chunk * 4 * 4), AudioTrack.MODE_STREAM,
                    AudioManager.AUDIO_SESSION_ID_GENERATE);
            if (track.getState() != AudioTrack.STATE_INITIALIZED) {
                throw new IllegalStateException("AudioTrack not ready");
            }
            track.play();
            event("tone=start hz=" + TONE_HZ + " ms=" + ms);
            long total = (long) TONE_RATE * ms / 1000;
            int fade = TONE_RATE / 200; // 5 ms fade in and out, so the tone starts and ends without a click
            double step = 2 * Math.PI * TONE_HZ / TONE_RATE;
            byte[] pcm = new byte[chunk * 4];
            long i = 0;
            while (i < total && toneGen.get() == gen) {
                int n = (int) Math.min(chunk, total - i);
                for (int k = 0; k < n; k++, i++) {
                    double g = Math.min(1.0, Math.min(i, total - 1 - i) / (double) fade);
                    int v = (int) Math.round(TONE_AMPLITUDE * g * Math.sin(step * i));
                    pcm[4 * k] = pcm[4 * k + 2] = (byte) v;
                    pcm[4 * k + 1] = pcm[4 * k + 3] = (byte) (v >> 8);
                }
                for (int off = 0; off < 4 * n; ) {
                    int w = track.write(pcm, off, 4 * n - off);
                    if (w <= 0) throw new IllegalStateException("AudioTrack.write " + w);
                    off += w;
                }
            }
            // Let the buffered end play out before the track is released.
            long end = SystemClock.elapsedRealtime() + 1000;
            while (toneGen.get() == gen && track.getPlaybackHeadPosition() < total
                    && SystemClock.elapsedRealtime() < end) {
                Thread.sleep(20);
            }
            event(toneGen.get() == gen ? "tone=done ms=" + ms : "tone=replaced");
        } catch (Throwable e) {
            event("tone=error " + e);
        } finally {
            if (track != null) {
                try {
                    track.release();
                } catch (Throwable ignored) {
                }
            }
        }
    }

    /** An integer query parameter of a request path ("/api/tone?ms=8000"), or def. */
    private static int queryInt(String path, String name, int def) {
        int q = path.indexOf('?');
        if (q < 0) return def;
        for (String kv : path.substring(q + 1).split("&")) {
            int eq = kv.indexOf('=');
            if (eq > 0 && kv.substring(0, eq).equals(name)) {
                try {
                    return Integer.parseInt(kv.substring(eq + 1));
                } catch (NumberFormatException e) {
                    return def;
                }
            }
        }
        return def;
    }

    private static void respond(OutputStream os, int status, JSONObject body) throws IOException {
        byte[] b = body.toString().getBytes("UTF-8");
        String reason = status == 200 ? "OK" : status == 401 ? "Unauthorized" : status == 404 ? "Not Found" : "Error";
        String head = "HTTP/1.1 " + status + " " + reason + "\r\nContent-Type: application/json; charset=utf-8\r\n"
                + "Content-Length: " + b.length + "\r\nConnection: close\r\n\r\n";
        os.write(head.getBytes("UTF-8"));
        os.write(b);
        os.flush();
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream line = new ByteArrayOutputStream(128);
        int b;
        boolean any = false;
        while ((b = in.read()) != -1) {
            any = true;
            if (b == '\n') break;
            if (b != '\r' && line.size() < MAX_HEAD) line.write(b);
        }
        return any ? line.toString("UTF-8") : null;
    }

    private static String randomHex(int bytes) {
        byte[] r = new byte[bytes];
        new SecureRandom().nextBytes(r);
        StringBuilder b = new StringBuilder(bytes * 2);
        for (byte x : r) b.append(String.format(Locale.US, "%02x", x & 0xff));
        return b.toString();
    }

    private static void closeQuietly(java.io.Closeable c) {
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
}
