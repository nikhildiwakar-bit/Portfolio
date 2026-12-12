// Two TVs with the same 4-digit code (Office TV 4.9+, tv/cast.js): each TV page sees the other's receiver messages
// for the session ('ready', answer, bye) and ends with 'conflict' before anything of the laptop is shown; the laptop
// is told and the TV app gets a new code (onconflict). Real WebSockets to the fake brokers (fake-mqtt.mjs), an
// in-memory ntfy (fake-ntfy.mjs), scripted peer connections.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as otv from '../../../tv/otv.js';
import { CastChannel, CastReceiver, CastSender, HOLD_MS, TV_REASONS, readControl } from '../../../tv/cast.js';
import { startFakeMqtt } from './fake-mqtt.mjs';
import { makeNtfy } from './fake-ntfy.mjs';
import { createFakeTv } from './fake-tv.mjs';

const CODE = '0427';
const NTFY = 'https://ntfy.test';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function until(fn, ms = 4000, what = 'condition') {
    const end = Date.now() + ms;
    while (!fn()) {
        if (Date.now() > end) throw new Error('timed out waiting for ' + what);
        await sleep(5);
    }
}

// ---------- scripted peer connections ----------

class RxDC extends EventTarget {
    constructor() { super(); this.readyState = 'open'; this.label = 'otv'; this.sent = []; }
    send(d) { this.sent.push(d); }
}

/** The TV page's peer connection: answers at once; connect() makes it 'connected' with a data channel. */
class RxPC extends EventTarget {
    constructor() {
        super();
        RxPC.all.push(this);
        this.iceGatheringState = 'new';
        this.connectionState = 'new';
        this.iceConnectionState = 'new';
        this.remote = [];
    }
    async setRemoteDescription(d) { this.remote.push(d); }
    async createAnswer() { return { type: 'answer', sdp: 'v=0\r\no=tv ' + RxPC.all.indexOf(this) + '\r\n' }; }
    async setLocalDescription(d) { this.localDescription = d; this.iceGatheringState = 'complete'; }
    getReceivers() { return []; }
    async getStats() {
        // The laptop on the TV's network (no guest question).
        return new Map([
            ['p', { id: 'p', type: 'candidate-pair', state: 'succeeded', nominated: true, selected: true, localCandidateId: 'l', remoteCandidateId: 'r' }],
            ['t', { id: 't', type: 'transport', selectedCandidatePairId: 'p' }],
            ['l', { id: 'l', type: 'local-candidate', address: '192.168.1.40', candidateType: 'host' }],
            ['r', { id: 'r', type: 'remote-candidate', address: '192.168.1.77', candidateType: 'host' }],
        ]);
    }
    close() { this.connectionState = 'closed'; }
    connect() {
        this.dc = new RxDC();
        this.dispatchEvent(Object.assign(new Event('datachannel'), { channel: this.dc }));
        const tracks = [];
        const stream = { getTracks: () => tracks.slice(), addTrack: t => tracks.push(t) };
        this.dispatchEvent(Object.assign(new Event('track'), { track: { kind: 'video' }, streams: [stream], receiver: {} }));
        this.connectionState = 'connected';
        this.iceConnectionState = 'connected';
        this.dispatchEvent(new Event('connectionstatechange'));
    }
}
RxPC.all = [];

class TxTrack extends EventTarget {
    constructor(kind) { super(); this.kind = kind; this.contentHint = ''; this.readyState = 'live'; }
    stop() { this.readyState = 'ended'; }
}

class TxStream {
    constructor() { this.tracks = [new TxTrack('video'), new TxTrack('audio')]; }
    getTracks() { return this.tracks.slice(); }
    getVideoTracks() { return this.tracks.filter(t => t.kind === 'video'); }
    getAudioTracks() { return this.tracks.filter(t => t.kind === 'audio'); }
}

class TxDC extends EventTarget {
    constructor() { super(); this.readyState = 'connecting'; this.sent = []; }
    send(d) { this.sent.push(d); }
}

class TxPC extends EventTarget {
    constructor() { super(); TxPC.last = this; this.connectionState = 'new'; this.iceGatheringState = 'new'; }
    addTransceiver(track) { return { sender: { track, getParameters: () => ({ encodings: [{}] }), setParameters: async () => {} }, setCodecPreferences() {} }; }
    createDataChannel() { this.dc = new TxDC(); return this.dc; }
    async createOffer() { return { type: 'offer', sdp: 'v=0\r\no=laptop 1\r\n' }; }
    async setLocalDescription(d) { this.localDescription = d; this.iceGatheringState = 'complete'; }
    async setRemoteDescription(d) { this.remoteDescription = d; }
    async getStats() { return new Map(); }
    close() { this.connectionState = 'closed'; }
}

/**
 * Brokers, ntfy, a laptop (TvLink + CastSender) and `tvs` fake TVs that ALL have CODE. Like CastActivity, each TV
 * opens a real CastReceiver (the TV page) on 'cast start', after pageDelayMs[i].
 */
