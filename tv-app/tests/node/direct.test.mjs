// Direct video (tv/direct.js): framing, reassembly, encoder choice, and the laptop's sender with fake
// WebCodecs, a fake track processor and a fake data channel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CHUNK_BYTES, DirectSender, FrameAssembler, HEADER_BYTES, KEY_EVERY_MS, PUSH_OUT, REFINE_DONE_BYTES, REFINE_MAX, REFINE_MS, chooseConfig,
    directBitrate, directSupported, encodeSize, packFrame, toBase64,
} from '../../../tv/direct.js';
import { readControl } from '../../../tv/cast.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const bytes = (n, seed = 1) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) & 255);

test('packFrame / FrameAssembler: one or many chunks, key flag, order, incomplete frames counted', () => {
    const small = bytes(1000);
    const m1 = packFrame(7, true, small, 1234);
    assert.equal(m1.length, 1);
    assert.equal(m1[0].byteLength, HEADER_BYTES + 1000);
    const asm = new FrameAssembler();
    const f1 = asm.push(m1[0]);
    assert.equal(f1.id, 7);
    assert.equal(f1.key, true);
    assert.equal(f1.timeMs, 1234);
    assert.deepEqual([...f1.data], [...small]);
    const big = bytes(CHUNK_BYTES * 2 + 5, 9);
    const m2 = packFrame(8, false, big, 99);
    assert.equal(m2.length, 3);
    assert.equal(asm.push(m2[0]), null);
    assert.equal(asm.push(m2[1]), null);
    const f2 = asm.push(m2[2]);
    assert.equal(f2.key, false);
    assert.deepEqual([...f2.data], [...big]);
    // A frame that never completes is dropped when the next one starts.
    const m3 = packFrame(9, false, bytes(CHUNK_BYTES + 10), 1);
    asm.push(m3[0]);
    const m4 = packFrame(10, true, bytes(10), 1);
    assert.equal(asm.push(m4[0]).id, 10);
    assert.equal(asm.incomplete, 1);
    assert.equal(asm.push(new ArrayBuffer(3)), null, 'too short');
    assert.equal(asm.push('text'), null, 'not binary');
});

test('toBase64 matches Buffer for small and big frames', () => {
    for (const n of [0, 1, 2, 3, 1000, 100000]) {
        const b = bytes(n, n);
        assert.equal(toBase64(b), Buffer.from(b).toString('base64'));
    }
});

test('encodeSize: at most 1920 x 1080 (or the TV limit), aspect kept, even sides', () => {
    assert.deepEqual(encodeSize(1366, 768), { width: 1366, height: 768 });
    assert.deepEqual(encodeSize(2560, 1440), { width: 1920, height: 1080 });
    assert.deepEqual(encodeSize(2880, 1800), { width: 1728, height: 1080 });
    assert.deepEqual(encodeSize(1365, 767), { width: 1364, height: 766 });
    assert.deepEqual(encodeSize(2560, 1440, 1280, 720), { width: 1280, height: 720 });
    assert.deepEqual(encodeSize(0, 0), { width: 1920, height: 1080 });
});

