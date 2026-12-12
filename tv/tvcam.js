// The TV's camera in the laptop's video meetings (Google Meet, Zoom, Microsoft Teams in Chrome or Edge).
//
// While this page shares the screen, the TV can send its own camera back over the same connection
// (cast.js: CastSender.setCamera, the 'camera' control). The "Office TV Helper" browser extension (1.0: "Office TV Camera")
// (camera-extension/) lists it as a camera called "Office TV camera" in meeting tabs. When a meeting picks it,
// the extension asks this page for the picture, and this page passes it on over a WebRTC link inside this
// computer (no network, no server). The messages with the extension use window.postMessage:
//   extension -> page  {otvcam:'ext',  type:'hello'|'open'|'answer'|'close', id?, sdp?}
//   page -> extension  {otvcam:'site', type:'status'|'offer'|'ended', id?, sdp?, available?, on?, name?, msg?}
// The TV camera turns on only when somebody asks for it (the button here, or a meeting choosing it) and off
// again when the last meeting lets it go, sharing stops or the tab closes.

import { tuneCameraSender } from './cast.js?v=20';

export const EXT_FLAG = 'otvCameraExt';       // <html data-otv-camera-ext="1">, set by the extension
export const MAX_USERS = 4;                   // meeting tabs that may use the camera at once
export const CAMERA_WAIT_MS = 15000;          // the TV turning its camera on
export const LOCAL_ICE_MS = 2000;
const ID = /^[a-z0-9]{8,40}$/;

const NOT_SHARING = 'Share your screen to the TV with Office TV first. The TV camera works while you share.';
const NO_CAMERA = 'This TV has no camera, or its Office TV app is too old for the TV camera.';

/** Waits until local ICE gathering finishes (inside one computer that is almost immediate). */
function gathered(pc, ms) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
        const t = setTimeout(done, ms);
        function done() {
            clearTimeout(t);
            pc.removeEventListener('icegatheringstatechange', check);
            resolve();
        }
        function check() { if (pc.iceGatheringState === 'complete') done(); }
        pc.addEventListener('icegatheringstatechange', check);
    });
}

export class CameraBridge {
    /**
     * sender(): the running CastSender or null. name(): the TV's name. onchange(): something to show changed.
     */
    constructor({ sender, name, onchange, window: w = globalThis, RTCPeerConnection: PC } = {}) {
        this._sender = typeof sender === 'function' ? sender : () => null;
        this._name = typeof name === 'function' ? name : () => '';
        this.onchange = onchange || null;
        this._w = w;
        this._PC = PC || w.RTCPeerConnection;
        this.cam = { has: false, on: false, busy: false, stream: null, msg: '' };
        this.users = new Map();  // id -> {pc}
        this.autoOn = false;     // a meeting turned the camera on (it goes off with the last meeting)
        this._waiters = [];
        this.extension = false;
        this._onMessage = e => this._message(e);
        w.addEventListener('message', this._onMessage);
        const doc = w.document;
        if (doc && doc.documentElement && doc.documentElement.dataset && doc.documentElement.dataset[EXT_FLAG] === '1') this.extension = true;
        this._post({ type: 'hello' }); // an extension that loaded first answers with its own hello
    }

    /** Whether the Office TV Helper (camera) extension is in this browser. */
    get installed() {
        const doc = this._w.document;
        return this.extension || !!(doc && doc.documentElement && doc.documentElement.dataset[EXT_FLAG] === '1');
    }

    get inUse() {
        return this.users.size > 0;
    }

    _post(m) {
        try { this._w.postMessage(Object.assign({ otvcam: 'site' }, m), this._w.location.origin); } catch (e) { /* ignore */ }
    }

    _changed() {
        if (typeof this.onchange === 'function') { try { this.onchange(); } catch (e) { /* ignore */ } }
    }

    /** The sender's camera state (CastSender oncamera), or a reset when sharing ended. */
    update(cam) {
        const prev = this.cam;
        this.cam = Object.assign({ has: false, on: false, busy: false, stream: null, msg: '' }, cam || {});
        const track = this.track();
        if (!this.cam.on || !track) {
            if (prev.on || this.cam.msg) {
                this._endAll(this.cam.msg || (this.cam.has && this._sender() ? 'The TV camera was turned off.' : 'Sharing to the TV stopped, so the TV camera is off.'));
            }
            if (!this.cam.on && !this.cam.busy) this.autoOn = false; // still turning on: a meeting's request stays
        } else {
            // The same slot keeps its track; replace it anyway if the stream changed (a new connection).
            for (const u of this.users.values()) {
                const s = u.pc && u.pc.getSenders && u.pc.getSenders()[0];
                if (s && s.track !== track) s.replaceTrack(track).catch(() => {});
            }
        }
        const w = this._waiters;
        this._waiters = [];
        for (const f of w) f();
        this._status();
        this._changed();
    }

