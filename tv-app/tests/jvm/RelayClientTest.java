package com.nikhil.officetv.relay;

import org.json.JSONObject;

import java.net.ServerSocket;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import javax.net.ssl.SSLSocketFactory;

/** RelayClient against FakeNtfy on a random port, over https (like ntfy.sh) and plain http. */
public final class RelayClientTest {
    static final String TV_UA = "OfficeTV-relay";

    /** Records everything and answers like a small TV. */
    static final class Recorder implements RelayClient.Handler {
        final List<String> commands = Collections.synchronizedList(new ArrayList<>());
        final List<String> states = Collections.synchronizedList(new ArrayList<>());
        volatile CountDownLatch slow, slowCast;

        int count(String tag) {
            int n = 0;
            synchronized (commands) {
                for (String c : commands) if (c.contains("\"tag\":\"" + tag + "\"")) n++;
            }
            return n;
        }

        boolean sawState(String prefix, int from) {
            synchronized (states) {
                for (int i = from; i < states.size(); i++) if (states.get(i).startsWith(prefix)) return true;
            }
            return false;
        }

        @Override
        public JSONObject onCommand(String cmd, JSONObject args) {
            commands.add(cmd + " " + args);
            JSONObject r = new JSONObject().put("ok", true).put("msg", "Done: " + cmd);
            try {
                switch (cmd) {
                    case "ping":
                        r.put("data", new JSONObject().put("name", "Test TV").put("volume", 6));
                        break;
                    case "slow":
                        CountDownLatch l = slow;
                        if (l != null) l.await(10, TimeUnit.SECONDS);
                        break;
                    case "big":
                        // Far too big for one envelope: the client must drop data and cut msg.
                        StringBuilder m = new StringBuilder();
                        for (int i = 0; i < 10000; i++) m.append('M');
                        StringBuilder blob = new StringBuilder();
                        for (int i = 0; i < 5000; i++) blob.append('b');
                        r.put("msg", m.toString()).put("data", new JSONObject().put("blob", blob.toString()));
                        break;
                    case "boom":
                        throw new IllegalStateException("handler bug");
                    case "cast": {
                        CountDownLatch c = slowCast;
                        if (c != null) c.await(10, TimeUnit.SECONDS);
                        break;
                    }
                    default:
                        break;
                }
            } catch (InterruptedException e) {
                return new JSONObject().put("ok", false).put("msg", "interrupted");
            }
            return r;
        }

        @Override
        public void onState(RelayClient.State state, String detail) {
            states.add(state + " " + detail);
        }

        final List<String> conflicts = Collections.synchronizedList(new ArrayList<>());

        @Override
        public void onConflict(String why) {
            conflicts.add(why);
        }
    }

    public static void main(String[] args) {
        try {
            httpsSuite();
            httpSuite();
            offlineSuite();
            lineSuite();
        } catch (Throwable t) {
            T.fail("unexpected exception", t);
        }
        System.exit(T.finish("RelayClientTest"));
    }

    static JSONObject tag(String t) {
        return new JSONObject().put("tag", t);
    }

    // ------------------------------------------------------------------ https (production-like)