test('chooseConfig: hardware in the TV\'s codec order first, then software at full size and 30 fps (not 720p)', async () => {
    const asked = [];
    const VE = { isConfigSupported: async c => { asked.push(c.codec + ' ' + c.hardwareAcceleration); return { supported: c.hardwareAcceleration === 'prefer-hardware' && c.codec === 'vp09.00.41.08' }; } };
    const p = await chooseConfig(VE, ['avc', 'vp9', 'vp8'], 1920, 1080, 60);
    assert.equal(p.codec, 'vp9');
    assert.equal(p.hardware, true);
    assert.equal(p.small, false);
    assert.equal(p.config.latencyMode, 'realtime');
    assert.equal(p.config.contentHint, 'text', 'screen content: keep the text detail');
    assert.equal(p.config.bitrate, 8000000, 'hardware 1080p: 8 Mbps');
    assert.equal(asked[0], 'avc1.42E02A prefer-hardware', 'H.264 tried first');
    // A laptop without a hardware H.264 encoder (Linux Chrome, many school laptops): software H.264 at the full
    // 1920 x 1080 and 30 fps, 6 Mbps. Office TV 3.7-4.8 locked it to 1280 x 720 for the whole share.
    const swAsked = [];
    const sw = { isConfigSupported: async c => { swAsked.push(c); return { supported: c.hardwareAcceleration === 'no-preference' && c.codec.startsWith('avc') }; } };
    const q = await chooseConfig(sw, ['avc'], 1920, 1080, 60);
    assert.equal(q.hardware, false);
    assert.equal(q.small, false);
    assert.deepEqual([q.config.codec, q.config.width, q.config.height, q.config.framerate], ['avc1.42E028', 1920, 1080, 30]);
    assert.equal(q.config.bitrate, 6000000);
    assert.equal(q.config.contentHint, 'text');
    assert.deepEqual(q.config.avc, { format: 'annexb' });
    assert.ok(swAsked.every(c => c.contentHint === 'text'), 'every configuration says text');
    // Tier order: hardware 60 fps, hardware 30 fps, software full size, then the 720p ones.
    const all = [];
    await chooseConfig({ isConfigSupported: async c => { all.push(c); return { supported: false }; } }, ['avc'], 1920, 1080, 60);
    assert.deepEqual(all.map(c => [c.hardwareAcceleration === 'prefer-hardware' ? 'hw' : 'sw', c.height, c.framerate]
        .join(' ')).filter((x, i, a) => a.indexOf(x) === i), ['hw 1080 60', 'hw 1080 30', 'sw 1080 30', 'hw 720 30', 'sw 720 30']);
    // VP9 in software at full size: level 4.0.
    const vp9 = await chooseConfig({ isConfigSupported: async c => ({ supported: c.hardwareAcceleration === 'no-preference' && c.codec.startsWith('vp09') }) }, ['vp9'], 1920, 1080, 60);
    assert.deepEqual([vp9.config.codec, vp9.config.width, vp9.config.framerate], ['vp09.00.40.08', 1920, 30]);
    // An encoder that cannot do the full size at all (only 1280 x 720 in software) still gets 1280 x 720, last.
    const tiny = { isConfigSupported: async c => ({ supported: c.hardwareAcceleration === 'no-preference' && c.width <= 1280 }) };
    const r = await chooseConfig(tiny, ['avc'], 1920, 1080, 60);
    assert.deepEqual([r.hardware, r.small, r.config.width, r.config.height, r.config.framerate, r.config.bitrate], [false, true, 1280, 720, 30, 4000000]);
    assert.equal(await chooseConfig(sw, [], 1920, 1080, 60), null, 'nothing the TV can decode');
    assert.equal(await chooseConfig({ isConfigSupported: async () => { throw new Error('x'); } }, ['avc'], 1920, 1080, 60), null);
    assert.equal(await chooseConfig({ isConfigSupported: async () => ({ supported: false }) }, ['avc'], 1920, 1080, 60), null, 'no encoder at all');
});

test('directBitrate: hardware 8 Mbps at 1080p (less for a smaller screen), software full size 6 Mbps, 720p 4 Mbps', () => {
    assert.equal(directBitrate(true, false, 1920, 1080), 8000000);
    assert.equal(directBitrate(true, false, 1366, 768), Math.round(7e6 * (1366 * 768) / (1920 * 1080) + 1e6));
    assert.equal(directBitrate(true, false, 3840, 2160), 8000000, 'never more than 8 Mbps');
    assert.equal(directBitrate(false, false, 1920, 1080), 6000000);
    assert.equal(directBitrate(true, true, 1280, 720), 4000000);
    assert.equal(directBitrate(false, true, 1280, 720), 4000000);
});

test('directSupported needs VideoEncoder, MediaStreamTrackProcessor, VideoFrame and RTCPeerConnection', () => {
    const f = function () {};
    assert.equal(directSupported({ VideoEncoder: f, MediaStreamTrackProcessor: f, VideoFrame: f, RTCPeerConnection: f }), true);
    assert.equal(directSupported({ MediaStreamTrackProcessor: f, VideoFrame: f, RTCPeerConnection: f }), false);
    assert.equal(directSupported(null), false);
});