async function rig({ tvs = 2, pageDelayMs = [80, 80], connectOnAnswer = [] } = {}) {
    const bs = [await startFakeMqtt(), await startFakeMqtt()];
    const urls = bs.map(b => b.url);
    const ntfy = makeNtfy();
    const topic = await otv.deriveTopic(CODE);
    const mtopic = 'officetv/' + topic;
    const link = new otv.TvLink({ code: CODE, relay: NTFY, fetch: ntfy.fetch, EventSource: ntfy.EventSource, brokers: urls });
    RxPC.all = [];
    const pages = [];
    for (let i = 0; i < tvs; i++) {
        const tv = await createFakeTv({
            code: CODE, name: 'Room ' + (i + 1),
            publish: (t, env, via) => {
                if (via === 'mqtt') for (const b of bs) b.publish(mtopic, env);
                else ntfy.publish(t, env, { cache: false });
            },
        });
        bs.forEach((b, k) => b.subscribe(mtopic, text => tv.handle({ event: 'message', message: text }, 'mqtt', 'broker' + k)));
        ntfy.subscribe(topic, ev => tv.handle(ev, 'ntfy'));
        tv.oncast = session => setTimeout(() => {
            const page = { tv: i, ends: [], shown: 0, conflicts: 0, states: [] };
            page.rx = new CastReceiver({
                code: CODE, relay: NTFY, session, ip: '192.168.1.40', RTCPeerConnection: RxPC, brokers: urls,
                fetch: ntfy.fetch, EventSource: ntfy.EventSource, window: {}, statsMs: 0, repeatMs: 100,
                ontrack: () => { page.shown++; },
                onend: reason => page.ends.push(reason),
                onstate: s => page.states.push(s),
                onconflict: () => { page.conflicts++; },
            });
            if (connectOnAnswer[i]) {
                const send = page.rx._sendAnswer.bind(page.rx);
                page.rx._sendAnswer = async (o, a) => { await send(o, a); page.pc = page.rx.pc; page.pc.connect(); };
            }
            pages.push(page);
            page.rx.start();
        }, pageDelayMs[i] || 0);
    }
    const states = [];
    TxPC.last = null;
    const sender = new CastSender({
        link, RTCPeerConnection: TxPC, window: {}, ackTimeoutMs: 8000, answerTimeoutMs: 8000, repeatMs: 100,
        onstate: (s, d) => states.push(d && (d.reason || d.code) ? s + ':' + (d.reason || d.code) : s),
    });
    const close = async () => {
        for (const p of pages) p.rx.end('stopped');
        if (sender.active) sender.stop('user');
        link.close();
        for (const b of bs) await b.close();
    };
    return { bs, ntfy, link, sender, states, pages, close };
}

test('two TVs with one code: both TV pages end with "conflict", nothing is shown, the laptop is told, both apps get a new code', async () => {
    const { sender, states, pages, close } = await rig();
    try {
        assert.ok(TV_REASONS.includes('conflict'));
        sender.start(new TxStream());
        await until(() => pages.length === 2 && pages.every(p => p.ends.length > 0), 6000, 'both TV pages ended');
        for (const p of pages) {
            assert.deepEqual(p.ends, ['conflict'], 'TV ' + p.tv + ' ended with conflict');
            assert.equal(p.shown, 0, 'TV ' + p.tv + ' showed nothing of the laptop');
            assert.equal(p.conflicts, 1, 'TV ' + p.tv + ' told its app once');
            assert.equal(p.rx.lanChecked, false);
            assert.ok(p.rx.foreign >= 1);
            assert.equal(p.states[p.states.length - 1], 'ended');
        }
        await until(() => !sender.active, 6000, 'the laptop stopped');
        assert.notEqual(sender.state, 'sharing');
        assert.ok(!states.includes('sharing'), states.join(' '));
    } finally {
        await close();
    }
});

test('two TVs, the second one slower: the first ends before showing (it holds the picture for HOLD_MS after connecting)', async () => {
    assert.equal(HOLD_MS, 1000);
    // TV 0 opens at once, answers and connects; TV 1 opens 300 ms later and says 'ready' during TV 0's hold.
    const { sender, pages, close } = await rig({ pageDelayMs: [20, 320], connectOnAnswer: [true, false] });
    try {
        sender.start(new TxStream());
        await until(() => pages.length === 2 && pages.every(p => p.ends.length > 0), 6000, 'both TV pages ended');
        const [first, second] = pages.sort((a, b) => a.tv - b.tv);
        assert.ok(first.states.includes('playing'), 'TV 0 was connected: ' + first.states.join(' '));
        assert.deepEqual(first.ends, ['conflict']);
        assert.equal(first.shown, 0, 'the held picture was never shown');
        const ctl = first.pc && first.pc.dc ? first.pc.dc.sent : [];
        assert.ok(ctl.some(m => { const c = readControl(m); return c && c.type === 'tvbye' && c.reason === 'conflict'; }), 'the laptop is told why on the data channel');
        assert.ok(ctl.includes('bye'), 'then the plain bye every laptop page understands');
        assert.ok(!ctl.some(m => { const c = readControl(m); return c && (c.type === 'native' || c.type === 'camera'); }), 'no direct video or camera offered');
        assert.deepEqual(second.ends, ['conflict']);
        assert.equal(second.shown, 0);
        assert.equal(first.conflicts + second.conflicts, 2);
    } finally {
        await close();
    }
});

