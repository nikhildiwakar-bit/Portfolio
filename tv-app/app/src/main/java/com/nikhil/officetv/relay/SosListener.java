package com.nikhil.officetv.relay;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocketFactory;

/**
 * Office TV 5.0: every TV's lightweight subscription to the school's SOS topic (PROTOCOL.md section 12). Its own
 * {@link MqttBrokers} on {@code officetv/sos/<schoolId>} (independent of the relay client, which is restarted with every
 * new TV code), so a broker's retained copy arrives at once after each (re)connect. ntfy is a fallback only: a
 * streaming subscription ({@code /json?since=12h}) while no broker has been connected for {@link #NTFY_AFTER_MS},
 * because 500 TVs behind one school IP must not use ntfy all the time (no polling, ever).
 * <p>
 * Pure Java; messages are passed on unchecked (the caller verifies the signature).
 */
public final class SosListener {
    public interface Handler {
        /**
         * A message from a broker or ntfy. retained: a stored copy (broker retain flag, or ntfy's cache);
         * serverTimeMs: ntfy's receive time, 0 from MQTT.
         */
        void onMessage(String text, boolean retained, long serverTimeMs, String via);

        /** Brokers connected, of how many, and whether the ntfy fallback stream is open. */
        void onState(int brokers, int total, boolean ntfy);
    }

    /** ntfy only after no broker has been up for this long. */
    public static final long NTFY_AFTER_MS = 60000;
    private static final long[] NTFY_BACKOFF_S = {30, 60, 120, 300};

    private final String[] brokerUrls;
    private final String mqttTopic;
    private final String ntfyBase;
    private final String ntfyTopic;
    private final SSLSocketFactory ssl;
    private final Handler handler;
    private final Object lock = new Object();
    private MqttBrokers brokers;
    private Thread watch;
    private Thread ntfy;
    private volatile boolean running;
    private volatile boolean ntfyOpen;
    private volatile HttpURLConnection ntfyConn;
    private volatile String ntfyLastId;
    private volatile long lastBrokerUpAt;
    /** Test knob: how often the fallback is checked. */
    volatile long checkMs = 5000;
    volatile long ntfyAfterMs = NTFY_AFTER_MS;
    volatile long backoffUnitMs = 1000;

    public SosListener(String mqttTopic, String ntfyBase, String ntfyTopic, SSLSocketFactory ssl, Handler handler) {
        this(MqttBrokers.DEFAULT_URLS, mqttTopic, ntfyBase, ntfyTopic, ssl, handler);
    }

    public SosListener(String[] brokerUrls, String mqttTopic, String ntfyBase, String ntfyTopic, SSLSocketFactory ssl,
                       Handler handler) {
        this.brokerUrls = brokerUrls;
        this.mqttTopic = mqttTopic;
        this.ntfyBase = ntfyBase == null ? null : ntfyBase.replaceAll("/+$", "");
        this.ntfyTopic = ntfyTopic;
        this.ssl = ssl;
        this.handler = handler;
    }

    public void start() {
        synchronized (lock) {
            if (running) return;
            running = true;
            lastBrokerUpAt = System.currentTimeMillis();
            brokers = new MqttBrokers(brokerUrls, mqttTopic, ssl != null ? ssl : HttpsURLConnection.getDefaultSSLSocketFactory(),
                    new MqttBrokers.RetainAware() {
                        @Override
                        public void onRetained(String text, String brokerUrl) {
                            deliver(text, true, 0, "mqtt");
                        }

                        @Override
                        public void onMessage(String text, String brokerUrl) {
                            deliver(text, false, 0, "mqtt");
                        }

                        @Override
                        public void onChange(int connected, int total) {
                            if (connected > 0) lastBrokerUpAt = System.currentTimeMillis();
                            state();
                        }
                    });
            brokers.backoffUnitMs = backoffUnitMs;
            brokers.start();
            watch = new Thread(this::watchLoop, "otv-sos-watch");
            watch.setDaemon(true);
            watch.start();
        }
    }

    public void stop() {
        MqttBrokers b;
        synchronized (lock) {
            if (!running) return;
            running = false;
            b = brokers;
            brokers = null;
            lock.notifyAll();
        }
        if (b != null) b.stop();
        closeNtfy();
    }

    public int brokersConnected() {
        MqttBrokers b = brokers;
        return b == null ? 0 : b.connectedCount();
    }