test('readControl accepts only the control messages', () => {
    assert.deepEqual(readControl('{"type":"native","v":1,"codecs":["avc"]}'), { type: 'native', v: 1, codecs: ['avc'] });
    assert.equal(readControl('{"type":"keyframe"}').type, 'keyframe');
    assert.equal(readControl('{"type":"stats"}'), null);
    assert.equal(readControl('bye'), null);
    assert.equal(readControl('{bad'), null);
});

// ---------- the sender with fakes ----------

class FakeFrame {
    constructor(src, init) {
        this.displayWidth = src.displayWidth;
        this.displayHeight = src.displayHeight;
        this.tag = src.tag;
        this.timestamp = init && typeof init.timestamp === 'number' ? init.timestamp : src.timestamp;
        this.closed = false;
        FakeFrame.open++;
    }
    close() { if (!this.closed) { this.closed = true; FakeFrame.open--; } }
}
FakeFrame.open = 0;

/**
 * supported: false = no encoder at all, or a function(config) -> boolean (default: hardware H.264 level 4.2 only).
 * Each encoder's deltaBytes(n) gives the size of the n-th encoded delta frame (default 2000 bytes).
 */
function fakeWindow({ supported = true } = {}) {
    const encoders = [];
    const ok = typeof supported === 'function' ? supported : c => supported && c.hardwareAcceleration === 'prefer-hardware' && c.codec === 'avc1.42E02A';
    class VideoEncoder {
        constructor({ output, error }) {
            this.output = output; this.error = error; this.state = 'unconfigured'; this.encodeQueueSize = 0; this.configs = []; this.encoded = [];
            this.deltaBytes = () => 2000;
            encoders.push(this);
        }
        static async isConfigSupported(c) { return { supported: ok(c) }; }
        configure(c) { this.configs.push(c); this.state = 'configured'; }
        encode(frame, opts) {
            this.encoded.push({ ts: frame.timestamp, key: !!(opts && opts.keyFrame), tag: frame.tag });
            const key = !!(opts && opts.keyFrame);
            const data = bytes(key ? 70000 : this.deltaBytes(this.encoded.length));
            const chunk = { type: key ? 'key' : 'delta', timestamp: frame.timestamp, byteLength: data.length, copyTo: d => d.set(data) };
            setTimeout(() => this.output(chunk), 1);
        }
        close() { this.state = 'closed'; }
    }
    let push;
    const queue = [];
    class MediaStreamTrackProcessor {
        constructor() {
            this.readable = { getReader: () => ({
                read: () => new Promise(res => { if (queue.length) res({ value: queue.shift(), done: false }); else push = res; }),
                cancel: async () => { if (push) push({ done: true }); },
            }) };
        }
    }
    const worker = { posted: [], onmessage: null, postMessage(m) { this.posted.push(m); }, terminate() { this.terminated = true; } };
    const w = {
        VideoEncoder, MediaStreamTrackProcessor, VideoFrame: FakeFrame, RTCPeerConnection: function () {},
        Worker: function () { return worker; },
    };
    const capture = (width, height, tag) => {
        const f = new FakeFrame({ displayWidth: width, displayHeight: height, timestamp: 0, tag });
        if (push) { const p = push; push = null; p({ value: f, done: false }); } else queue.push(f);
    };
    return { w, encoders, worker, capture };
}

function fakeChannel() {
    return { readyState: 'open', bufferedAmount: 0, sent: [], send(m) { this.sent.push(m); } };
}

