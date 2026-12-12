package com.nikhil.officetv.mirror;

/**
 * Office TV 5.1.1: KeyFramePolicy (the TV always gets a first picture), with a fake clock. No JUnit needed.
 */
public final class KeyFramePolicyTest {
    private static int pass, fail;

    public static void main(String[] args) {
        senderStillScreen();
        senderKeyRequests();
        senderBackoffAndRestart();
        receiverAsks();
        receiverStall();
        System.out.println(pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    static void ok(boolean c, String name) {
        if (c) pass++;
        else fail++;
        System.out.println((c ? "  ok   " : "  FAIL ") + name);
    }

    static final int NUDGE = KeyFramePolicy.Sender.NUDGE, SYNC = KeyFramePolicy.Sender.SYNC,
            RESEND = KeyFramePolicy.Sender.RESEND;

    /** The CI failure: the screen is still when capture starts, so the encoder never puts anything out. */
    static void senderStillScreen() {
        System.out.println("-- phone: still screen at the start");
        KeyFramePolicy.Sender p = new KeyFramePolicy.Sender(1000);
        ok(p.tick(1000) == 0, "no nudge right after the encoder started");
        ok(p.tick(1999) == 0, "no nudge before FIRST_OUTPUT_MS");
        ok(p.tick(2000) == (NUDGE | SYNC), "no output after 1 s: nudge the display and ask for a sync frame");
        ok(p.tick(2250) == 0, "nudges are rate limited");
        ok(p.tick(3000) == (NUDGE | SYNC), "still nothing a second later: nudge again");
        ok(p.nudges() == 2, "two nudges counted");
        p.onOutput(3100, true);
        ok(p.nudges() == 0, "a key frame resets the nudge count");
        ok(p.tick(10_000) == 0, "a still screen after the first key frame: no nudges (nobody asked)");
        // A KEYREQ before any output: only a sync request (nothing to resend), then the first-output nudge.
        KeyFramePolicy.Sender q = new KeyFramePolicy.Sender(0);
        ok(q.onKeyRequest(200) == SYNC, "KEYREQ before any output: sync only");
        ok(q.tick(1000) == (NUDGE | SYNC), "and the display is nudged after FIRST_OUTPUT_MS");
    }

    static void senderKeyRequests() {
        System.out.println("-- phone: key frame requests");
        KeyFramePolicy.Sender p = new KeyFramePolicy.Sender(0);
        p.onOutput(100, true);
        ok(p.onKeyRequest(200) == (SYNC | RESEND), "the last output was a key frame: resend it at once");
        ok(p.tick(5000) == 0, "after a resend no nudge (the TV asks again if it still needs one)");
        p.onOutput(300, false);
        ok(p.onKeyRequest(400) == SYNC, "P frames came after the key frame: no resend, ask the encoder");
        ok(p.tick(600) == 0, "not yet idle long enough");
        p.onOutput(700, false);
        ok(p.tick(1000) == 0, "the encoder is busy (output 300 ms ago): the sync request will be honoured");
        ok(p.tick(1200) == (NUDGE | SYNC), "asked 800 ms ago, silent for 500 ms: nudge");
        p.onOutput(1250, true);
        ok(p.tick(5000) == 0, "the key frame came: the request is done");
        ok(p.onKeyRequest(5000) == (SYNC | RESEND), "and the next request gets it again");
    }

    static void senderBackoffAndRestart() {
        System.out.println("-- phone: back-off and encoder restart");
        KeyFramePolicy.Sender p = new KeyFramePolicy.Sender(0);
        long t = 1000;
        int n = 0;
        for (; n < KeyFramePolicy.Sender.FAST_NUDGES; n++, t += 1000) ok(p.tick(t) != 0, "fast nudge " + (n + 1));
        ok(p.tick(t) == 0, "then slower: not after 1 s");
        ok(p.tick(t - 1000 + KeyFramePolicy.Sender.SLOW_NUDGE_MS) != 0, "but after SLOW_NUDGE_MS");
        p.onOutput(20_000, true);
        p.restart(30_000);
        ok(p.onKeyRequest(30_100) == SYNC, "a new encoder: the old key frame is not resent");
        ok(p.tick(30_500) == 0, "a new encoder gets FIRST_OUTPUT_MS");
        ok(p.tick(31_000) == (NUDGE | SYNC), "then it is nudged");
    }

    static void receiverAsks() {
        System.out.println("-- TV: asks until the first picture");
        KeyFramePolicy.Receiver r = new KeyFramePolicy.Receiver();
        ok(r.shouldAsk(0), "asks at once (even before the CONFIG)");
        ok(!r.shouldAsk(500), "not again within a second");
        ok(r.shouldAsk(1000), "again after a second");
        r.onDecoderStarted(1200);
        ok(!r.shouldAsk(1500), "a new decoder just asked: wait a second");
        ok(r.shouldAsk(2200), "still no picture: ask");
        r.onDecoded();
        ok(r.decoded(), "decoded");
        ok(!r.shouldAsk(10_000), "a picture: no more asking");
        r.onDecoderStarted(20_000);
        ok(!r.decoded(), "a new decoder (rotation) must show a picture again");
        ok(r.shouldAsk(21_000), "and the TV asks until it does");
    }

    static void receiverStall() {
        System.out.println("-- TV: a decoder that shows nothing");
        KeyFramePolicy.Receiver r = new KeyFramePolicy.Receiver();
        r.onDecoderStarted(0);
        ok(!r.decoderStalled(100_000), "no key frame fed: not a stall (the phone sent nothing)");
        r.onKeyFed(1000);
        r.onKeyFed(2000);
        ok(!r.decoderStalled(4999), "not before STALL_MS after the first key frame");
        ok(r.decoderStalled(5000), "a stall after STALL_MS");
        ok(!r.decoderStalled(5001), "reported once");
        r.onDecoderStarted(5001);
        r.onKeyFed(6000);
        ok(r.decoderStalled(10_000), "a second stall");
        r.onDecoderStarted(10_001);
        r.onKeyFed(11_000);
        ok(!r.decoderStalled(20_000), "at most MAX_STALL_RESTARTS restarts");
        KeyFramePolicy.Receiver d = new KeyFramePolicy.Receiver();
        d.onDecoderStarted(0);
        d.onKeyFed(100);
        d.onDecoded();
        ok(!d.decoderStalled(60_000), "a decoder that showed a picture is never a stall");
    }
}
