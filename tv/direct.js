// Office TV "direct video" (PROTOCOL.md section 8): the laptop encodes the shared screen itself with WebCodecs
// (hardware H.264 where the computer has it) and sends the encoded frames over a WebRTC data channel; the TV app
// decodes them with its own low-latency hardware decoder straight onto the screen. This avoids the TV
// WebView's video path (no low-latency decoding, every frame drawn through the page at 4K), which caused most
// of the delay on interactive panels. Used only when both sides support it; otherwise the normal WebRTC
// picture is used, so every laptop and every TV keeps working.
//
// Wire format on the 'otv-video' channel (binary, ordered, reliable): one or more messages per encoded frame,
// each = 16-byte header + up to CHUNK_BYTES of the frame:
//   u8 type (1) | u8 flags (bit 0: key frame) | u16 chunk index | u16 chunk count | u16 reserved |
//   u32 frame id | u32 laptop time (ms, wraps)            -- all little-endian
// Control messages go over the existing 'otv' channel as JSON:
//   TV -> laptop  {type:'native', v:1, codecs:['avc','vp9','vp8'], maxWidth, maxHeight, maxFps}  (or {type:'native', off:true})
//   laptop -> TV  {type:'video', v:1, state:'start', codec:'avc'|'vp9'|'vp8', width, height}  /  {type:'video', v:1, state:'stop'}
//   TV -> laptop  {type:'keyframe'}

export const HEADER_BYTES = 16;
/** Below every browser's data channel message limit (64 KiB when the other side does not say). */
export const CHUNK_BYTES = 60000;
/** Encoded data waiting in the channel beyond this means the link is behind: skip frames (before encoding).
 * Small on purpose: everything queued here is delay on the TV (1.5 MB was ~1.3 s on school Wi-Fi). */
export const MAX_BUFFERED = 200000;
/** A key frame at least this often while frames flow, so a lost frame never freezes the TV for long. */
export const KEY_EVERY_MS = 30000; // the channel is reliable: key frames are big, so only as a safety net
/** Repeats of the newest frame after each change: they push it out of the TV decoder at once. */
export const PUSH_OUT = 3;
/**
 * Still-screen refinement: after the push-out repeats, the same picture is encoded again every REFINE_MS until
 * two repeats in a row come out smaller than REFINE_DONE_BYTES (the encoder has nothing left to sharpen), at
 * most REFINE_MAX times. A laptop's hardware encoder squeezes the frame right after a page change (and every
 * key frame) into its per-frame budget, so without this a blurry first picture could stay until the mouse moved.
 * Restarted after every new frame and every key frame. Costs at most REFINE_MAX small frames per change.
 */
export const REFINE_MS = 200;
export const REFINE_MAX = 10;
export const REFINE_DONE_BYTES = 1500;
/** The reduced size, only for a laptop that cannot encode the full size at all (neither hardware nor software). */
export const SMALL_W = 1280;
export const SMALL_H = 720;

/** Splits one encoded frame into channel messages. */
export function packFrame(frameId, key, data, timeMs, chunkBytes = CHUNK_BYTES) {
    const count = Math.max(1, Math.ceil(data.length / chunkBytes));
    const out = [];
    for (let i = 0; i < count; i++) {
        const part = data.subarray(i * chunkBytes, Math.min(data.length, (i + 1) * chunkBytes));
        const buf = new ArrayBuffer(HEADER_BYTES + part.length);
        const v = new DataView(buf);
        v.setUint8(0, 1);
        v.setUint8(1, key ? 1 : 0);
        v.setUint16(2, i, true);
        v.setUint16(4, count, true);
        v.setUint16(6, 0, true);
        v.setUint32(8, frameId >>> 0, true);
        v.setUint32(12, (timeMs >>> 0), true);
        new Uint8Array(buf, HEADER_BYTES).set(part);
        out.push(buf);
    }
    return out;
}

/** TV side: puts the messages of a frame back together. push() returns {id, key, data, timeMs} when complete. */
export class FrameAssembler {
    constructor() {
        this.id = -1;
        this.parts = [];
        this.got = 0;
        this.count = 0;
        this.key = false;
        this.timeMs = 0;
        this.incomplete = 0; // frames that never completed (a newer one started first)
    }