    /** The TV camera's video track (from the TV), or null. */
    track() {
        const s = this.cam.stream;
        const t = s && s.getVideoTracks && s.getVideoTracks()[0];
        return t && t.readyState !== 'ended' ? t : null;
    }

    _status() {
        this._post({ type: 'status', available: !!(this._sender() && this.cam.has), on: !!this.cam.on, name: String(this._name() || '').slice(0, 60) });
    }

    /** The button on this page: on, or off (which also ends it in every meeting). */
    toggle() {
        const s = this._sender();
        if (!s) return;
        if (this.cam.on) { this.autoOn = false; s.setCamera(false); }
        else { this.autoOn = false; s.setCamera(true); }
    }

    _message(e) {
        const w = this._w;
        if (e.source !== w || !e.data || e.data.otvcam !== 'ext') return;
        const m = e.data;
        if (m.type === 'hello') {
            if (!this.extension) { this.extension = true; this._changed(); }
            this._status();
            return;
        }
        if (!ID.test(String(m.id || ''))) return;
        if (m.type === 'open') this._open(m.id).catch(err => this._fail(m.id, (err && err.userMessage) || 'The TV camera could not start.'));
        else if (m.type === 'answer' && typeof m.sdp === 'string') this._answer(m.id, m.sdp);
        else if (m.type === 'close') this._close(m.id);
    }

    /** Waits for the TV camera to be on (turning it on for the meeting if needed). */
    _cameraOn() {
        const s = this._sender();
        if (!s) return Promise.reject({ userMessage: NOT_SHARING });
        if (!this.cam.has) return Promise.reject({ userMessage: NO_CAMERA });
        if (this.cam.on && this.track()) return Promise.resolve(this.track());
        if (!this.cam.busy) {
            this.autoOn = true;
            if (!s.setCamera(true)) return Promise.reject({ userMessage: NOT_SHARING });
        }
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject({ userMessage: 'The TV camera did not start in time.' }), CAMERA_WAIT_MS);
            const check = () => {
                if (this.cam.on && this.track()) { clearTimeout(timer); resolve(this.track()); return; }
                if (this.cam.msg || !this._sender() || (!this.cam.busy && !this.cam.on)) {
                    clearTimeout(timer);
                    reject({ userMessage: this.cam.msg || NOT_SHARING });
                    return;
                }
                this._waiters.push(check);
            };
            this._waiters.push(check);
        });
    }

    async _open(id) {
        if (this.users.has(id)) this._close(id, true);
        if (this.users.size >= MAX_USERS) throw { userMessage: 'The TV camera is already used by ' + MAX_USERS + ' meetings.' };
        const u = { pc: null };
        this.users.set(id, u);
        this._changed();
        const track = await this._cameraOn();
        if (this.users.get(id) !== u) return;
        const pc = new this._PC({ iceServers: [] });
        u.pc = pc;
        const MS = this._w.MediaStream;
        const sender = pc.addTrack(track, new MS([track]));
        tuneCameraSender(sender); // sharp from the start; inside one computer the bandwidth is there at once
        pc.addEventListener('connectionstatechange', () => {
            if (this.users.get(id) === u && (pc.connectionState === 'failed' || pc.connectionState === 'closed')) this._close(id);
        });
        await pc.setLocalDescription(await pc.createOffer());
        await gathered(pc, LOCAL_ICE_MS);
        if (this.users.get(id) !== u) return;
        this._post({ type: 'offer', id, sdp: pc.localDescription.sdp });
    }

    _answer(id, sdp) {
        const u = this.users.get(id);
        if (!u || !u.pc) return;
        u.pc.setRemoteDescription({ type: 'answer', sdp }).catch(() => this._fail(id, 'The meeting could not connect to the TV camera.'));
    }

    _fail(id, msg) {
        this._post({ type: 'ended', id, msg });
        this._close(id, true);
    }

    /** A meeting let the camera go. The last one turns the camera off again if a meeting had turned it on. */
    _close(id, quiet) {
        const u = this.users.get(id);
        if (!u) return;
        this.users.delete(id);
        if (u.pc) { try { u.pc.close(); } catch (e) { /* ignore */ } }
        if (!quiet && !this.users.size && this.autoOn && this.cam.on) {
            this.autoOn = false;
            const s = this._sender();
            if (s) s.setCamera(false);
        }
        this._changed();
    }

    _endAll(msg) {
        for (const id of Array.from(this.users.keys())) this._fail(id, msg);
    }

    /** This page is closing or sharing stopped: every meeting loses the camera. */
    stop() {
        this.cam = { has: false, on: false, busy: false, stream: null, msg: '' };
        this._endAll(NOT_SHARING);
        this.autoOn = false;
        this._status();
    }
}