    static void httpsSuite() throws Exception {
        T.section("https relay: connect");
        FakeNtfy fake = FakeNtfy.start(0, true, 30000);
        SSLSocketFactory sf = fake.clientSocketFactory();
        String code = Pairing.newCode(new SecureRandom());
        Recorder h = new Recorder();
        RelayClient c = new RelayClient(fake.baseUrl() + "/", code, h, sf);
        c.backoffUnitMs = 100;
        c.rateLimitMinMs = 700;
        TestController ctl = new TestController(fake.baseUrl(), code, sf);
        ctl.subscribe(5000);
        String topic = c.topic();
        T.eq(Pairing.topic(code), topic, "client topic");
        c.start();
        c.start();
        T.ok(T.waitFor(5000, () -> c.state() == RelayClient.State.CONNECTED), "CONNECTED over https with the given SSLSocketFactory");
        T.eq(1, fake.subscriberCount(topic, TV_UA), "start() twice -> one subscription");
        T.ok(h.sawState("CONNECTING", 0) && h.sawState("CONNECTED", 0), "onState: CONNECTING then CONNECTED");

        T.section("command -> handler once -> ack");
        String id = ctl.send("ping", tag("p1"));
        JSONObject ack = ctl.awaitAck(id, 5000);
        T.ok(ack != null, "ack received");
        if (ack != null) {
            T.ok("t2c".equals(ack.optString("dir")) && id.equals(ack.optString("re")) && ack.optBoolean("ok")
                    && ack.optInt("v") == 1 && ack.optInt("parts") == 1 && ack.optInt("part") == 0
                    && "Test TV".equals(ack.getJSONObject("data").optString("name"))
                    && Math.abs(ack.optLong("ts") - System.currentTimeMillis()) < 10000, "ack: v1 t2c, re matches, data, part 0/1");
        }
        T.sleep(300);
        T.eq(1, h.count("p1"), "handler called exactly once");
        T.ok(fake.requests().stream().anyMatch(r -> r.contains("POST /" + topic + "?firebase=no&cache=no 200 ua=OfficeTV")),
                "ack posted to /<topic>?firebase=no&cache=no");

        T.section("stale and replayed commands");
        long now = System.currentTimeMillis();
        ctl.publishRaw(ctl.seal(RelayClient.newId(), now - 301000, "ping", tag("old")));
        ctl.publishRaw(ctl.seal(RelayClient.newId(), now + 301000, "ping", tag("future")));
        String nearId = RelayClient.newId();
        ctl.publishRaw(ctl.seal(nearId, now - 280000, "ping", tag("near")));
        T.ok(ctl.awaitAck(nearId, 5000) != null, "ts 280 s old is still accepted");
        T.eq(0, h.count("old"), "ts 301 s old rejected");
        T.eq(0, h.count("future"), "ts 301 s in the future rejected");
        String rid = RelayClient.newId();
        String env = ctl.seal(rid, System.currentTimeMillis(), "ping", tag("replay"));
        ctl.publishRaw(env);
        T.ok(ctl.awaitAck(rid, 5000) != null, "original acked");
        ctl.publishRaw(env);
        ctl.publishRaw(env);
        T.sleep(600);
        T.eq(1, h.count("replay"), "replayed identical envelope rejected (handler once)");
        long nowSec = System.currentTimeMillis() / 1000;
        fake.publishAt(topic, ctl.seal(RelayClient.newId(), (nowSec - 400) * 1000, "ping", tag("late")), nowSec - 400);
        String lateOkId = RelayClient.newId();
        fake.publishAt(topic, ctl.seal(lateOkId, (nowSec - 200) * 1000, "ping", tag("late-ok")), nowSec - 200);
        T.ok(ctl.awaitAck(lateOkId, 5000) != null, "relay copy received 200 s ago (ts matches) accepted");
        T.eq(0, h.count("late"), "relay copy received 400 s ago rejected even though ts matches its time");
        T.eq(1, ctl.acksFor(rid).size(), "replay produced no second ack");

        T.section("foreign and garbage messages are ignored");
        int before = h.commands.size();
        long t0 = System.currentTimeMillis();
        TestController stranger = new TestController(fake.baseUrl(), "0000000000", sf);
        ctl.publishRaw("hello");
        ctl.publishRaw("otv1.abc.def");
        ctl.publishRaw("otv1." + RelayCrypto.b64url(new byte[12]) + "." + RelayCrypto.b64url(new byte[40]));
        ctl.publishRaw(stranger.seal(RelayClient.newId(), t0, "ping", tag("stranger")));
        ctl.publishRaw(ctl.crypto.seal(new JSONObject().put("v", 1).put("dir", "t2c").put("id", RelayClient.newId())
                .put("ts", t0).put("cmd", "ping").toString()));
        ctl.publishRaw(ctl.crypto.seal(new JSONObject().put("v", 1).put("dir", "c2t").put("ts", t0).put("cmd", "ping").toString()));
        ctl.publishRaw(ctl.crypto.seal(new JSONObject().put("v", 2).put("dir", "c2t").put("id", RelayClient.newId())
                .put("ts", t0).put("cmd", "ping").toString()));
        ctl.publishRaw(ctl.crypto.seal(new JSONObject().put("v", 1).put("dir", "c2t").put("id", RelayClient.newId())
                .put("ts", t0).toString()));
        ctl.publishRaw(ctl.crypto.seal("[1,2,3]"));
        ctl.publishRaw(ctl.crypto.seal("not json"));
        fake.injectRaw(topic, "this is not json");
        fake.injectRaw(topic, "{\"event\":\"message\"}");
        fake.injectRaw(topic, "{\"event\":\"message\",\"message\":123,\"time\":\"x\"}");
        fake.injectRaw(topic, "{\"event\":\"poll_request\",\"message\":\"x\"}");
        fake.injectRaw(topic, "[\"array\"]");
        StringBuilder big = new StringBuilder("{\"event\":\"message\",\"message\":\"");
        for (int i = 0; i < 100000; i++) big.append('x');
        fake.injectRaw(topic, big.append("\"}").toString());
        String okId = ctl.send("ping", tag("after-garbage"));
        T.ok(ctl.awaitAck(okId, 5000) != null, "valid command after garbage still acked");
        T.eq(before + 1, h.commands.size(), "no garbage/foreign/own-direction message reached the handler");
        String boomId = ctl.send("boom", tag("boom"));
        JSONObject boom = ctl.awaitAck(boomId, 5000);
        T.ok(boom != null && !boom.optBoolean("ok") && boom.optString("msg").contains("handler bug"),
                "a throwing handler gives ok=false ack, client keeps running");

        T.section("slow command does not block the reader; a ping is answered meanwhile (4.9: its own thread)");
        h.slow = new CountDownLatch(1);
        int acc0 = c.accepted.get();
        String slowId = ctl.send("slow", tag("slow"));
        T.waitFor(3000, () -> h.count("slow") == 1);
        String pingId = ctl.send("ping", tag("fast"));
        String otherId = ctl.send("other", tag("next"));
        T.ok(T.waitFor(3000, () -> c.accepted.get() == acc0 + 3), "reader accepted the next commands while one is running");
        T.ok(ctl.awaitAck(pingId, 3000) != null, "a ping is answered while a slow command runs (another TV's check gets through)");
        T.eq(0, h.count("next"), "another command waits its turn on the command thread");
        h.slow.countDown();
        T.ok(ctl.awaitAck(slowId, 5000) != null && ctl.awaitAck(otherId, 5000) != null, "both acked after the slow one finished");

        T.section("oversized ack -> one envelope < 3900 bytes");
        int sizes0 = ctl.ackSizes().size();
        String bigId = ctl.send("big", tag("big"));
        JSONObject bigAck = ctl.awaitAck(bigId, 5000);
        List<Integer> sizes = ctl.ackSizes().subList(sizes0, ctl.ackSizes().size());
        T.ok(bigAck != null && bigAck.optBoolean("ok") && bigAck.optInt("parts") == 1 && bigAck.getJSONObject("data").length() == 0
                && bigAck.optString("msg").startsWith("MMMM") && bigAck.optString("msg").length() < 10000,
                "big result: ok kept, data dropped, msg cut");
        T.ok(sizes.size() == 1 && sizes.get(0) < 3900, "exactly one ack envelope on the wire, < 3900 bytes " + sizes);

        T.section("stream drop -> reconnect with since= -> gap message delivered");
        c.backoffUnitMs = 500;
        int reqBefore = fake.requests().size();
        T.eq(1, fake.dropSubscribers(topic, TV_UA), "server closed the TV's stream");
        T.ok(T.waitFor(1000, () -> fake.subscriberCount(topic, TV_UA) == 0), "TV not subscribed during the gap");
        String gapId = ctl.send("ping", tag("gap"));
        T.eq(0, fake.subscriberCount(topic, TV_UA), "gap command published while the TV was disconnected");
        JSONObject gapAck = ctl.awaitAck(gapId, 8000);
        T.ok(gapAck != null, "gap command handled after reconnect");
        List<String> after = fake.requests().subList(reqBefore, fake.requests().size());
        String resub = null;
        for (String r : after) if (r.contains("GET /" + topic + "/json") && r.contains("ua=OfficeTV")) resub = r;
        T.ok(resub != null && resub.matches(".*/json\\?since=[0-9A-Za-z]+ 200.*"), "reconnected with ?since=<last id>: " + resub);
        c.backoffUnitMs = 100;
        T.eq(1, h.count("gap"), "gap command ran once");

        T.section("429 on subscribe -> RATE_LIMITED -> recovery");
        T.ok(T.waitFor(3000, () -> c.state() == RelayClient.State.CONNECTED), "connected before the 429 test");
        int st0 = h.states.size();
        int req0 = fake.requests().size();
        fake.fail429(2, "subscribe", TV_UA);
        fake.dropSubscribers(topic, TV_UA);
        T.ok(T.waitFor(3000, () -> c.state() == RelayClient.State.RATE_LIMITED), "state RATE_LIMITED after HTTP 429");
        T.ok(T.waitFor(8000, () -> c.state() == RelayClient.State.CONNECTED), "CONNECTED again after the limit clears");
        List<Long> tooMany = new ArrayList<>();
        long okAt = 0;
        for (String r : fake.requests().subList(req0, fake.requests().size())) {
            if (!r.contains("/json") || !r.contains("ua=OfficeTV")) continue;
            long at = Long.parseLong(r.substring(0, r.indexOf(' ')));
            if (r.contains(" 429 ")) tooMany.add(at);
            else if (okAt == 0 && r.contains(" 200 ")) okAt = at;
        }
        T.ok(tooMany.size() == 2 && okAt > 0, "two 429 answers then a 200");
        if (tooMany.size() == 2 && okAt > 0) {
            long w1 = tooMany.get(1) - tooMany.get(0);
            long w2 = okAt - tooMany.get(1);
            System.out.println("     waits after 429: " + w1 + " ms, " + w2 + " ms (min " + c.rateLimitMinMs + ")");
            T.ok(w1 >= 690 && w2 >= 1390, "waited at least the rate-limit minimum, growing");
        }
        T.ok(h.sawState("RATE_LIMITED", st0) && h.states.get(h.states.size() - 1).startsWith("CONNECTED"), "onState reported RATE_LIMITED then CONNECTED");
        String postId = ctl.send("ping", tag("after429"));
        T.ok(ctl.awaitAck(postId, 5000) != null, "commands work after recovery");

        T.section("429 on ack post -> RATE_LIMITED -> recovery");
        fake.fail429(1, "publish", TV_UA);
        String lostId = ctl.send("ping", tag("lost"));
        T.ok(T.waitFor(3000, () -> c.state() == RelayClient.State.RATE_LIMITED), "ack 429 -> RATE_LIMITED");
        T.eq(0, ctl.awaitAcks(lostId, 1, 500).size(), "that ack was not delivered");
        String nextId = ctl.send("ping", tag("next"));
        T.ok(ctl.awaitAck(nextId, 5000) != null && T.waitFor(2000, () -> c.state() == RelayClient.State.CONNECTED),
                "next ack delivered -> CONNECTED");

        T.section("stop()");
        Thread reader = c.readerThread();
        long s0 = System.nanoTime();
        c.stop();
        long stopMs = (System.nanoTime() - s0) / 1000000;
        T.ok(stopMs < 2000, "stop() returned in " + stopMs + " ms");
        reader.join(2000);
        long deadMs = (System.nanoTime() - s0) / 1000000;
        T.ok(!reader.isAlive(), "reader thread ended " + deadMs + " ms after stop() (stream blocked in read, keepalive 30 s)");
        T.eq(RelayClient.State.STOPPED, c.state(), "state STOPPED");
        T.ok(h.states.get(h.states.size() - 1).startsWith("STOPPED"), "onState STOPPED");
        c.stop();
        String afterStop = ctl.send("ping", tag("afterstop"));
        T.sleep(500);
        T.eq(0, h.count("afterstop"), "no commands run after stop()");
        c.start();
        T.ok(T.waitFor(5000, () -> c.state() == RelayClient.State.CONNECTED), "start() after stop() reconnects");
        String again = ctl.send("ping", tag("again"));
        T.ok(ctl.awaitAck(again, 5000) != null, "commands work after restart");
        T.ok(ctl.acksFor(afterStop).size() <= 1, "command sent while stopped ran at most once");
        c.stop();
        ctl.close();
        fake.close();
    }

