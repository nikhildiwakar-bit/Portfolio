package com.nikhil.officetv.relay;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Office TV 5.0 SOS transport: an admin phone's SosPublisher (retained publish to every broker, echo = accepted, one
 * ntfy POST) and a TV's SosListener (retained copy after connecting, live messages, the ntfy fallback when no broker
 * connects), against FakeMqtt and FakeNtfy.
 */
public final class SosPubSubTest {
    static final String TOPIC = "officetv/sos/0123456789abcdef";
    static final String NTFY_TOPIC = "otvsos0123456789abcdef";
    static final String DEAD = "ws://127.0.0.1:1/mqtt";

    static final class Got {
        final String text;
        final boolean retained;
        final long serverTime;
        final String via;

        Got(String text, boolean retained, long serverTime, String via) {
            this.text = text;
            this.retained = retained;
            this.serverTime = serverTime;
            this.via = via;
        }
    }

    static final class Sink implements SosListener.Handler {
        final List<Got> got = Collections.synchronizedList(new ArrayList<>());
        volatile int brokers;
        volatile boolean ntfy;

        @Override
        public void onMessage(String text, boolean retained, long serverTimeMs, String via) {
            got.add(new Got(text, retained, serverTimeMs, via));
        }

        @Override
        public void onState(int b, int total, boolean n) {
            brokers = b;
            ntfy = n;
        }

        int count(String marker, Boolean retained, String via) {
            int n = 0;
            synchronized (got) {
                for (Got g : got) {
                    if (g.text.contains(marker) && (retained == null || g.retained == retained) && (via == null || via.equals(g.via))) n++;
                }
            }
            return n;
        }
    }

    static String msg(String kind, String id) {
        return "{\"v\":1,\"kind\":\"" + kind + "\",\"id\":\"" + id + "\",\"ts\":1760000000000,\"by\":\"Principal\",\"sig\":\"AQID\"}";
    }

    public static void main(String[] args) throws Exception {
        try {
            run();
        } catch (Throwable t) {
            T.fail("SosPubSubTest", t);
        }
        System.exit(T.finish("SosPubSubTest"));
    }

    static void run() throws Exception {
        FakeMqtt a = FakeMqtt.start(), b = FakeMqtt.start();
        FakeNtfy ntfy = FakeNtfy.start(0, false, 30000);
        String[] urls = {a.url(), b.url(), DEAD};
        try {
            T.section("admin phone publishes an SOS");
            String sos = msg("sos", "aaaaaaaaaaaaaaaa");
            SosPublisher.Result r = SosPublisher.publish(urls, TOPIC, ntfy.baseUrl(), NTFY_TOPIC, sos, "aaaaaaaaaaaaaaaa", null, 8000);
            T.eq(2, r.brokersOk, "two brokers echoed it back (accepted)");
            T.eq(3, r.brokersTotal, "of three");
            T.ok(r.ntfyOk, "ntfy POST accepted");
            T.ok(r.any(), "result: sent");
            T.eq(sos, a.retained.get(TOPIC), "broker A keeps it as the retained message");
            T.eq(sos, b.retained.get(TOPIC), "broker B too");
            T.ok(a.retainedPublishes.size() == 1 && b.retainedPublishes.size() == 1, "published once per broker, with RETAIN");
            T.ok(T.waitFor(3000, () -> ntfy.requests().stream().anyMatch(l -> l.contains("POST /" + NTFY_TOPIC))),
                    "ntfy got one POST on the SOS topic");

            T.section("a TV that connects later gets the retained SOS");
            Sink tv = new Sink();
            SosListener l = new SosListener(urls, TOPIC, ntfy.baseUrl(), NTFY_TOPIC, null, tv);
            l.backoffUnitMs = 50;
            l.start();
            T.ok(T.waitFor(5000, () -> tv.count("aaaaaaaaaaaaaaaa", true, "mqtt") >= 2), "retained SOS from both brokers, flagged retained");
            T.ok(T.waitFor(3000, () -> tv.brokers == 2), "2 brokers connected");
            T.ok(!l.ntfyOpen(), "no ntfy subscription while brokers are up");

            T.section("live all clear replaces the retained SOS");
            String clear = msg("clear", "cccccccccccccccc");
            r = SosPublisher.publish(urls, TOPIC, null, NTFY_TOPIC, clear, "cccccccccccccccc", null, 8000);
            T.eq(2, r.brokersOk, "clear accepted by two brokers");
            T.ok(T.waitFor(3000, () -> tv.count("cccccccccccccccc", false, "mqtt") >= 2), "the TV gets it live (not retained)");
            T.eq(clear, a.retained.get(TOPIC), "the broker's retained message is now the clear");
            l.stop();

            T.section("no broker reachable: ntfy fallback");
            Sink tv2 = new Sink();
            SosListener l2 = new SosListener(new String[] {DEAD}, TOPIC, ntfy.baseUrl(), NTFY_TOPIC, null, tv2);
            l2.ntfyAfterMs = 300;
            l2.checkMs = 50;
            l2.backoffUnitMs = 50;
            l2.start();
            T.ok(T.waitFor(5000, () -> tv2.count("aaaaaaaaaaaaaaaa", true, "ntfy") == 1), "the cached SOS arrives over ntfy, as a stored copy");
            T.ok(T.waitFor(3000, l2::ntfyOpen), "ntfy stream open");
            Got g = tv2.got.get(0);
            T.ok(g.serverTime > 0, "with ntfy's receive time");
            T.sleep(1100); // ntfy times have whole seconds: the next message must be after the stream opened
            String drill = msg("drill", "dddddddddddddddd");
            r = SosPublisher.publish(new String[] {DEAD}, TOPIC, ntfy.baseUrl(), NTFY_TOPIC, drill, "dddddddddddddddd", null, 5000);
            T.ok(r.ntfyOk && r.brokersOk == 0, "published over ntfy only");
            T.ok(T.waitFor(5000, () -> tv2.count("dddddddddddddddd", false, "ntfy") == 1), "live drill over ntfy, not a stored copy");
            l2.stop();
            T.ok(T.waitFor(3000, () -> !l2.ntfyOpen()), "stop closes the ntfy stream");
        } finally {
            a.close();
            b.close();
            ntfy.close();
        }
    }
}