    push(buf) {
        if (!(buf instanceof ArrayBuffer) || buf.byteLength < HEADER_BYTES) return null;
        const v = new DataView(buf);
        if (v.getUint8(0) !== 1) return null;
        const key = (v.getUint8(1) & 1) === 1;
        const index = v.getUint16(2, true);
        const count = v.getUint16(4, true);
        const id = v.getUint32(8, true);
        if (count < 1 || index >= count) return null;
        if (id !== this.id) {
            if (this.got && this.got < this.count) this.incomplete++;
            this.id = id;
            this.parts = new Array(count);
            this.got = 0;
            this.count = count;
            this.key = key;
            this.timeMs = v.getUint32(12, true);
        }
        if (this.parts[index]) return null;
        this.parts[index] = new Uint8Array(buf, HEADER_BYTES);
        this.got++;
        if (this.got < this.count) return null;
        let len = 0;
        for (const p of this.parts) len += p.length;
        const data = new Uint8Array(len);
        let at = 0;
        for (const p of this.parts) { data.set(p, at); at += p.length; }
        this.parts = [];
        this.got = 0;
        return { id, key: this.key, data, timeMs: this.timeMs };
    }
}

/** Standard base64 of bytes (for the TV app's bridge), in slices so big key frames do not overflow the stack. */
export function toBase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
}

/** True when this browser can encode the screen itself (Chrome/Edge 94+ on Windows, macOS, ChromeOS, Linux). */
export function directSupported(w = globalThis) {
    return !!w && typeof w.VideoEncoder === 'function' && typeof w.MediaStreamTrackProcessor === 'function'
        && typeof w.VideoFrame === 'function' && typeof w.RTCPeerConnection === 'function';
}

const CODEC_STRINGS = {
    // Constrained Baseline level 4.2 covers 1080p at 60 fps; Main and High as fallbacks for picky encoders.
    avc: ['avc1.42E02A', 'avc1.4D402A', 'avc1.64002A'],
    vp9: ['vp09.00.41.08'],
    vp8: ['vp8'],
};
// Chromebook and other laptop encoders often refuse level 4.2 / 60 fps but take 30 fps (level 4.0) or 720p (3.1).
const AVC_40 = ['avc1.42E028', 'avc1.4D4028', 'avc1.640028'];
const AVC_31 = ['avc1.42E01F', 'avc1.4D401F', 'avc1.64001F'];
/** Hardware at full size and 30 fps. */
const HW_30 = { avc: AVC_40, vp9: CODEC_STRINGS.vp9, vp8: CODEC_STRINGS.vp8 };
/** Software at full size and 30 fps (level 4.0). */
const SW_30 = { avc: AVC_40, vp9: ['vp09.00.40.08'], vp8: ['vp8'] };
/** Hardware at 1280 x 720. */
const HW_720 = { avc: AVC_31, vp9: CODEC_STRINGS.vp9, vp8: CODEC_STRINGS.vp8 };

const even = n => Math.max(16, Math.floor(n / 2) * 2);

/** The encode size: the captured size, at most the TV's limit (default 1920 x 1080), aspect kept, even sides. */
export function encodeSize(srcW, srcH, maxW = 1920, maxH = 1080) {
    if (!(srcW > 0) || !(srcH > 0)) return { width: even(maxW), height: even(maxH) };
    const s = Math.min(1, maxW / srcW, maxH / srcH);
    return { width: even(srcW * s), height: even(srcH * s) };
}

/**
 * Bits per second for an encoder configuration: hardware at full size about 8 Mbps at 1920 x 1080 (less for a
 * smaller screen), software at full size 6 Mbps, the reduced 1280 x 720 sizes 4 Mbps. The data channel is not
 * rate-adapted to the Wi-Fi (frames are skipped when it is behind), so this only sets how sharp each frame is.
 */
export function directBitrate(hardware, small, width, height) {
    if (small) return 4000000;
    if (!hardware) return 6000000;
    return Math.round(7e6 * Math.min(1, (width * height) / (1920 * 1080)) + 1e6);
}

/**
 * Picks the first encoder configuration this browser supports, every codec the TV can decode in the TV's order:
 * (1) hardware at full size and the TV's frame rate, (2) hardware at full size and 30 fps (Chromebook encoders
 * that refuse level 4.2 / 60 fps), (3) software at full size and 30 fps (a laptop without a hardware H.264
 * encoder: still sharp text, fewer frames), then only as a last resort (4) hardware and (5) software at 1280 x 720.
 * Every configuration says contentHint 'text' (browsers that do not know it ignore it): screen content keeps
 * its fine detail. Returns {codec, config, hardware, small} or null; small = one of the reduced 720p sizes.
 */