    public int brokersTotal() {
        return brokerUrls.length;
    }

    public boolean ntfyOpen() {
        return ntfyOpen;
    }

    private void deliver(String text, boolean retained, long serverTimeMs, String via) {
        if (!running || text == null || text.isEmpty()) return;
        try {
            handler.onMessage(text, retained, serverTimeMs, via);
        } catch (Throwable ignored) {
            // A handler bug must not break the subscription.
        }
    }

    private void state() {
        if (!running) return;
        try {
            handler.onState(brokersConnected(), brokerUrls.length, ntfyOpen);
        } catch (Throwable ignored) {
        }
    }

    // ---------------------------------------------------------------- ntfy fallback

    private void watchLoop() {
        while (running) {
            boolean want = ntfyBase != null && brokersConnected() == 0
                    && System.currentTimeMillis() - lastBrokerUpAt >= ntfyAfterMs;
            synchronized (lock) {
                if (want && ntfy == null && running) {
                    ntfy = new Thread(this::ntfyLoop, "otv-sos-ntfy");
                    ntfy.setDaemon(true);
                    ntfy.start();
                }
            }
            if (!want && ntfy != null) closeNtfy();
            sleep(checkMs);
        }
    }

    private void closeNtfy() {
        Thread t;
        synchronized (lock) {
            t = ntfy;
            ntfy = null;
            lock.notifyAll();
        }
        HttpURLConnection c = ntfyConn;
        if (c != null) {
            try {
                c.disconnect();
            } catch (Throwable ignored) {
            }
        }
        if (t != null) t.interrupt();
        if (ntfyOpen) {
            ntfyOpen = false;
            state();
        }
    }

    private boolean ntfyWanted() {
        synchronized (lock) {
            return running && ntfy == Thread.currentThread();
        }
    }

    private void ntfyLoop() {
        int retry = 0;
        while (ntfyWanted()) {
            long wait;
            try {
                int code = ntfyStream();
                wait = code == 429 ? 600 : NTFY_BACKOFF_S[Math.min(retry++, NTFY_BACKOFF_S.length - 1)];
            } catch (IOException | RuntimeException e) {
                wait = NTFY_BACKOFF_S[Math.min(retry++, NTFY_BACKOFF_S.length - 1)];
            } finally {
                if (ntfyOpen) {
                    ntfyOpen = false;
                    state();
                }
            }
            sleepNtfy(wait * backoffUnitMs);
        }
    }

    /** One streaming GET; returns the HTTP status (200 after the stream ended). */
    private int ntfyStream() throws IOException {
        String since = ntfyLastId != null ? ntfyLastId : "12h";
        URL url = new URL(ntfyBase + "/" + ntfyTopic + "/json?since=" + since);
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        if (ssl != null && c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(ssl);
        c.setConnectTimeout(15000);
        c.setReadTimeout(90000);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "OfficeTV");
        ntfyConn = c;
        try {
            int code = c.getResponseCode();
            if (code != 200) return code;
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), Pairing.UTF8));
            long openedAt = 0; // ntfy's clock (ms) when the stream opened
            String line;
            while (ntfyWanted() && (line = r.readLine()) != null) {
                JSONObject ev;
                try {
                    ev = new JSONObject(line);
                } catch (JSONException e) {
                    continue;
                }
                String event = ev.optString("event", "");
                if ("open".equals(event)) {
                    openedAt = ev.optLong("time", 0) * 1000L;
                    ntfyOpen = true;
                    state();
                    continue;
                }
                if (!"message".equals(event)) continue;
                String id = ev.optString("id", "");
                if (!id.isEmpty()) ntfyLastId = id;
                long timeMs = ev.optLong("time", 0) * 1000L;
                // Cached messages (received by ntfy before this stream opened) count as retained copies.
                boolean cached = timeMs > 0 && openedAt > 0 && timeMs <= openedAt; // whole seconds
                deliver(ev.optString("message", ""), cached, timeMs, "ntfy");
            }
            return 200;
        } finally {
            ntfyConn = null;
            try {
                c.disconnect();
            } catch (Throwable ignored) {
            }
        }
    }

    private void sleep(long ms) {
        long end = System.currentTimeMillis() + ms;
        synchronized (lock) {
            while (running) {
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

    private void sleepNtfy(long ms) {
        long end = System.currentTimeMillis() + ms;
        synchronized (lock) {
            while (running && ntfy == Thread.currentThread()) {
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
}
