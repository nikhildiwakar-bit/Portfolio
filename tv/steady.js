// Office TV steady frame rate for screen sharing (PROTOCOL.md section 8). Chrome sends a still screen at
// about one frame per second, and many TV hardware decoders hold each frame until the next one arrives,
// so every change reached the TV about a second late. steadyTrack() wraps the captured video track so the
// encoder always gets at least `fps` frames per second: each new frame goes out at once, and when no new
// frame came for one frame period the last one is sent again (a new VideoFrame on the same picture, so
// nothing is copied). The period comes from a worker (tick.js), because timers on a background tab's main
// thread are throttled and the shared window usually hides the Office TV tab.
// While the source itself delivers frames steadily (a video playing at 24 fps, say), the first repeat waits a
// little longer than the source's own interval (at most two periods): the encoder keeps at most `fps` frames
// per second, so a repeat just before the next real frame would make it drop that real frame.
// Needs MediaStreamTrackProcessor + MediaStreamTrackGenerator (Chrome, Edge); elsewhere steadyTrack()
// returns null and the caller sends the original track.

export const STEADY_FPS = 60;
/**
 * Repeats after each real frame. The TV's decoder holds a frame until the next one arrives, so a few repeats
 * push the newest picture out at once; after that only the slow refinement repeats below, then nothing until
 * the screen changes (no constant 60 fps of copies that would load a slow laptop).
 */
export const PUSH_OUT = 3;
/**
 * Still-screen refinement: after the push-out repeats, the picture is sent again every REFINE_MS, at most
 * REFINE_MAX times, so the encoder can sharpen a page or slide change it first sent blurry (its rate control
 * squeezes the changed frame). Time-limited only: this wrapper cannot see the encoded sizes. Restarted by every
 * new frame; a few small frames per change.
 */
export const REFINE_MS = 200;
export const REFINE_MAX = 10;

/** True when this browser can wrap a video track (MediaStreamTrackProcessor/Generator, VideoFrame, Worker). */
export function steadySupported(w = globalThis) {
    return !!w && typeof w.MediaStreamTrackProcessor === 'function' && typeof w.MediaStreamTrackGenerator === 'function'
        && typeof w.VideoFrame === 'function' && typeof w.Worker === 'function';
}

/**
 * Wraps a live video track. Returns {track, stop, stats, setFps} or null (APIs missing, or the track is not a live
 * video track). track = the generated track to send (same contentHint), stop() ends it and frees the
 * processor, the worker and the frames it holds, stats = {frames: new frames sent, repeats: frames sent
 * again}. A frame keeps the source's timestamp, a repeat gets that time plus how long ago the frame came;
 * timestamps always increase.
 */