export async function chooseConfig(VE, tvCodecs, width, height, fps) {
    const codecs = (Array.isArray(tvCodecs) ? tvCodecs : []).filter(c => CODEC_STRINGS[c]);
    const tries = [];
    const small = encodeSize(width, height, SMALL_W, SMALL_H);
    const at30 = Math.min(30, fps);
    const tier = (table, hw, w, h, f, isSmall) => {
        for (const c of codecs) for (const s of table[c]) tries.push({ c, s, hw, width: w, height: h, fps: f, small: isSmall });
    };
    tier(CODEC_STRINGS, true, width, height, fps, false);
    tier(HW_30, true, width, height, at30, false);
    tier(SW_30, false, width, height, at30, false);
    tier(HW_720, true, small.width, small.height, at30, true);
    tier(CODEC_STRINGS, false, small.width, small.height, at30, true);
    for (const t of tries) {
        const config = {
            codec: t.s, width: t.width, height: t.height, framerate: t.fps,
            bitrate: directBitrate(t.hw, t.small, t.width, t.height),
            latencyMode: 'realtime',
            hardwareAcceleration: t.hw ? 'prefer-hardware' : 'no-preference',
            contentHint: 'text',
        };
        if (t.c === 'avc') config.avc = { format: 'annexb' };
        try {
            const r = await VE.isConfigSupported(config);
            if (r && r.supported) return { codec: t.c, config, hardware: t.hw, small: t.small };
        } catch (e) { /* try the next one */ }
    }
    return null;
}

/** The largest number in a constraint value (a number, or {max} / {exact} / {ideal}), or 0. */
function constraintMax(v) {
    if (typeof v === 'number' && v > 0) return v;
    if (!v || typeof v !== 'object') return 0;
    for (const k of ['max', 'exact', 'ideal']) if (typeof v[k] === 'number' && v[k] > 0) return v[k];
    return 0;
}

/**
 * Laptop side of direct video. new DirectSender({track, dc (the 'otv-video' channel), caps (the TV's
 * 'native' message), tickUrl, onstart(codec, width, height), onfail(reason), log}).start() -> Promise<boolean>.
 * requestKey() forces a key frame; setFps(n) lowers (or raises again) the frame rate without touching the encoder;
 * stop() ends it; stats() -> numbers for the info panel; busy() is true when the encoder itself fell behind lately.
 * The picture always keeps its full size (up to the TV's limit). Only a laptop that cannot encode the full size
 * at all, in hardware or software, gets 1280 x 720 (small); its capture is then limited too (constrained) and
 * stop() gives the track its full size back.
 */
export class DirectSender {
    constructor({ track, dc, caps, tickUrl, onstart, onfail, log, window: w } = {}) {
        this.track = track;
        this.dc = dc;
        this.caps = caps || {};
        this.tickUrl = tickUrl;
        this.onstart = onstart;
        this.onfail = onfail;
        this._log = log || (() => {});
        this._w = w || globalThis;
        this.stopped = false;
        this.encoder = null;
        this.config = null;
        this.codec = '';
        this.hardware = null;
        this.small = false;       // one of the reduced 1280 x 720 configurations (no encoder for the full size)
        this.constrained = false; // the capture track was limited to 1280 x 720 for it (undone by stop())
        this.fullWidth = 0;       // the size a full-size encoder gets from this screen (the TV's limit applied)
        this.fullHeight = 0;
        this.frameId = 0;
        this.needKey = true;
        this.lastKeyAt = 0;
        this.last = null;
        this.repeatsLeft = 0;
        this.refineLeft = 0;      // still-screen refinement repeats left for the newest picture
        this.lastSentAt = 0;
        this.ts = 0;
        this._wantFps = 0;        // setFps(): the frame rate asked for (0 = as fast as the encoder and the TV go)
        this._gen = 0;            // which picture the encoded chunks belong to (new frame or key frame)
        this._smallRun = 0;       // repeats in a row that came out below REFINE_DONE_BYTES
        this._cycle = [];         // bytes of the newest picture and its repeats, for the console
        this._refined = 0;
        this._logged = true;
        this.counts = { offered: 0, encoded: 0, skipped: 0, bytes: 0, encodeMsSum: 0, encodeN: 0, at: Date.now() };
        this.window = { offered: 0, skipped: 0, cpu: 0 };
        this._pending = new Map(); // timestamp -> {t0 (encode() call time), gen, repeat}
    }