    // ------------------------------------------------------------------ plain http (local test relay)

    static void httpSuite() throws Exception {
        T.section("http relay");
        FakeNtfy fake = FakeNtfy.start(0, false, 300);
        String code = Pairing.newCode(new SecureRandom());
        Recorder h = new Recorder();
        RelayClient c = new RelayClient(fake.baseUrl(), code, h, null);
        TestController ctl = new TestController(fake.baseUrl(), code, null);
        ctl.subscribe(5000);
        c.start();
        T.ok(T.waitFor(5000, () -> c.state() == RelayClient.State.CONNECTED), "CONNECTED over http");
        String id = ctl.send("ping", tag("h1"));
        T.ok(ctl.awaitAck(id, 5000) != null, "ping acked over http");

        Thread reader = c.readerThread();
        long s0 = System.nanoTime();
        c.stop();
        long stopMs = (System.nanoTime() - s0) / 1000000;
        T.ok(stopMs < 2000, "stop() returned in " + stopMs + " ms");
        reader.join(2000);
        T.ok(!reader.isAlive(), "reader ended within 2 s");
        ctl.close();
        fake.close();
    }

    // ------------------------------------------------------------------ relay down

    static void offlineSuite() throws Exception {
        T.section("relay down");
        int port;
        try (ServerSocket s = new ServerSocket(0)) {
            port = s.getLocalPort();
        }
        Recorder h = new Recorder();
        RelayClient c = new RelayClient("http://127.0.0.1:" + port, Pairing.newCode(new SecureRandom()), h, null);
        c.backoffUnitMs = 50;
        c.start();
        T.ok(T.waitFor(3000, () -> c.state() == RelayClient.State.OFFLINE), "connection refused -> OFFLINE");
        T.ok(T.waitFor(3000, () -> c.connects.get() >= 3), "keeps retrying with back-off");
        String detail = "";
        synchronized (h.states) {
            for (String s : h.states) if (s.startsWith("OFFLINE")) detail = s;
        }
        System.out.println("     " + detail);
        int k = c.connects.get();
        c.backoffUnitMs = 60000;
        T.waitFor(5000, () -> c.connects.get() > k);
        T.sleep(200); // now sleeping >= 60 s before the next attempt
        Thread reader = c.readerThread();
        long s0 = System.nanoTime();
        c.stop();
        reader.join(2000);
        T.ok(!reader.isAlive() && (System.nanoTime() - s0) / 1000000 < 2000, "stop() during a long back-off ends the reader at once");
        T.eq(RelayClient.State.STOPPED, c.state(), "state STOPPED");
    }