test('DirectSender: key frame first, push-out repeats on a still screen, chunks on the channel, key frames on request', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const starts = [];
    const track = { getSettings: () => ({ width: 2560, height: 1440 }) };
    const d = new DirectSender({ track, dc, caps: { codecs: ['avc'], maxWidth: 1920, maxHeight: 1080, maxFps: 60 }, tickUrl: 'tick.js',
        window: w, onstart: (c, wd, h) => starts.push([c, wd, h]) });
    assert.equal(await d.start(), true);
    assert.deepEqual(starts, [['avc', 1920, 1080]]);
    assert.deepEqual(worker.posted, [17], 'ticks every frame period at 60 fps');
    const enc = encoders[0];
    assert.equal(enc.configs[0].avc.format, 'annexb');
    capture(1920, 1080);
    await sleep(10);
    assert.equal(enc.encoded.length, 1);
    assert.equal(enc.encoded[0].key, true, 'the first frame is a key frame');
    // A still screen: a few repeats push the picture out of the TV decoder at once (one per frame period)...
    for (let i = 0; i < 10; i++) { d.lastSentAt -= 20; worker.onmessage(); }
    assert.equal(enc.encoded.length, 1 + PUSH_OUT);
    // ...then a slower refinement, one repeat every REFINE_MS, while the repeats still come out big (2000 bytes
    // here), at most REFINE_MAX; then nothing more.
    for (let i = 0; i < 3 * REFINE_MAX; i++) { d.lastSentAt -= REFINE_MS; worker.onmessage(); await sleep(2); }
    assert.equal(enc.encoded.length, 1 + PUSH_OUT + REFINE_MAX);
    assert.ok(enc.encoded.every((e, i) => i === 0 || e.ts > enc.encoded[i - 1].ts), 'timestamps always increase');
    await sleep(10);
    // A 70 KB key frame goes out in two messages; the deltas in one each.
    assert.equal(dc.sent.length, 2 + PUSH_OUT + REFINE_MAX);
    const asm = new FrameAssembler();
    const frames = dc.sent.map(m => asm.push(m)).filter(Boolean);
    assert.equal(frames.length, 1 + PUSH_OUT + REFINE_MAX);
    assert.equal(frames[0].key, true);
    assert.equal(frames[0].data.length, 70000);
    // The TV asks for a key frame: the next frame is one.
    d.requestKey();
    d.lastSentAt -= 100;
    worker.onmessage();
    assert.equal(enc.encoded[enc.encoded.length - 1].key, true);
    // The shared window changed size: a new encoder size and a key frame.
    d.lastSentAt -= 100;
    capture(1280, 720);
    await sleep(10);
    assert.deepEqual(starts[starts.length - 1], ['avc', 1280, 720]);
    assert.equal(enc.encoded[enc.encoded.length - 1].key, true);
    const st = d.stats();
    assert.equal(st.codec, 'avc');
    assert.equal(st.hardware, true);
    d.stop();
    assert.equal(worker.terminated, true);
    assert.equal(FakeFrame.open, 0, 'no frame left open');
});

test('DirectSender: frames are skipped (before encoding) when the channel is behind; busy() only for a slow encoder', async () => {
    const { w, encoders, capture } = fakeWindow();
    const dc = fakeChannel();
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'] }, tickUrl: 'tick.js', window: w });
    assert.equal(await d.start(), true);
    capture(1920, 1080);
    await sleep(5);
    dc.bufferedAmount = 5e6;
    for (let i = 0; i < 12; i++) { capture(1920, 1080); await sleep(1); }
    assert.equal(encoders[0].encoded.length, 1, 'nothing encoded while the channel is full');
    assert.equal(d.busy(), false, 'the Wi-Fi being behind is not "this computer is busy" (no smaller picture)');
    // The encoder itself behind: that is busy.
    dc.bufferedAmount = 0;
    encoders[0].encodeQueueSize = 5;
    for (let i = 0; i < 12; i++) { capture(1920, 1080); await sleep(1); }
    assert.equal(d.busy(), true);
    assert.equal(d.busy(), false, 'the window starts again');
    d.stop();
});

test('DirectSender: no encoder for this TV -> start() is false; an encoder error falls back', async () => {
    const none = fakeWindow({ supported: false });
    const d = new DirectSender({ track: { getSettings: () => ({}) }, dc: fakeChannel(), caps: { codecs: ['avc'] }, window: none.w });
    assert.equal(await d.start(), false);
    const { w, encoders } = fakeWindow();
    const fails = [];
    const e = new DirectSender({ track: { getSettings: () => ({}) }, dc: fakeChannel(), caps: { codecs: ['avc'] }, window: w, onfail: r => fails.push(r) });
    assert.equal(await e.start(), true);
    encoders[0].error(new Error('GPU lost'));
    assert.equal(fails.length, 1);
    assert.match(fails[0], /GPU lost/);
    assert.equal(e.stopped, true);
});