    _tvFps() {
        return Math.max(1, Math.min(60, this.caps.maxFps || 60));
    }

    /** Frames per second sent at most: the TV's limit, the encoder's own, and setFps(). */
    get fps() {
        let f = this._tvFps();
        if (this.config && this.config.framerate > 0) f = Math.min(f, this.config.framerate);
        else if (this.hardware === false) f = Math.min(f, 30);
        if (this._wantFps > 0) f = Math.min(f, this._wantFps);
        return Math.max(1, f);
    }

    async start() {
        const w = this._w;
        const settings = (typeof this.track.getSettings === 'function' && this.track.getSettings()) || {};
        const size = encodeSize(settings.width, settings.height, this.caps.maxWidth || 1920, this.caps.maxHeight || 1080);
        this.fullWidth = size.width;
        this.fullHeight = size.height;
        // The encoder is set up for the TV's full rate: setFps() only ever lowers what is sent, never the setup.
        const pick = await chooseConfig(w.VideoEncoder, this.caps.codecs, size.width, size.height, this._tvFps());
        if (!pick || this.stopped) return false;
        this.codec = pick.codec;
        this.hardware = pick.hardware;
        this.small = !!pick.small;
        if (this.small && typeof this.track.applyConstraints === 'function') {
            // No encoder for the full size: 1280 x 720 at 30 fps, scaled at capture where it is cheap.
            let before = {};
            try { before = (typeof this.track.getConstraints === 'function' && this.track.getConstraints()) || {}; } catch (e) { /* none */ }
            this._unconstrain = {
                width: constraintMax(before.width) || 1920, height: constraintMax(before.height) || 1080,
                fps: constraintMax(before.frameRate) || 60,
            };
            this.constrained = true;
            try {
                await this.track.applyConstraints({ width: { max: SMALL_W }, height: { max: SMALL_H }, frameRate: { max: Math.min(30, this.fps) } });
            } catch (e) { this.constrained = false; /* the browser keeps the size */ }
        }
        if (this.stopped) return false;
        if (!this._configure(pick.config)) return false;
        this._log('direct', pick.config.codec + ' ' + pick.config.width + 'x' + pick.config.height + '@' + pick.config.framerate
            + (pick.hardware ? ' hardware' : ' software') + ' ' + Math.round(pick.config.bitrate / 1e5) / 10 + 'Mbps');
        try {
            this.processor = new w.MediaStreamTrackProcessor({ track: this.track, maxBufferSize: 1 });
            this.reader = this.processor.readable.getReader();
        } catch (e) {
            this._fail('processor');
            return false;
        }
        if (this.tickUrl && typeof w.Worker === 'function') {
            try {
                this.worker = new w.Worker(this.tickUrl);
                this.worker.onmessage = () => this._tick();
                this.worker.postMessage(Math.round(1000 / this.fps));
            } catch (e) { this.worker = null; }
        }
        this._readLoop();
        return true;
    }

    _configure(config) {
        const w = this._w;
        try {
            if (!this.encoder) {
                this.encoder = new w.VideoEncoder({
                    output: (chunk, meta) => this._output(chunk, meta),
                    error: e => this._fail('encoder ' + (e && e.message ? e.message : e)),
                });
            }
            this.encoder.configure(config);
        } catch (e) {
            this._fail('configure ' + (e && e.message ? e.message : e));
            return false;
        }
        this.config = config;
        this.needKey = true;
        if (typeof this.onstart === 'function') {
            try { this.onstart(this.codec, config.width, config.height); } catch (e) { /* ignore */ }
        }
        return true;
    }

    async _readLoop() {
        try {
            for (;;) {
                const { value: frame, done } = await this.reader.read();
                if (done || this.stopped) { if (frame) frame.close(); break; }
                this._onFrame(frame);
            }
        } catch (e) { /* the track ended or stop() cancelled the reader */ }
    }