test('one TV on the code: its own messages coming back are not another TV; the picture shows after the hold', async () => {
    const { sender, pages, close } = await rig({ tvs: 1, pageDelayMs: [20], connectOnAnswer: [true] });
    try {
        sender.start(new TxStream());
        await until(() => pages.length === 1 && pages[0].states.includes('playing'), 6000, 'connected');
        const p = pages[0];
        const at = Date.now();
        assert.equal(p.shown, 0, 'held right after connecting');
        await until(() => p.shown > 0, 3000, 'shown');
        assert.ok(Date.now() - at >= HOLD_MS - 300, 'shown about HOLD_MS after connecting');
        assert.equal(p.rx.foreign, 0, 'own echoes over both brokers are not foreign');
        assert.equal(p.conflicts, 0);
        assert.deepEqual(p.ends, []);
    } finally {
        await close();
    }
});

test('a foreign receiver message after the picture is shown: the meeting goes on, the app is told once (new code after it)', async () => {
    const rx = new CastReceiver({ code: '4711', relay: NTFY, session: 'sess-after-1', statsMs: 0, window: {}, holdMs: 0 });
    let told = 0;
    rx.onconflict = () => { told++; };
    rx.state = 'playing';
    rx._show('stream', 'track');
    rx._foreign('answer');
    rx._foreign('ready');
    assert.equal(rx.state, 'playing');
    assert.equal(told, 1);
    assert.equal(rx.foreign, 2);
    rx.end('stopped');
});

test('the receiver page opened again for the same session (the app restarted) does not take its own earlier messages for another TV', async () => {
    const ntfy = makeNtfy();
    const store = new Map();
    const w = { localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); } } };
    const session = 'samesession0001';
    const NoWS = class { constructor() { throw new Error('no MQTT'); } };
    const opts = { code: CODE, relay: NTFY, session, RTCPeerConnection: RxPC, brokers: [], WebSocket: NoWS,
        fetch: ntfy.fetch, EventSource: ntfy.EventSource, window: w, statsMs: 0, repeatMs: 50 };
    const first = new CastReceiver(opts);
    await first.start();
    await until(() => first.channel.readySent >= 1, 3000, 'first page said ready over ntfy');
    first.channel.close(); // the app died: no goodbye
    clearTimeout(first._offerTimer);
    // ntfy replays the first page's 'ready' to the second one (since=5m).
    const ends2 = [];
    const second = new CastReceiver(Object.assign({}, opts, { onend: r => ends2.push(r) }));
    await second.start();
    await sleep(300);
    assert.equal(second.foreign, 0);
    assert.deepEqual(ends2, []);
    second.end('stopped');
    assert.deepEqual(ends2, ['stopped']);
    // Without the stored ids the same replay is another TV's.
    store.clear();
    const ends3 = [];
    const third = new CastReceiver(Object.assign({}, opts, { onend: r => ends3.push(r) }));
    await third.start();
    await until(() => ends3.length === 1, 3000, 'third page ended');
    assert.deepEqual(ends3, ['conflict']);
});

test('a CastChannel reports messages of its own direction from someone else only (onforeign); the sender side ignores them', async () => {
    const bs = [await startFakeMqtt()];
    const ntfy = makeNtfy();
    const urls = bs.map(b => b.url);
    const session = 'chansession00001';
    const mk = out => new CastChannel({ code: CODE, relay: NTFY, session, out, since: '5m', fetch: ntfy.fetch, EventSource: ntfy.EventSource, brokers: urls });
    const a = mk('r2c');
    const b = mk('r2c');
    const tx = mk('c2r');
    const fa = [];
    const fb = [];
    a.onforeign = (c, m) => fa.push(c + ':' + m.via);
    b.onforeign = c => fb.push(c);
    let txForeign = 0;
    tx.onforeign = () => { txForeign++; };
    try {
        await Promise.all([a.init(), b.init(), tx.init()]);
        await Promise.all([a.waitOpen(3000), b.waitOpen(3000), tx.waitOpen(3000)]);
        await until(() => a.transport.mqttCount === 1 && b.transport.mqttCount === 1, 3000, 'brokers');
        await a.send('answer', 'j{}');
        await until(() => fb.length === 1, 3000, 'b saw a');
        await sleep(150);
        assert.deepEqual(fa, [], 'a never reports its own echo');
        assert.deepEqual(fb, ['answer']);
        await tx.send('offer', 'j{}');
        await sleep(150);
        assert.equal(txForeign, 0, 'the laptop\'s own offer is not foreign');
        assert.deepEqual(fb, ['answer'], 'the other direction is not foreign');
    } finally {
        a.close();
        b.close();
        tx.close();
        for (const x of bs) await x.close();
    }
});
