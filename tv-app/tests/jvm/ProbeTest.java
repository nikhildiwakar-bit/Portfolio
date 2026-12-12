package com.nikhil.officetv.relay;

import org.json.JSONObject;

import java.net.ServerSocket;
import java.util.concurrent.CountDownLatch;

/**
 * Two TVs with the same 4-digit code (Office TV 4.9+): the code check (RelayClient.probe) against two FakeMqtt brokers
 * and FakeNtfy, and the passive detection (another TV's ack for a command this TV ran -> Handler.onConflict).
 */
public final class ProbeTest {
    static final String CODE = "0427";

    public static void main(String[] args) {
        try {
            run();
        } catch (Throwable t) {
            T.fail("unexpected exception", t);
        }
        System.exit(T.finish("ProbeTest"));
    }

    static RelayClient tv(FakeNtfy ntfy, String relay, RelayClientTest.Recorder h, String... brokers) {
        RelayClient c = new RelayClient(relay != null ? relay : ntfy.baseUrl(), CODE, h, null, brokers);
        c.backoffUnitMs = 100;
        c.mqttBackoffUnitMs = 100;
        c.probeBrokersMs = 1500;
        return c;
    }

    static boolean up(RelayClient c, int brokers) {
        return T.waitFor(8000, () -> c.state() == RelayClient.State.CONNECTED && c.brokersConnected() >= brokers);
    }