    // ------------------------------------------------------------------ line mode (Office TV 4.9+)

    /** A Recorder that also records the origin (which code's key opened the command). */
    static final class SlotRecorder implements RelayClient.SlotHandler {
        final Recorder r = new Recorder();
        final List<String> origins = Collections.synchronizedList(new ArrayList<>());

        @Override
        public JSONObject onCommand(String cmd, JSONObject args, RelayClient.Origin from) {
            origins.add(cmd + " slot=" + from.slot + " code=" + from.code + " mqtt=" + from.viaMqtt);
            return r.onCommand(cmd, args);
        }

        @Override
        public JSONObject onCommand(String cmd, JSONObject args) {
            return onCommand(cmd, args, new RelayClient.Origin(-1, "", false));
        }

        @Override
        public void onState(RelayClient.State state, String detail) {
            r.onState(state, detail);
        }

        @Override
        public void onConflict(String why) {
            r.onConflict(why);
        }
    }

    static void lineSuite() throws Exception {
        T.section("line mode: SEEN_MAX");
        T.eq(1024, RelayClient.SEEN_MAX, "SEEN_MAX is 1024");

        FakeNtfy fake = FakeNtfy.start(0, false, 30000);
        String tv = Pairing.newShortCode(new SecureRandom());
        String p1 = tv + "37", p2 = tv + "52", other = tv + "99";
        SlotRecorder h = new SlotRecorder();
        RelayClient c = new RelayClient(fake.baseUrl(), tv, h, null, null); // no MQTT broker: ntfy only
        c.setSlotCodes(new String[] {p1, null, p2, "999999", tv + "1"});
        T.eq(p1, c.slotCodes()[0], "ring slot 0");
        T.eq(null, c.slotCodes()[3], "a personal code of another TV code is not taken");
        TestController ctlTv = new TestController(fake.baseUrl(), tv, null);
        TestController ctlP1 = new TestController(fake.baseUrl(), p1, null);
        TestController ctlOther = new TestController(fake.baseUrl(), other, null);
        ctlTv.subscribe(5000);
        ctlP1.subscribe(5000);
        ctlOther.subscribe(5000);
        T.eq(ctlTv.topic(), ctlP1.topic(), "a personal code uses its TV code's topic");
        c.start();
        T.ok(T.waitFor(5000, () -> c.state() == RelayClient.State.CONNECTED), "CONNECTED");

        T.section("line mode: key ring");
        String id = ctlP1.send("queue", tag("k1"));
        JSONObject ack = ctlP1.awaitAck(id, 5000);
        T.ok(ack != null && ack.optBoolean("ok"), "a command sealed with a personal code's key is run and acked with that key");
        T.ok(h.origins.contains("queue slot=0 code=" + p1 + " mqtt=false"), "origin: slot 0, the personal code: " + h.origins);
        T.sleep(300);
        T.eq(0, ctlTv.acksFor(id).size(), "the TV code's key cannot open that ack");
        String tvId = ctlTv.send("ping", tag("k2"));
        T.ok(ctlTv.awaitAck(tvId, 5000) != null, "the TV code still works");
        T.ok(h.origins.contains("ping slot=-1 code=" + tv + " mqtt=false"), "origin of a TV-code command: slot -1");
        T.eq(0, ctlP1.acksFor(tvId).size(), "a personal key cannot open the TV code's ack");
        int before = h.r.count("k3");
        ctlOther.send("queue", tag("k3"));
        T.sleep(600);
        T.eq(before, h.r.count("k3"), "a command sealed with a key not in the ring is ignored");
        c.setSlotCodes(new String[] {p2});
        String gone = ctlP1.send("queue", tag("k4"));
        T.sleep(600);
        T.eq(0, h.r.count("k4"), "a personal code that left the ring is ignored");
        T.eq(0, ctlP1.acksFor(gone).size(), "and not acked");
        c.setSlotCodes(new String[] {p1, p2});

        T.section("line mode: t2l push");
        String last = c.lastIdForTest();
        JSONObject body = new JSONObject().put("ticket", "k3j9x0a2m1p4q8r2").put("q", "turn").put("ms", 60000);
        T.eq(0, c.push(p1, body, RelayClient.NTFY_NEVER), "MQTT only and no broker: not sent");
        int posts0 = countPosts(fake, "cache=no");
        T.eq(1, c.push(p1, body, RelayClient.NTFY_IF_NO_BROKER), "no broker: over ntfy");
        T.ok(T.waitFor(3000, () -> { synchronized (ctlP1.acks) { return !ctlP1.pushes.isEmpty(); } }), "the laptop with that code gets it");
        JSONObject push;
        synchronized (ctlP1.acks) {
            push = ctlP1.pushes.get(0);
        }
        T.ok("t2l".equals(push.optString("dir")) && push.optInt("v") == 1 && "turn".equals(push.optString("q"))
                && "k3j9x0a2m1p4q8r2".equals(push.optString("ticket")) && Math.abs(push.optLong("ts") - System.currentTimeMillis()) < 10000
                && push.optString("id").length() >= 10, "push: v1 t2l with ticket, q, ms, id and ts: " + push);
        T.ok(T.waitFor(3000, () -> countPosts(fake, "cache=no") == posts0 + 1), "posted with cache=no");
        synchronized (ctlTv.acks) {
            T.eq(0, ctlTv.pushes.size(), "the TV code's key cannot open it");
        }
        T.sleep(300);
        T.eq(last, c.lastIdForTest(), "the echo of a push does not change since=");
        T.eq(0, c.push("482199", body, RelayClient.NTFY_ALSO), "a code of another TV: not sent");
        T.ok(c.sealPush(p2, body) != null && c.sealPush(p2, body).length() < RelayClient.MAX_ENVELOPE, "sealPush fits an envelope");

        T.section("line mode: fast lane");
        h.r.slowCast = new CountDownLatch(1);
        String castId = ctlTv.send("cast", tag("blocking"));
        T.waitFor(3000, () -> h.r.count("blocking") == 1);
        long t0 = System.currentTimeMillis();
        String q = ctlP1.send("queue", tag("fast"));
        JSONObject qa = ctlP1.awaitAck(q, 3000);
        long took = System.currentTimeMillis() - t0;
        T.ok(qa != null && took < 300, "a 'queue' command is acked in " + took + " ms while a 'cast' blocks (8 s)");
        h.r.slowCast.countDown();
        T.ok(ctlTv.awaitAck(castId, 5000) != null, "the cast is acked once it finished");

        T.section("line mode: replays are still dropped after 300 other commands (SEEN_MAX 1024)");
        String replayId = RelayClient.newId();
        String env = ctlTv.seal(replayId, System.currentTimeMillis(), "ping", tag("replay"));
        ctlTv.publishRaw(env);
        T.ok(ctlTv.awaitAck(replayId, 5000) != null, "first copy answered");
        // 300 other ids marked as seen (more than the old 256).
        for (int i = 0; i < 300; i++) ctlTv.publishRaw(ctlTv.seal(RelayClient.newId(), System.currentTimeMillis(), "ping", tag("filler")));
        T.ok(T.waitFor(15000, () -> h.r.count("filler") == 300), "300 other commands ran");
        ctlTv.publishRaw(env);
        T.sleep(800);
        T.eq(1, h.r.count("replay"), "the replay was dropped");

        T.section("line mode: stopAfter sends the last pushes, then stops");
        List<String> lastPushes = new ArrayList<>();
        lastPushes.add(c.sealPush(p1, new JSONObject().put("ticket", "k3j9x0a2m1p4q8r2").put("q", "removed").put("why", "new-meeting")));
        int n0;
        synchronized (ctlP1.acks) {
            n0 = ctlP1.pushes.size();
        }
        c.stopAfter(lastPushes, true);
        T.ok(T.waitFor(3000, () -> { synchronized (ctlP1.acks) { return ctlP1.pushes.size() == n0 + 1; } }), "the 'removed' push went out");
        String afterStop = ctlTv.send("ping", tag("afterlast"));
        T.sleep(500);
        T.eq(0, h.r.count("afterlast"), "no commands after stopAfter()");
        T.eq(0, ctlTv.acksFor(afterStop).size(), "nothing acked");
        ctlTv.close();
        ctlP1.close();
        ctlOther.close();
        fake.close();
    }

    static int countPosts(FakeNtfy fake, String query) {
        int n = 0;
        for (String r : fake.requests()) if (r.contains(" POST ") && r.contains(query)) n++;
        return n;
    }
}