    _onFrame(frame) {
        this.counts.offered++;
        this.window.offered++;
        // The shared window changed size: a new encoder size (and a key frame) instead of a stretched picture.
        const size = this.small ? encodeSize(frame.displayWidth, frame.displayHeight, SMALL_W, SMALL_H)
            : encodeSize(frame.displayWidth, frame.displayHeight, this.caps.maxWidth || 1920, this.caps.maxHeight || 1080);
        if (this.config && (size.width !== this.config.width || size.height !== this.config.height)) {
            const bitrate = directBitrate(this.hardware, this.small, size.width, size.height);
            if (!this.small) { this.fullWidth = size.width; this.fullHeight = size.height; }
            if (!this._configure(Object.assign({}, this.config, size, { bitrate }))) { frame.close(); return; }
        }
        if (this.last) this.last.close();
        this.last = frame;
        this.repeatsLeft = PUSH_OUT;
        this._newPicture();
        this._skipCounted = false;
        this.fresh = true; // not on the TV yet: a slide change skipped now is retried on the next tick
        // Sooner than the frame rate allows (a busy laptop, or a 30 fps encoder): the next tick sends the newest
        // frame. Nothing is reconfigured, so the TV's decoder never restarts for a lower frame rate.
        if (this._tooSoon()) return;
        this._encode(false);
    }

    /** A new picture (a new frame, or a key frame): push it out and refine it again. */
    _newPicture() {
        this._gen++;
        this.refineLeft = REFINE_MAX;
        this._smallRun = 0;
        this._cycle = [];
        this._refined = 0;
        this._logged = false;
    }

    _tooSoon() {
        return performance.now() - this.lastSentAt < 1000 / this.fps - 2;
    }

    _tick() {
        if (this.stopped || !this.last) return;
        // The newest picture, or a key frame the TV asked for, was skipped (or came too soon): send it as soon as
        // the link and the frame rate allow. (On a still screen no new frame comes to carry it, and the TV waits
        // for that key frame.)
        if (this.fresh || this.needKey) {
            if (!this._tooSoon()) this._encode(false);
            return;
        }
        if (this.repeatsLeft > 0) {
            if (this._tooSoon()) return;
            if (this._encode(true)) this.repeatsLeft--; // a skipped repeat is not used up
            return;
        }
        // A still screen: the same picture again every REFINE_MS, so the encoder can sharpen what its first
        // try squeezed, until two repeats in a row come out small (_output) or REFINE_MAX were sent.
        if (this.refineLeft > 0 && performance.now() - this.lastSentAt >= REFINE_MS - 2) {
            if (this._encode(true)) { this.refineLeft--; this._refined++; }
        }
    }

    /**
     * Encodes the newest frame (again, for a repeat). Skips it when the encoder or the network is behind.
     * true = handed to the encoder.
     */
    _encode(repeat) {
        const enc = this.encoder;
        if (!enc || enc.state !== 'configured' || !this.last) return false;
        const cpu = enc.encodeQueueSize > 1;
        if (cpu || (this.dc && this.dc.bufferedAmount > MAX_BUFFERED)) {
            if (!repeat && !this._skipCounted) {
                this.counts.skipped++;
                this.window.skipped++;
                if (cpu) this.window.cpu++;
                this._skipCounted = true;
            }
            return false; // skipped before encoding: nothing is corrupted, the next frame carries on
        }
        const now = performance.now();
        const key = this.needKey || now - this.lastKeyAt > KEY_EVERY_MS;
        this.ts = Math.max(this.ts + 1, Math.round(now * 1000));
        let f;
        try { f = new this._w.VideoFrame(this.last, { timestamp: this.ts }); } catch (e) { return false; }
        try {
            // A key frame starts the picture from scratch (rate control too): refine it again on a still screen.
            if (key) this._newPicture();
            this._pending.set(this.ts, { t0: now, gen: this._gen, repeat });
            enc.encode(f, { keyFrame: key });
            if (key) { this.needKey = false; this.lastKeyAt = now; }
            this.lastSentAt = now;
            this.fresh = false;
            this._skipCounted = false;
            return true;
        } catch (e) {
            this._fail('encode ' + (e && e.message ? e.message : e));
            return false;
        } finally {
            f.close();
        }
    }

    _output(chunk) {
        if (this.stopped || !this.dc || this.dc.readyState !== 'open') return;
        const p = this._pending.get(chunk.timestamp);
        if (p !== undefined) {
            this._pending.delete(chunk.timestamp);
            this.counts.encodeMsSum += performance.now() - p.t0;
            this.counts.encodeN++;
            if (p.gen === this._gen) this._refineOutput(chunk, p.repeat);
        }
        if (this._pending.size > 120) this._pending.clear();
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const id = ++this.frameId;
        try {
            for (const m of packFrame(id, chunk.type === 'key', data, performance.now())) this.dc.send(m);
            this.counts.encoded++;
            this.counts.bytes += data.length;
        } catch (e) {
            // The channel refused (queue full or closing): the TV will miss this frame, so start again from a key frame.
            this.needKey = true;
        }
    }