export function steadyTrack(track, { fps = STEADY_FPS, workerUrl, window: w = globalThis } = {}) {
    if (!steadySupported(w) || !track || track.kind !== 'video' || track.readyState === 'ended' || !workerUrl) return null;
    let periodMs = 1000 / Math.max(1, Math.min(60, fps));
    const clock = () => (w.performance && typeof w.performance.now === 'function' ? w.performance.now() : Date.now());
    let processor = null;
    let generator = null;
    let reader = null;
    let writer = null;
    let worker = null;
    try {
        processor = new w.MediaStreamTrackProcessor({ track });
        generator = new w.MediaStreamTrackGenerator({ kind: 'video' });
        reader = processor.readable.getReader();
        writer = generator.writable.getWriter();
        worker = new w.Worker(workerUrl);
    } catch (e) {
        if (reader) { try { reader.cancel().catch(() => {}); } catch (e2) { /* ignore */ } }
        if (generator) { try { generator.stop(); } catch (e2) { /* ignore */ } }
        return null;
    }
    if ('contentHint' in generator) {
        try { generator.contentHint = track.contentHint || ''; } catch (e) { /* optional */ }
    }
    const stats = { frames: 0, repeats: 0 };
    let last = null;        // the newest captured frame, kept open so it can be sent again
    let lastSentAt = -Infinity;
    let lastNewAt = -Infinity;
    let srcMs = periodMs;   // recent interval between the source's own frames (smoothed)
    let srcTs = 0;          // timestamp (microseconds) of the newest captured frame
    let lastTs = -1;
    let pending = 0;
    let stopped = false;
    let repeatsLeft = 0;   // push-out repeats still to send after the newest real frame
    let refineLeft = 0;    // slower refinement repeats after those

    /** Writes a new VideoFrame on `last` (the generator takes it; closed here too once written). */
    function send(repeat) {
        if (stopped || !last || pending > 1) return;
        const now = clock();
        // The source's own timestamp (even spacing, so the encoder's frame rate limit keeps every real frame);
        // a repeat is that time plus how long ago the frame came. Always strictly increasing.
        const ts = Math.max(lastTs + 1, srcTs + (repeat ? Math.round((now - lastNewAt) * 1000) : 0));
        let f;
        try { f = new w.VideoFrame(last, { timestamp: ts }); } catch (e) { return; }
        lastTs = ts;
        lastSentAt = now;
        pending++;
        if (repeat) stats.repeats++;
        else stats.frames++;
        const done = () => {
            pending--;
            try { f.close(); } catch (e) { /* already closed by the generator */ }
        };
        let p;
        try { p = writer.write(f); } catch (e) { done(); return; }
        Promise.resolve(p).then(done, done);
    }

    worker.onmessage = () => {
        if (stopped || !last) return;
        const now = clock();
        if (repeatsLeft > 0) {
            // The first repeat after a real frame waits for the source's own next frame; later ones every period.
            const wait = lastSentAt > lastNewAt ? periodMs : Math.min(2 * periodMs, Math.max(periodMs, srcMs * 1.25));
            if (now - lastSentAt >= wait - 2) { repeatsLeft--; send(true); }
        } else if (refineLeft > 0 && now - lastSentAt >= Math.max(REFINE_MS, periodMs) - 2) {
            refineLeft--;
            send(true);
        }
    };
    worker.postMessage(Math.round(periodMs));

    (async () => {
        try {
            for (;;) {
                const { value, done } = await reader.read();
                if (done) break;
                if (stopped) { try { value.close(); } catch (e) { /* ignore */ } break; }
                if (last) { try { last.close(); } catch (e) { /* ignore */ } }
                last = value;
                const now = clock();
                const gap = now - lastNewAt;
                if (gap > 0 && gap < 250) srcMs = srcMs * 0.7 + gap * 0.3; // motion, not a still screen's rare refresh
                lastNewAt = now;
                srcTs = typeof value.timestamp === 'number' && isFinite(value.timestamp) ? value.timestamp : Math.round(now * 1000);
                repeatsLeft = PUSH_OUT;
                refineLeft = REFINE_MAX;
                send(false);
            }
        } catch (e) { /* the source ended or the reader was cancelled */ }
        stop();
    })();

    function stop() {
        if (stopped) return;
        stopped = true;
        try { worker.postMessage(0); } catch (e) { /* ignore */ }
        try { worker.terminate(); } catch (e) { /* ignore */ }
        try { reader.cancel().catch(() => {}); } catch (e) { /* ignore */ }
        try { writer.close().catch(() => {}); } catch (e) { /* ignore */ }
        try { generator.stop(); } catch (e) { /* ignore */ }
        if (last) { try { last.close(); } catch (e) { /* ignore */ } }
        last = null;
    }

    /** Changes the steady rate while sharing (a slow computer asks for less); 1-60 frames per second. */
    function setFps(n) {
        if (stopped) return;
        periodMs = 1000 / Math.max(1, Math.min(60, +n || STEADY_FPS));
        try { worker.postMessage(Math.round(periodMs)); } catch (e) { /* ignore */ }
    }

    return { track: generator, stop, stats, setFps };
}