test('DirectSender: a slide change skipped while the channel is busy is sent once the channel drains', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'] }, tickUrl: 'tick.js', window: w });
    assert.equal(await d.start(), true);
    capture(1920, 1080);
    await sleep(5);
    for (let i = 0; i < 5; i++) { d.lastSentAt -= 100; worker.onmessage(); } // push-out done, screen still
    const before = encoders[0].encoded.length;
    dc.bufferedAmount = 5e6;
    capture(1920, 1080); // the next slide, while the channel is full
    await sleep(5);
    worker.onmessage();
    assert.equal(encoders[0].encoded.length, before, 'skipped while full');
    dc.bufferedAmount = 0;
    d.lastSentAt -= 20; // one frame period later
    worker.onmessage(); // no new capture: the screen is still
    assert.equal(encoders[0].encoded.length, before + 1, 'the new slide goes out on the next tick');
    d.stop();
});

test('chooseConfig: a Chromebook encoder that refuses level 4.2 / 60 fps still gets hardware at 30 fps or 720p', async () => {
    const at30 = { isConfigSupported: async c => ({ supported: c.hardwareAcceleration === 'prefer-hardware' && c.codec === 'avc1.42E028' && c.framerate === 30 }) };
    const a = await chooseConfig(at30, ['avc'], 1920, 1080, 60);
    assert.deepEqual([a.hardware, a.config.width, a.config.height, a.config.framerate], [true, 1920, 1080, 30]);
    const at720 = { isConfigSupported: async c => ({ supported: c.hardwareAcceleration === 'prefer-hardware' && c.codec === 'avc1.42E01F' }) };
    const b = await chooseConfig(at720, ['avc'], 1920, 1080, 60);
    assert.deepEqual([b.hardware, b.config.width, b.config.height, b.config.framerate], [true, 1280, 720, 30]);
});

test('DirectSender: a key frame the TV asks for on a still screen is sent once the busy channel drains', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'] }, tickUrl: 'tick.js', window: w });
    assert.equal(await d.start(), true);
    capture(1920, 1080);
    await sleep(5);
    for (let i = 0; i < 10; i++) { d.lastSentAt -= 100; worker.onmessage(); } // push-out done, the screen is still
    const enc = encoders[0];
    const n = enc.encoded.length;
    dc.bufferedAmount = 5e6;
    d.requestKey();
    for (let i = 0; i < 5; i++) { d.lastSentAt -= 100; worker.onmessage(); }
    assert.equal(enc.encoded.length, n, 'nothing while the channel is full');
    dc.bufferedAmount = 0;
    worker.onmessage();
    assert.equal(enc.encoded.length, n + 1, 'the key frame goes on the next tick');
    assert.equal(enc.encoded[n].key, true);
    d.stop();
});

test('DirectSender: push-out repeats are not used up while the channel is full', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'] }, tickUrl: 'tick.js', window: w });
    assert.equal(await d.start(), true);
    capture(1920, 1080);
    await sleep(5);
    const n = encoders[0].encoded.length;
    dc.bufferedAmount = 5e6;
    for (let i = 0; i < 10; i++) { d.lastSentAt -= 100; worker.onmessage(); }
    dc.bufferedAmount = 0;
    for (let i = 0; i < 10; i++) { d.lastSentAt -= 20; worker.onmessage(); }
    assert.equal(encoders[0].encoded.length, n + PUSH_OUT, 'all the repeats still go out (refinement only comes REFINE_MS later)');
    d.stop();
});