    static void run() throws Exception {
        FakeMqtt b1 = FakeMqtt.start();
        FakeMqtt b2 = FakeMqtt.start();
        FakeNtfy ntfy = FakeNtfy.start(0, false, 30000);
        String mtopic = "officetv/" + Pairing.topic(CODE);

        T.section("one TV on the code: FREE; its own ping and the echo of its acks are not another TV");
        RelayClientTest.Recorder ha = new RelayClientTest.Recorder();
        RelayClient a = tv(ntfy, null, ha, b1.url(), b2.url());
        a.start();
        T.ok(up(a, 2), "A connected (ntfy + 2 brokers)");
        long t0 = System.currentTimeMillis();
        T.eq(RelayClient.Probe.FREE, a.probe(1500, false), "probe alone -> FREE");
        T.ok(System.currentTimeMillis() - t0 < 3000, "with both brokers up it does not wait for them");
        TestController ctl = new TestController(ntfy.baseUrl(), CODE, null);
        ctl.subscribe(5000);
        String p1 = ctl.send("ping", RelayClientTest.tag("alone"));
        T.ok(ctl.awaitAck(p1, 5000) != null, "A answers a laptop's ping");
        T.sleep(300);
        T.eq(0, ha.conflicts.size(), "A's own ack coming back is not another TV");

        T.section("a second TV on the same code and brokers: TAKEN either way");
        RelayClientTest.Recorder hb = new RelayClientTest.Recorder();
        RelayClient b = tv(ntfy, null, hb, b1.url(), b2.url());
        b.start();
        T.ok(up(b, 2), "B connected");
        T.eq(RelayClient.Probe.TAKEN, b.probe(4000, false), "B's check (MQTT only) -> TAKEN");
        T.eq(RelayClient.Probe.TAKEN, a.probe(4000, false), "A's check -> TAKEN");
        T.sleep(300);
        T.eq(0, ha.conflicts.size() + hb.conflicts.size(), "answers to checks are not counted twice as passive conflicts");
        T.ok(b1.texts(mtopic).size() > 0 && b2.texts(mtopic).size() > 0, "pings went to both brokers");

        T.section("passive: a laptop's ping answered by both TVs -> each notices the other once, no extra message");
        int posts0 = ntfy.requests().size();
        String p2 = ctl.send("ping", RelayClientTest.tag("both"));
        T.ok(ctl.awaitAcks(p2, 2, 5000).size() == 2, "both TVs acked the same command");
        T.ok(T.waitFor(3000, () -> ha.conflicts.size() == 1 && hb.conflicts.size() == 1), "onConflict once on each TV: "
                + ha.conflicts + " / " + hb.conflicts);
        T.sleep(300);
        T.eq(1, ha.conflicts.size(), "still once on A");
        int extra = 0;
        for (String r : ntfy.requests().subList(posts0, ntfy.requests().size())) if (r.contains(" POST ")) extra++;
        T.eq(3, extra, "relay messages: the command and the two acks only");

        T.section("passive: another TV's ack that arrives before this TV saw the command");
        String early = RelayClient.newId();
        RelayCrypto crypto = new RelayCrypto(CODE);
        JSONObject fake = new JSONObject().put("v", 1).put("dir", "t2c").put("id", RelayClient.newId()).put("re", early)
                .put("ts", System.currentTimeMillis()).put("ok", true).put("msg", "x").put("part", 0).put("parts", 1);
        int ca = ha.conflicts.size();
        b1.publish(mtopic, crypto.seal(fake.toString()));
        T.sleep(200);
        T.eq(ca, ha.conflicts.size(), "an ack for a command A never ran is not reported by itself");
        ctl.publishRaw(ctl.seal(early, System.currentTimeMillis(), "ping", RelayClientTest.tag("late")));
        T.ok(T.waitFor(3000, () -> ha.conflicts.size() == ca + 1), "reported once A runs that command");

        T.section("the holder is busy with a slow command: it still answers a check (ping on its own thread)");
        ha.slow = new CountDownLatch(1);
        String slow = ctl.send("slow", RelayClientTest.tag("slow"));
        T.ok(T.waitFor(3000, () -> ha.count("slow") == 1), "A is running the slow command");
        T.eq(RelayClient.Probe.TAKEN, b.probe(4000, false), "B's check -> TAKEN although A's command thread is busy");
        ha.slow.countDown();
        T.ok(ctl.awaitAck(slow, 5000) != null, "the slow command finished");

        T.section("a check whose time is off (wrong clock on the checking TV) is still answered over MQTT");
        String stale = RelayClient.newId();
        b1.publish(mtopic, ctl.seal(stale, System.currentTimeMillis() - 600000, "ping", RelayClientTest.tag("stale")));
        T.ok(T.waitFor(3000, () -> ha.count("stale") == 1), "a 10 min old ping over MQTT is answered");
        String staleCmd = RelayClient.newId();
        b1.publish(mtopic, ctl.seal(staleCmd, System.currentTimeMillis() - 600000, "cast", RelayClientTest.tag("stale-cast")));
        T.sleep(400);
        T.eq(0, ha.count("stale-cast"), "any other command that old is still dropped");
        b.stop();

        T.section("brokers apart, and a TV without any broker");
        RelayClientTest.Recorder hc = new RelayClientTest.Recorder();
        RelayClient c1 = tv(ntfy, null, hc, b2.url());
        a.stop();
        RelayClient a1 = tv(ntfy, null, ha, b1.url());
        a1.start();
        c1.start();
        T.ok(up(a1, 1) && up(c1, 1), "A on broker 1 only, C on broker 2 only, both on ntfy");
        T.eq(RelayClient.Probe.FREE, c1.probe(1500, true), "a check over MQTT cannot reach A on another broker (no ntfy "
                + "while a broker is up: ntfy's daily quota); the passive detection covers this case");
        int deadWs;
        try (ServerSocket s = new ServerSocket(0)) {
            deadWs = s.getLocalPort();
        }
        RelayClient d1 = tv(ntfy, null, new RelayClientTest.Recorder(), "ws://127.0.0.1:" + deadWs + "/mqtt");
        d1.start();
        T.ok(T.waitFor(8000, () -> d1.state() == RelayClient.State.CONNECTED), "D: ntfy only (its broker is unreachable)");
        int posts1 = ntfy.requests().size();
        T.eq(RelayClient.Probe.UNKNOWN, d1.probe(1500, false), "a regular check without a broker -> UNKNOWN (never over ntfy)");
        int ntfyPosts = 0;
        for (String r : ntfy.requests().subList(posts1, ntfy.requests().size())) if (r.contains(" POST ")) ntfyPosts++;
        T.eq(0, ntfyPosts, "no ntfy message for it");
        T.eq(RelayClient.Probe.TAKEN, d1.probe(4000, true), "the first check after a start or a new code goes over ntfy -> TAKEN");
        a1.stop();
        c1.stop();
        d1.stop();

        T.section("nothing reachable: UNKNOWN, not FREE");
        int dead;
        try (ServerSocket s = new ServerSocket(0)) {
            dead = s.getLocalPort();
        }
        RelayClient lone = tv(ntfy, "http://127.0.0.1:" + dead, new RelayClientTest.Recorder(), "ws://127.0.0.1:" + dead + "/mqtt");
        lone.start();
        T.eq(RelayClient.Probe.UNKNOWN, lone.probe(500, false), "no broker -> UNKNOWN");
        T.eq(RelayClient.Probe.UNKNOWN, lone.probe(500, true), "no broker, ntfy down -> UNKNOWN");
        lone.stop();
        T.eq(RelayClient.Probe.UNKNOWN, lone.probe(500, true), "stopped -> UNKNOWN");

        ctl.close();
        ntfy.close();
        b1.close();
        b2.close();
    }
}
