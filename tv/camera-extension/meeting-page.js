// Office TV Helper (camera part), in the meeting page itself (Google Meet, Zoom, Teams). Runs before the page's own scripts.
// Adds "Office TV camera" to the page's camera list while an Office TV tab in this browser shares to a TV that
// has a camera. When the page asks for that camera, the picture comes from the Office TV tab over a WebRTC
// link inside this computer; every other camera and microphone request goes to the browser unchanged.
// Talks to meeting-bridge.js (this extension) through window.postMessage: page -> {otvcam:'meet'},
// extension -> {otvcam:'ext'}.
(() => {
    'use strict';
    if (window.__officeTvCamera) return;
    window.__officeTvCamera = true;
    const md = navigator.mediaDevices;
    const PC = window.RTCPeerConnection;
    const MS = window.MediaStream;
    if (!md || typeof md.getUserMedia !== 'function' || typeof md.enumerateDevices !== 'function' || !PC || !MS) return;

    const DEVICE_ID = 'office-tv-camera';
    const GROUP_ID = 'office-tv';
    const LABEL = 'Office TV camera';
    const ORIGIN = location.origin;
    const OPEN_MS = 25000;
    const enumerate = md.enumerateDevices.bind(md);
    const gum = md.getUserMedia.bind(md);
    const calls = new Map(); // id -> {pc, live:Set<track>, resolve, reject, done}
    let available = false;

    const post = m => window.postMessage(Object.assign({ otvcam: 'meet' }, m), ORIGIN);
    const newId = () => (Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24);
    const problem = msg => {
        try { return new DOMException(msg, 'NotReadableError'); } catch (e) { return Object.assign(new Error(msg), { name: 'NotReadableError' }); }
    };

    const device = {
        deviceId: DEVICE_ID,
        groupId: GROUP_ID,
        kind: 'videoinput',
        label: LABEL,
        getCapabilities() {
            return { deviceId: DEVICE_ID, groupId: GROUP_ID, width: { min: 1, max: 1280 }, height: { min: 1, max: 720 },
                frameRate: { min: 1, max: 30 }, aspectRatio: { min: 0.1, max: 16 }, facingMode: [], resizeMode: ['none'] };
        },
        toJSON() { return { deviceId: DEVICE_ID, groupId: GROUP_ID, kind: 'videoinput', label: LABEL }; },
    };
    try { Object.setPrototypeOf(device, (window.InputDeviceInfo || window.MediaDeviceInfo).prototype); } catch (e) { /* plain object */ }

    md.enumerateDevices = function enumerateDevices() {
        return enumerate().then(list => (available ? list.concat([device]) : list));
    };

    /** Whether video constraints ask for the Office TV camera (deviceId as a string, list, exact or ideal). */
    function wantsTv(v) {
        if (!v || typeof v !== 'object') return false;
        const ids = [];
        const take = x => {
            if (x == null) return;
            if (typeof x === 'string') ids.push(x);
            else if (Array.isArray(x)) x.forEach(take);
            else if (typeof x === 'object') { take(x.exact); take(x.ideal); }
        };
        take(v.deviceId);
        if (Array.isArray(v.advanced)) v.advanced.forEach(a => a && take(a.deviceId));
        return ids.indexOf(DEVICE_ID) >= 0;
    }

    md.getUserMedia = function getUserMedia(constraints) {
        const c = constraints || {};
        if (!wantsTv(c.video)) return gum(c);
        return tvCamera().then(stream => {
            if (!c.audio) return stream;
            // The microphone stays the laptop's own.
            return gum({ audio: c.audio }).then(a => {
                for (const t of a.getAudioTracks()) stream.addTrack(t);
                return stream;
            }, err => {
                for (const t of stream.getTracks()) t.stop();
                throw err;
            });
        });
    };

    /** A stopped track (and each clone) lets the camera go once none is left. */
    function own(track, call) {
        call.live.add(track);
        const stop = track.stop.bind(track);
        track.stop = function () {
            stop();
            call.live.delete(track);
            if (!call.live.size) release(call, true);
        };
        const clone = track.clone.bind(track);
        track.clone = function () {
            const c = clone();
            own(c, call);
            return c;
        };
    }

    function release(call, tell) {
        if (call.closed) return;
        call.closed = true;
        clearTimeout(call.timer);
        calls.delete(call.id);
        if (tell) post({ type: 'close', id: call.id });
        try { call.pc.close(); } catch (e) { /* ignore */ }
    }

    function tvCamera() {
        if (!available) return Promise.reject(problem('The Office TV camera is not available. Share your screen to the TV with Office TV first.'));
        return new Promise((resolve, reject) => {
            const id = newId();
            const pc = new PC({ iceServers: [] });
            const call = { id, pc, live: new Set(), settled: false, closed: false, timer: 0 };
            call.fail = msg => {
                if (!call.settled) { call.settled = true; reject(problem(msg)); }
                else {
                    for (const t of call.live) {
                        try { t.stop.call(t); } catch (e) { /* ignore */ }
                        try { t.dispatchEvent(new Event('ended')); } catch (e) { /* ignore */ }
                    }
                }
                release(call, false);
            };
            calls.set(id, call);
            call.timer = setTimeout(() => {
                if (!call.settled) { call.fail('The Office TV camera did not answer. Keep the Office TV tab open and sharing.'); post({ type: 'close', id }); }
            }, OPEN_MS);
            pc.addEventListener('track', e => {
                if (call.settled || !e.track) return;
                call.settled = true;
                clearTimeout(call.timer);
                own(e.track, call);
                resolve(new MS([e.track]));
            });
            pc.addEventListener('connectionstatechange', () => {
                if (pc.connectionState === 'failed') call.fail('The connection to the Office TV camera was lost.');
            });
            call.answer = async sdp => {
                try {
                    await pc.setRemoteDescription({ type: 'offer', sdp });
                    await pc.setLocalDescription(await pc.createAnswer());
                    if (pc.iceGatheringState !== 'complete') {
                        await new Promise(r => {
                            const t = setTimeout(r, 2000);
                            pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } });
                        });
                    }
                    if (!call.closed) post({ type: 'answer', id, sdp: pc.localDescription.sdp });
                } catch (e) {
                    call.fail('The Office TV camera could not connect.');
                    post({ type: 'close', id });
                }
            };
            post({ type: 'open', id });
        });
    }

    window.addEventListener('message', e => {
        if (e.source !== window || !e.data || e.data.otvcam !== 'ext') return;
        const m = e.data;
        if (m.type === 'status') {
            const now = m.available === true;
            if (now !== available) {
                available = now;
                try { md.dispatchEvent(new Event('devicechange')); } catch (err) { /* ignore */ }
            }
            return;
        }
        const call = calls.get(m.id);
        if (!call) return;
        if (m.type === 'offer' && typeof m.sdp === 'string') call.answer(m.sdp);
        else if (m.type === 'ended') call.fail(typeof m.msg === 'string' && m.msg ? m.msg : 'The Office TV camera stopped.');
    });

    window.addEventListener('pagehide', () => { for (const c of Array.from(calls.values())) release(c, true); });
    post({ type: 'query' });
})();