test('DirectSender: refinement after the push-out repeats every REFINE_MS until two repeats are small; again after a key frame', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const logs = [];
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'] }, tickUrl: 'tick.js',
        window: w, log: (a, b) => logs.push(a + ' ' + (b || '')) });
    assert.equal(await d.start(), true);
    const enc = encoders[0];
    // The hardware encoder squeezed the change: the repeats come out big for a while, then small (nothing left to sharpen).
    // deltaBytes(n): the n-th encode (1 = the key frame); 2-4 = the push-out repeats, 5... = refinement.
    const sizes = [0, 0, 30000, 20000, 9000, 4000, 2500, 1200, 900, 800, 700];
    enc.deltaBytes = n => (n < sizes.length ? sizes[n] : 600);
    capture(1920, 1080);
    await sleep(5);
    assert.equal(enc.encoded.length, 1);
    const tick = async ms => { d.lastSentAt -= ms; worker.onmessage(); await sleep(3); };
    for (let i = 0; i < PUSH_OUT; i++) await tick(20);
    assert.equal(enc.encoded.length, 1 + PUSH_OUT);
    await tick(20);
    await tick(100);
    assert.equal(enc.encoded.length, 1 + PUSH_OUT, 'no refinement before REFINE_MS');
    await tick(100);
    assert.equal(enc.encoded.length, 2 + PUSH_OUT, 'a refinement repeat REFINE_MS after the last frame');
    for (let i = 0; i < 20; i++) await tick(REFINE_MS);
    // Refinement 4000, 2500, 1200, 900: two in a row below REFINE_DONE_BYTES end it.
    assert.ok(sizes[7] < REFINE_DONE_BYTES && sizes[8] < REFINE_DONE_BYTES && sizes[6] >= REFINE_DONE_BYTES);
    assert.equal(enc.encoded.length, 8, 'stopped after two small repeats: ' + enc.encoded.length);
    assert.ok(enc.encoded.every(e => !e.key || e === enc.encoded[0]), 'repeats are delta frames');
    assert.ok(logs.some(l => /^direct-bytes 70000k 30000 20000 9000 4000 2500 1200 900$/.test(l)), 'bytes per frame in the console: ' + logs.join(' | '));
    // The TV asks for a key frame on the still screen: it is sent, pushed out, then refined again.
    enc.deltaBytes = () => 2000;
    d.requestKey();
    await tick(20);
    assert.equal(enc.encoded[8].key, true);
    for (let i = 0; i < 3; i++) await tick(20);
    assert.equal(enc.encoded.length, 10, 'the key frame and one push-out repeat');
    for (let i = 0; i < 3 * REFINE_MAX; i++) await tick(REFINE_MS);
    assert.equal(enc.encoded.length, 10 + REFINE_MAX, 'refined again (big repeats: REFINE_MAX times)');
    // The 30 s key frame on the next change: refined again too.
    d.lastKeyAt -= KEY_EVERY_MS + 1;
    await tick(100);
    capture(1920, 1080);
    await sleep(5);
    const k = enc.encoded.length;
    assert.equal(enc.encoded[k - 1].key, true, 'the safety key frame');
    for (let i = 0; i < PUSH_OUT; i++) await tick(20);
    for (let i = 0; i < 3 * REFINE_MAX; i++) await tick(REFINE_MS);
    assert.equal(enc.encoded.length, k + PUSH_OUT + REFINE_MAX);
    // Small repeats from the start (a blinking cursor): no refinement at all.
    enc.deltaBytes = () => 300;
    await tick(100);
    capture(1920, 1080);
    await sleep(5);
    const m = enc.encoded.length;
    for (let i = 0; i < PUSH_OUT; i++) await tick(20);
    for (let i = 0; i < 10; i++) await tick(REFINE_MS);
    assert.equal(enc.encoded.length, m + PUSH_OUT, 'small push-out repeats: nothing to refine');
    d.stop();
    assert.equal(FakeFrame.open, 0);
});

