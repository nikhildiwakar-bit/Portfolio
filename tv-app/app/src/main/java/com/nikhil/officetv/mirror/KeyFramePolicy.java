package com.nikhil.officetv.mirror;

/**
 * Office TV 5.1.1: the rules that make sure the TV always gets a picture to start from (PROTOCOL.md section 10,
 * "First picture"). Pure Java with a caller-supplied clock (milliseconds), so they are unit tested on the JVM.
 *
 * <p>Why: the phone's VirtualDisplay hands the encoder a frame only when something on the phone's screen changes, and
 * the encoder emits nothing (not even SPS/PPS, so no CONFIG) before its first frame. "repeat-previous-frame-after"
 * only repeats a frame it already has, and PARAMETER_KEY_REQUEST_SYNC_FRAME applies to the next input frame. So a
 * phone whose screen is still when sharing starts, or whose key frame the TV lost, could leave the TV waiting
 * forever.
 */
public final class KeyFramePolicy {
    private KeyFramePolicy() {}

    /** Phone side: what to do when the TV asks for a key frame, and when the encoder stays silent. */
    public static final class Sender {
        /** Ask the encoder for a sync frame (MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME). */
        public static final int SYNC = 1;
        /** Send the last key frame again: nothing came out of the encoder after it, so it is the current picture. */
        public static final int RESEND = 2;
        /** Make the virtual display draw a new frame (its surface off and on again): the encoder needs an input. */
        public static final int NUDGE = 4;

        /** No output at all this long after the encoder started: nudge. */
        public static final long FIRST_OUTPUT_MS = 1000;
        /** A key frame was asked for, and the encoder has been silent this long: nudge. */
        public static final long IDLE_MS = 500;
        /** Nudges at most this often (the first FAST_NUDGES), then every SLOW_NUDGE_MS. */
        public static final long NUDGE_EVERY_MS = 1000;
        public static final long SLOW_NUDGE_MS = 3000;
        public static final int FAST_NUDGES = 5;

        private long started;
        private long lastOutput = -1;
        private long wantedSince = -1;
        private long lastNudge = -1;
        private boolean haveKey, lastWasKey;
        private int nudges;

        public Sender(long now) {
            restart(now);
        }

        /** A new encoder (start, rotation): nothing of the old one counts. */
        public synchronized void restart(long now) {
            started = now;
            lastOutput = -1;
            wantedSince = -1;
            lastNudge = -1;
            haveKey = false;
            lastWasKey = false;
            nudges = 0;
        }

        /** The encoder put out a frame (CONFIG buffers do not count). */
        public synchronized void onOutput(long now, boolean key) {
            lastOutput = now;
            lastWasKey = key;
            if (key) {
                haveKey = true;
                wantedSince = -1;
                nudges = 0;
            }
        }

        /** The TV asked for a key frame (KEYREQ). Returns SYNC, plus RESEND when the last key frame is current. */
        public synchronized int onKeyRequest(long now) {
            if (haveKey && lastWasKey) {
                // The last key frame is still the picture: the TV gets it at once, and asks again if it still needs one.
                return SYNC | RESEND;
            }
            if (wantedSince < 0) wantedSince = now;
            return SYNC;
        }

        /** Called a few times a second: NUDGE | SYNC when the encoder needs a new input frame, else 0. */
        public synchronized int tick(long now) {
            boolean need;
            if (lastOutput < 0) {
                need = now - started >= FIRST_OUTPUT_MS;
            } else {
                need = wantedSince >= 0 && now - wantedSince >= IDLE_MS && now - lastOutput >= IDLE_MS;
            }
            if (!need) return 0;
            long every = nudges < FAST_NUDGES ? NUDGE_EVERY_MS : SLOW_NUDGE_MS;
            if (lastNudge >= 0 && now - lastNudge < every) return 0;
            lastNudge = now;
            nudges++;
            return NUDGE | SYNC;
        }

        public synchronized int nudges() {
            return nudges;
        }
    }

    /** TV side: keep asking for a key frame until the decoder shows a picture; restart a decoder that shows none. */
    public static final class Receiver {
        /** KEYREQ this often until the first picture (also before the first CONFIG: a 5.1.1 phone nudges its screen). */
        public static final long ASK_EVERY_MS = 1000;
        /** Key frames went into the decoder this long ago and no picture came out: a fresh decoder. */
        public static final long STALL_MS = 4000;
        public static final int MAX_STALL_RESTARTS = 2;

        private long lastAsk = -1;
        private long firstFed = -1;
        private boolean decoded;
        private int restarts;

        /** A new decoder was made (start, new CONFIG): it must show a picture again. */
        public synchronized void onDecoderStarted(long now) {
            decoded = false;
            firstFed = -1;
            lastAsk = now; // the caller asks for a key frame right away
        }

        /** True when the TV should send KEYREQ now (no picture yet, and not asked within ASK_EVERY_MS). */
        public synchronized boolean shouldAsk(long now) {
            if (decoded) return false;
            if (lastAsk >= 0 && now - lastAsk < ASK_EVERY_MS) return false;
            lastAsk = now;
            return true;
        }

        /** A key frame went into the decoder. */
        public synchronized void onKeyFed(long now) {
            if (!decoded && firstFed < 0) firstFed = now;
        }

        /** The decoder rendered a picture. */
        public synchronized void onDecoded() {
            decoded = true;
            firstFed = -1;
        }

        public synchronized boolean decoded() {
            return decoded;
        }

        /** True (once per stall, at most MAX_STALL_RESTARTS times) when the decoder should be made again. */
        public synchronized boolean decoderStalled(long now) {
            if (decoded || firstFed < 0 || now - firstFed < STALL_MS || restarts >= MAX_STALL_RESTARTS) return false;
            restarts++;
            firstFed = -1;
            return true;
        }
    }
}
