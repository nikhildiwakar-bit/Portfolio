package com.nikhil.officetv.relay;

import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocketFactory;

/**
 * Office TV 5.0, admin phone: sends one signed SOS message to every TV (PROTOCOL.md section 12). To every public MQTT
 * broker at once, with RETAIN (a TV that connects later still gets the latest state; a 'clear' replaces the retained
 * 'sos'), and one ntfy POST (cached by ntfy, for TVs on the ntfy fallback). A broker counts as accepted when the
 * message comes back on our own subscription to the topic (QoS 0 has no acknowledgement; the echo proves the broker
 * took it and passes it on). Blocks: call it from a worker thread. Pure Java.
 */
public final class SosPublisher {
    private SosPublisher() {}

    public static final class Result {
        public final int brokersOk;
        public final int brokersTotal;
        public final boolean ntfyOk;
        public final String ntfyProblem;

        Result(int brokersOk, int brokersTotal, boolean ntfyOk, String ntfyProblem) {
            this.brokersOk = brokersOk;
            this.brokersTotal = brokersTotal;
            this.ntfyOk = ntfyOk;
            this.ntfyProblem = ntfyProblem;
        }

        /** At least one way to the TVs worked. */
        public boolean any() {
            return brokersOk > 0 || ntfyOk;
        }
    }

    public static Result publish(String mqttTopic, String ntfyBase, String ntfyTopic, String text, String id,
                                 SSLSocketFactory ssl, long timeoutMs) {
        return publish(MqttBrokers.DEFAULT_URLS, mqttTopic, ntfyBase, ntfyTopic, text, id, ssl, timeoutMs);
    }

    public static Result publish(String[] urls, String mqttTopic, String ntfyBase, String ntfyTopic, final String text,
                                 String id, SSLSocketFactory ssl, long timeoutMs) {
        final String marker = "\"id\":\"" + id + "\"";
        final SSLSocketFactory factory = ssl != null ? ssl : HttpsURLConnection.getDefaultSSLSocketFactory();
        final ScheduledThreadPoolExecutor timer = new ScheduledThreadPoolExecutor(1, r -> {
            Thread t = new Thread(r, "otv-sos-pub-timer");
            t.setDaemon(true);
            return t;
        });
        final CountDownLatch done = new CountDownLatch(urls.length + (ntfyBase != null ? 1 : 0));
        final AtomicInteger ok = new AtomicInteger();
        final MqttConnection[] conns = new MqttConnection[urls.length];
        for (int i = 0; i < urls.length; i++) {
            final int n = i;
            final String url = urls[i];
            Thread t = new Thread(() -> {
                final AtomicBoolean echoed = new AtomicBoolean();
                try {
                    final MqttConnection c = new MqttConnection(url, mqttTopic, factory, timer);
                    synchronized (conns) {
                        conns[n] = c;
                    }
                    c.run(new MqttConnection.Listener() {
                        @Override
                        public void onUp(MqttConnection conn) {
                            conn.publish(text, true);
                        }

                        @Override
                        public void onMessage(String msg, boolean retained) {
                            if (msg.contains(marker) && echoed.compareAndSet(false, true)) {
                                ok.incrementAndGet();
                                c.disconnect();
                            }
                        }
                    });
                } catch (IOException | RuntimeException ignored) {
                    // Counted as not accepted.
                } finally {
                    done.countDown();
                }
            }, "otv-sos-pub-" + i);
            t.setDaemon(true);
            t.start();
        }
        final String[] ntfyProblem = {null};
        final AtomicBoolean ntfyOk = new AtomicBoolean();
        if (ntfyBase != null) {
            Thread t = new Thread(() -> {
                try {
                    int code = post(ntfyBase.replaceAll("/+$", "") + "/" + ntfyTopic + "?firebase=no", text, ssl,
                            (int) Math.min(timeoutMs, 15000));
                    if (code >= 200 && code < 300) ntfyOk.set(true);
                    else ntfyProblem[0] = code == 429 ? "ntfy limit reached (HTTP 429)" : "ntfy HTTP " + code;
                } catch (IOException | RuntimeException e) {
                    ntfyProblem[0] = "ntfy: " + MqttBrokers.describe(e);
                } finally {
                    done.countDown();
                }
            }, "otv-sos-pub-ntfy");
            t.setDaemon(true);
            t.start();
        }
        try {
            done.await(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        synchronized (conns) {
            for (MqttConnection c : conns) if (c != null) c.close();
        }
        timer.shutdownNow();
        return new Result(ok.get(), urls.length, ntfyOk.get(), ntfyProblem[0]);
    }

    private static int post(String url, String body, SSLSocketFactory ssl, int timeoutMs) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        if (ssl != null && c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(ssl);
        try {
            c.setConnectTimeout(timeoutMs);
            c.setReadTimeout(timeoutMs);
            c.setUseCaches(false);
            c.setDoOutput(true);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "text/plain; charset=utf-8");
            c.setRequestProperty("User-Agent", "OfficeTV");
            byte[] b = body.getBytes(Pairing.UTF8);
            c.setFixedLengthStreamingMode(b.length);
            OutputStream os = c.getOutputStream();
            os.write(b);
            os.close();
            return c.getResponseCode();
        } finally {
            c.disconnect();
        }
    }
}