test('DirectSender: setFps lowers the frame rate without reconfiguring the encoder; the newest frame goes out on the next tick', async () => {
    const { w, encoders, worker, capture } = fakeWindow();
    const dc = fakeChannel();
    const starts = [];
    const d = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc, caps: { codecs: ['avc'], maxFps: 60 }, tickUrl: 'tick.js',
        window: w, onstart: (c, wd, h) => starts.push([c, wd, h]) });
    assert.equal(await d.start(), true);
    const enc = encoders[0];
    assert.equal(d.fps, 60);
    capture(1920, 1080, 'a');
    await sleep(5);
    assert.equal(enc.encoded.length, 1);
    d.setFps(30);
    assert.equal(d.fps, 30);
    assert.equal(worker.posted[worker.posted.length - 1], 33, 'the tick follows the frame rate');
    d.lastSentAt = performance.now() - 20; // 20 ms after the last frame: fine at 60 fps, too soon at 30
    capture(1920, 1080, 'b');
    capture(1920, 1080, 'c');
    await sleep(5);
    assert.equal(enc.encoded.length, 1, 'too soon at 30 fps: not encoded yet');
    worker.onmessage();
    assert.equal(enc.encoded.length, 1, 'still too soon');
    d.lastSentAt -= 20;
    worker.onmessage();
    assert.equal(enc.encoded.length, 2);
    assert.equal(enc.encoded[1].tag, 'c', 'the newest frame');
    assert.equal(enc.encoded[1].key, false, 'no key frame for a new frame rate');
    assert.deepEqual(starts, [['avc', 1920, 1080]], 'the encoder (and the TV decoder) never restarts');
    assert.equal(enc.configs.length, 1);
    d.setFps(15);
    assert.equal(d.fps, 15);
    d.setFps(60);
    assert.equal(d.fps, 60);
    assert.equal(worker.posted[worker.posted.length - 1], 17);
    assert.equal(d.busy(), false, 'frames held back for the frame rate are not "busy"');
    d.stop();
    // A software encoder set up for 30 fps never goes faster, whatever is asked.
    const sw = fakeWindow({ supported: c => c.hardwareAcceleration === 'no-preference' });
    const e = new DirectSender({ track: { getSettings: () => ({ width: 1920, height: 1080 }) }, dc: fakeChannel(), caps: { codecs: ['avc'], maxFps: 60 },
        tickUrl: 'tick.js', window: sw.w });
    e.setFps(60); // before start: remembered
    assert.equal(await e.start(), true);
    assert.equal(e.fps, 30);
    assert.deepEqual(sw.worker.posted, [33]);
    e.stop();
});

test('DirectSender: software at full size keeps the capture untouched; only a 1280 x 720 encoder limits it, and stop() undoes that', async () => {
    const track = () => {
        const t = { calls: [], readyState: 'live', getSettings: () => ({ width: 1920, height: 1080 }),
            getConstraints: () => ({ width: { ideal: 1920, max: 1920 }, height: { ideal: 1080, max: 1080 }, frameRate: { ideal: 60, max: 60 } }) };
        t.applyConstraints = async c => { t.calls.push(c); };
        return t;
    };
    // No hardware encoder: software 1920 x 1080 at 30 fps, the capture is not limited.
    const sw = fakeWindow({ supported: c => c.hardwareAcceleration === 'no-preference' && c.codec.startsWith('avc') });
    const t1 = track();
    const starts = [];
    const a = new DirectSender({ track: t1, dc: fakeChannel(), caps: { codecs: ['avc'], maxFps: 60 }, window: sw.w, onstart: (c, wd, h) => starts.push([c, wd, h]) });
    assert.equal(await a.start(), true);
    assert.deepEqual(starts, [['avc', 1920, 1080]]);
    assert.equal(sw.encoders[0].configs[0].bitrate, 6000000);
    assert.equal(sw.encoders[0].configs[0].contentHint, 'text');
    assert.equal(a.small, false);
    assert.equal(a.constrained, false);
    assert.deepEqual(t1.calls, [], 'the capture keeps its full size');
    // The shared window grows: still the full size, never 1280 x 720.
    sw.capture(1920, 1080);
    await sleep(5);
    sw.capture(1680, 1050);
    await sleep(5);
    assert.deepEqual(starts[starts.length - 1], ['avc', 1680, 1050]);
    a.stop();
    assert.deepEqual(t1.calls, []);
    // Only 1280 x 720 in software: the capture is limited while it runs, and gets its full size back after.
    const tiny = fakeWindow({ supported: c => c.hardwareAcceleration === 'no-preference' && c.width <= 1280 });
    const t2 = track();
    const b = new DirectSender({ track: t2, dc: fakeChannel(), caps: { codecs: ['avc'], maxFps: 60 }, window: tiny.w });
    assert.equal(await b.start(), true);
    assert.equal(b.small, true);
    assert.equal(b.constrained, true);
    assert.deepEqual(t2.calls, [{ width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } }]);
    assert.equal(tiny.encoders[0].configs[0].bitrate, 4000000);
    const st = b.stats();
    assert.deepEqual([st.width, st.height, st.fullWidth, st.fullHeight, st.small, st.maxFps], [1280, 720, 1920, 1080, true, 30]);
    b.setFps(20);
    b.stop();
    assert.deepEqual(t2.calls[1], { width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 20 } }, 'full size again, at the rate asked for');
});