    /** Refinement bookkeeping for a chunk of the newest picture; logs the bytes per frame once it is done. */
    _refineOutput(chunk, repeat) {
        if (this._cycle.length < 20) this._cycle.push(chunk.byteLength + (chunk.type === 'key' ? 'k' : ''));
        if (!repeat) return;
        // Two small repeats in a row: the encoder has nothing left to sharpen, the TV shows the final picture.
        this._smallRun = chunk.type !== 'key' && chunk.byteLength < REFINE_DONE_BYTES ? this._smallRun + 1 : 0;
        if (this._smallRun >= 2) this.refineLeft = 0;
        if (this.refineLeft <= 0 && this.repeatsLeft <= 0 && !this._logged) {
            this._logged = true;
            // Only pictures that needed refining (a page or slide change), not a blinking cursor.
            if (this._refined > 0) this._log('direct-bytes', this._cycle.join(' '));
        }
    }

    requestKey() {
        this.needKey = true;
        if (this.last && this.repeatsLeft <= 0) this.repeatsLeft = 1; // a still screen: send the key frame now
    }

    /**
     * Frames per second for a busy laptop (CastSender._adapt): at most n, never more than the encoder was set up
     * for. Frames that come sooner are not encoded (the newest one goes out on the next tick). The encoder is not
     * reconfigured, so the TV's decoder does not restart and no key frame is needed.
     */
    setFps(n) {
        const f = Math.round(+n);
        this._wantFps = f > 0 ? Math.min(60, f) : 0;
        if (this.worker) {
            try { this.worker.postMessage(Math.round(1000 / this.fps)); } catch (e) { /* ignore */ }
        }
    }

    /**
     * True when the encoder itself (this computer) made a quarter or more of the frames be skipped since the last
     * call. Frames skipped because the Wi-Fi was behind do not count: a lower frame rate would not help.
     */
    busy() {
        const w = this.window;
        const b = w.offered >= 10 && w.cpu / w.offered >= 0.25;
        this.window = { offered: 0, skipped: 0, cpu: 0 };
        return b;
    }

    /**
     * {codec, width, height (the encode size), fullWidth, fullHeight (what a full-size encoder would send), small,
     * maxFps, fps, bitrate, encodeMs, hardware, skipped} since the last call.
     */
    stats() {
        const c = this.counts;
        const now = Date.now();
        const secs = Math.max(0.001, (now - c.at) / 1000);
        const out = {
            codec: this.codec, width: this.config ? this.config.width : 0, height: this.config ? this.config.height : 0,
            fullWidth: this.fullWidth, fullHeight: this.fullHeight, small: this.small, maxFps: this.fps,
            fps: c.encoded / secs, bitrate: c.bytes * 8 / secs, encodeMs: c.encodeN ? c.encodeMsSum / c.encodeN : null,
            hardware: this.hardware, skipped: c.skipped,
        };
        this.counts = { offered: 0, encoded: 0, skipped: 0, bytes: 0, encodeMsSum: 0, encodeN: 0, at: now };
        return out;
    }

    _fail(reason) {
        if (this.stopped) return;
        this._log('direct-failed', reason);
        this.stop();
        if (typeof this.onfail === 'function') {
            try { this.onfail(reason); } catch (e) { /* ignore */ }
        }
    }

    stop() {
        if (this.stopped) return;
        this.stopped = true;
        if (this.worker) { try { this.worker.postMessage(0); this.worker.terminate(); } catch (e) { /* ignore */ } }
        if (this.reader) { try { this.reader.cancel().catch(() => {}); } catch (e) { /* ignore */ } }
        if (this.encoder) { try { if (this.encoder.state !== 'closed') this.encoder.close(); } catch (e) { /* ignore */ } }
        if (this.last) { try { this.last.close(); } catch (e) { /* ignore */ } }
        this.last = null;
        // The 1280 x 720 limit was only for this encoder: the WebRTC picture gets the full size again.
        const t = this.track;
        const u = this._unconstrain;
        if (this.constrained && u && t && t.readyState !== 'ended' && typeof t.applyConstraints === 'function') {
            const c = { width: { max: u.width }, height: { max: u.height }, frameRate: { max: this._wantFps || u.fps } };
            try { Promise.resolve(t.applyConstraints(c)).catch(() => {}); } catch (e) { /* ignore */ }
        }
    }
}
