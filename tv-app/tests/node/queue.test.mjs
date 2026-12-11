// "Many laptops (line of up to 10)" (Office TV 4.9+, PROTOCOL.md section 11): the laptop side (tv/line.js LineClient +
// CastSender with a ticket) against a fake TV that runs the line (fake-tv.mjs enableLine), over real WebSockets to two
// fake MQTT brokers (fake-mqtt.mjs) and an in-memory ntfy (fake-ntfy.mjs). Scripted peer connections: no WebRTC.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as otv from '../../../tv/otv.js';
import { LineClient, cleanPersonName } from '../../../tv/line.js';
import { CastSender } from '../../../tv/cast.js';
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

class TxTrack extends EventTarget {
    constructor(kind) { super(); this.kind = kind; this.contentHint = ''; this.readyState = 'live'; }
    stop() { this.readyState = 'ended'; }
}
class TxStream {
    constructor() { this.tracks = [new TxTrack('video')]; }
    getTracks() { return this.tracks.slice(); }
    getVideoTracks() { return this.tracks.slice(); }
    getAudioTracks() { return []; }
}
class TxDC extends EventTarget {
    constructor() { super(); this.readyState = 'connecting'; }
    send() {}
}
class TxPC extends EventTarget {
    constructor() { super(); this.connectionState = 'new'; this.iceGatheringState = 'new'; }
    addTransceiver(track) { return { sender: { track, getParameters: () => ({ encodings: [{}] }), setParameters: async () => {} }, setCodecPreferences() {} }; }
    createDataChannel() { return new TxDC(); }
    async createOffer() { return { type: 'offer', sdp: 'v=0\r\no=laptop 1\r\n' }; }
    async setLocalDescription(d) { this.localDescription = d; this.iceGatheringState = 'complete'; }
    async setRemoteDescription(d) { this.remoteDescription = d; }
    async getStats() { return new Map(); }
    close() { this.connectionState = 'closed'; }
}

/** Brokers (up or not), ntfy and a fake TV on CODE (line mode unless line: false). */
async function rig({ line = 'line', brokers = 2, tvMqtt = true } = {}) {
    const bs = [];
    for (let i = 0; i < brokers; i++) bs.push(await startFakeMqtt());
    const urls = bs.map(b => b.url);
    const ntfy = makeNtfy();
    const topic = await otv.deriveTopic(CODE);
    const mtopic = 'officetv/' + topic;
    const tv = await createFakeTv({
        code: CODE, name: 'Room 12',
        publish: (t, env, via) => {
            if (via === 'mqtt' && bs.length) for (const b of bs) b.publish(mtopic, env);
            else ntfy.publish(t, env, { cache: false });
        },
    });
    if (!bs.length) tv.pushVia = 'ntfy';
    if (tvMqtt) bs.forEach((b, k) => b.subscribe(mtopic, text => tv.handle({ event: 'message', message: text }, 'mqtt', 'broker' + k)));
    ntfy.subscribe(topic, ev => tv.handle(ev, 'ntfy'));
    if (line) {
        tv.enableLine({ mode: line });
        if (!bs.length) tv.pushVia = 'ntfy';
    }
    const opts = { fetch: ntfy.fetch, EventSource: ntfy.EventSource, brokers: urls };
    const laptops = [];
    /** One laptop page: its first link on `code` and a LineClient (the page's join). */
    const laptop = (code = CODE, extra = {}) => {
        const link = new otv.TvLink(Object.assign({ code, relay: NTFY }, opts));
        const page = { turns: 0, removed: [], changes: 0 };
        page.lc = new LineClient(Object.assign({
            link, linkOptions: opts, waitMqttMs: 1500,
            onturn: () => { page.turns++; },
            onremoved: why => page.removed.push(why),
            onchange: () => { page.changes++; },
        }, extra));
        laptops.push(page);
        return page;
    };
    /** Like tv/app.js on 'turn': CastSender with the stream picked at the join, and the ticket. */
    const share = (page, stream = new TxStream()) => {
        const sender = new CastSender({ link: page.lc.link, RTCPeerConnection: TxPC, window: {}, ackTimeoutMs: 6000, answerTimeoutMs: 6000, repeatMs: 100 });
        page.sender = sender;
        page.lc.presenting();
        sender.start(stream, { ticket: page.lc.ticket });
        return sender;
    };
    const close = async () => {
        for (const p of laptops) {
            p.lc.close();
            if (p.sender && p.sender.active) p.sender.stop('user');
            try { p.lc.link.close(); } catch (e) { /* closed */ }
        }
        for (const b of bs) await b.close();
    };
    return { bs, ntfy, tv, topic, mtopic, laptop, share, close };
}

test('an old TV (4.8 and older) does not know "queue": the page falls back to the old cast start', async () => {
    const { tv, laptop, share, close } = await rig({ line: false });
    try {
        const p = laptop();
        const r = await p.lc.join();
        assert.equal(r.mode, 'old');
        assert.equal(tv.received('queue').length, 1, 'the join went out first');
        share(p);
        await until(() => tv.received('cast').length === 1, 4000, 'cast start');
        const args = tv.received('cast')[0].args;
        assert.equal(args.action, 'start');
        assert.equal(typeof args.ticket, 'string', 'the ticket goes along (older TVs ignore it)');
        assert.deepEqual(tv.errors, []);
    } finally {
        await close();
    }
});

test('a TV that answers "not available" (the 4.8 app) is an old TV too; so is no answer within the join time', async () => {
    const { tv, laptop, close } = await rig({ line: false });
    try {
        tv.castAck = null;
        const orig = tv.handle;
        const p = laptop(CODE, { joinTimeoutMs: 600 });
        tv.silent = true;
        const t0 = Date.now();
        const r = await p.lc.join();
        assert.equal(r.mode, 'old');
        assert.equal(r.timeout, true);
        assert.ok(Date.now() - t0 < 1500);
        tv.silent = false;
        tv.handle = orig;
    } finally {
        await close();
    }
});

test('join while the TV is free: called at once on a personal code, and the share carries the ticket', async () => {
    const { tv, laptop, share, ntfy, close } = await rig();
    try {
        const p = laptop();
        const r = await p.lc.join();
        assert.equal(r.mode, 'line');
        assert.equal(r.state, 'called');
        assert.ok(otv.isSlotCode(p.lc.personal) && p.lc.personal.startsWith(CODE), 'a personal code from the TV: ' + p.lc.personal);
        assert.equal(r.link.code, p.lc.personal, 'the share goes on the personal code');
        assert.equal(otv.displayCode(p.lc.personal), CODE + '-' + p.lc.personal.slice(4));
        share(p);
        await until(() => tv.received('cast').length === 1, 4000, 'cast start');
        const cast = tv.received('cast')[0];
        assert.equal(cast.args.ticket, p.lc.ticket);
        assert.equal(cast.viaCode, p.lc.personal, 'sealed with the personal key');
        assert.equal(tv.line.presenting.ticket, p.lc.ticket);
        assert.equal(ntfy.posts.length, 0, 'no ntfy message with brokers up');
    } finally {
        await close();
    }
});

test('join while busy: number 2, position pushes, the turn starts the share with the picked stream; leave', async () => {
    const { tv, laptop, share, ntfy, close } = await rig();
    try {
        const a = laptop();
        await a.lc.join();
        share(a);
        await until(() => tv.line.presenting, 4000, 'A presents');
        const b = laptop(CODE, { name: '  Asha\u0007  Rao ' });
        const c = laptop();
        const rb = await b.lc.join();
        assert.equal(rb.state, 'waiting');
        assert.equal(b.lc.pos, 2, 'number 2 in line');
        assert.equal(tv.line.entries.find(e => e.ticket === b.lc.ticket).name, 'Asha Rao', 'the name is cleaned');
        assert.equal(b.lc.link._transports, 'mqtt', 'a waiting page uses MQTT only');
        const rc = await c.lc.join();
        assert.equal(rc.state, 'waiting');
        assert.equal(c.lc.pos, 3);
        await until(() => b.lc.of === 3, 3000, 'B hears the line got longer');
        // B leaves: C moves up (a pos push).
        await b.lc.leave();
        await until(() => c.lc.pos === 2, 3000, 'C is number 2 now');
        assert.equal(tv.line.entries.length, 2);
        // The presenter's turn ends on the TV: C is called and shares at once with the stream it picked at the join.
        const stream = new TxStream();
        c.lc.onturn = () => { c.turns++; share(c, stream); };
        tv.endTurn();
        await until(() => c.turns === 1, 3000, 'C hears turn');
        await until(() => tv.received('cast').length === 2, 4000, 'C cast start');
        const cast = tv.received('cast')[1];
        assert.equal(cast.args.ticket, c.lc.ticket);
        assert.equal(cast.viaCode, c.lc.personal);
        assert.equal(c.sender.stream, stream, 'the stream picked when joining, no second click');
        assert.equal(tv.line.presenting.ticket, c.lc.ticket);
        assert.equal(ntfy.posts.length, 0, 'no ntfy message');
        assert.deepEqual(tv.errors, []);
    } finally {
        await close();
    }
});

test('a missed turn: back to waiting at the end of the line; removed is told', async () => {
    const { tv, laptop, share, close } = await rig();
    try {
        const a = laptop();
        await a.lc.join();
        share(a);
        await until(() => tv.line.presenting, 4000, 'A presents');
        const b = laptop();
        const c = laptop();
        await b.lc.join();
        await c.lc.join();
        tv.endTurn();
        await until(() => b.turns === 1 && b.lc.state === 'called', 3000, 'B called');
        tv.missTurn(); // B did not start in time
        await until(() => b.lc.state === 'waiting' && b.lc.pos === 2, 3000, 'B waits again, at the end');
        await until(() => c.turns === 1, 3000, 'C called');
        tv.removeFromLine(b.lc.ticket, 'skipped');
        await until(() => b.removed.length === 1, 3000, 'B told');
        assert.deepEqual(b.removed, ['skipped']);
        assert.equal(b.lc.state, 'removed');
    } finally {
        await close();
    }
});

test('beats go over MQTT only; a 10-laptop line with MQTT up makes 0 ntfy POSTs', async () => {
    const { tv, laptop, share, ntfy, close } = await rig();
    try {
        const first = laptop();
        await first.lc.join();
        share(first);
        await until(() => tv.line.presenting, 4000, 'presenting');
        const pages = [];
        for (let i = 0; i < 9; i++) pages.push(laptop(CODE, { beatMs: 150 }));
        await Promise.all(pages.map(p => p.lc.join()));
        assert.deepEqual(pages.map(p => p.lc.pos).sort((x, y) => x - y), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
        const full = laptop();
        const fr = await full.lc.join().then(x => ({ ok: x }), e => ({ e }));
        assert.ok(fr.e && fr.e.code === 'tv' && /is full \(10 laptops\)/.test(fr.e.message), JSON.stringify(fr.ok || String(fr.e)) + ' entries=' + tv.line.entries.length);
        await until(() => pages.every(p => p.lc.beats >= 2), 5000, 'beats');
        await until(() => tv.line.entries.filter(e => e.beats >= 2).length >= 9, 5000, 'the TV got them');
        // Everyone gets a turn.
        for (let i = 0; i < 9; i++) {
            const next = () => pages.find(p => p.lc.state === 'called' && !p.sender);
            tv.endTurn();
            await until(() => next(), 3000, 'turn ' + i);
            share(next());
            await until(() => tv.line.presenting && pages.some(p => p.lc.ticket === tv.line.presenting.ticket && p.sender), 4000, 'presenting ' + i);
        }
        assert.equal(ntfy.posts.length, 0, 'not one ntfy POST');
        assert.ok(tv.vias.every(v => v === 'mqtt'));
        assert.deepEqual(tv.errors, []);
    } finally {
        await close();
    }
});

test('MQTT blocked: the line works over ntfy, with a few messages per person', async () => {
    const { tv, laptop, share, ntfy, close } = await rig({ brokers: 0 });
    try {
        const a = laptop();
        await a.lc.join();
        share(a);
        await until(() => tv.line.presenting, 6000, 'A presents');
        const b = laptop();
        await b.lc.join();
        assert.equal(b.lc.link._transports, 'auto', 'no broker: the waiting page uses ntfy');
        const before = ntfy.posts.length;
        tv.endTurn();
        await until(() => b.turns === 1, 4000, 'B called over ntfy');
        share(b);
        await until(() => tv.received('cast').length === 2, 6000, 'B cast start');
        const perPerson = ntfy.posts.length - before;
        assert.ok(perPerson <= 7, 'ntfy messages for the turn: ' + perPerson);
    } finally {
        await close();
    }
});

test('one-laptop mode: join says "your turn" when free and the TV\'s message when busy', async () => {
    const { tv, laptop, share, close } = await rig({ line: 'single' });
    try {
        const a = laptop();
        const r = await a.lc.join();
        assert.equal(r.mode, 'single');
        assert.equal(r.state, 'called');
        tv.line.walkIn = 'x';
        const b = laptop();
        await assert.rejects(b.lc.join(), e => e.code === 'tv' && /already showing another laptop/.test(e.message));
        share(a);
    } finally {
        await close();
    }
});

test('a page ignores pushes for other tickets, stale ones and repeats', async () => {
    const { tv, laptop, share, close } = await rig();
    try {
        const a = laptop();
        await a.lc.join();
        share(a);
        await until(() => tv.line.presenting, 4000, 'presenting');
        const b = laptop();
        await b.lc.join();
        const e = tv.line.entries.find(x => x.ticket === b.lc.ticket);
        const n = b.changes;
        await tv.push(Object.assign({}, e, { ticket: 'someoneelse12345' }), { q: 'removed', why: 'removed' });
        await tv.push(e, { q: 'pos', pos: 7, of: 9, ts: Date.now() - 400000 });
        await sleep(300);
        assert.equal(b.lc.state, 'waiting');
        assert.equal(b.lc.pos, 2);
        assert.equal(b.changes, n);
        assert.equal(cleanPersonName('a'.repeat(50)).length, 40);
    } finally {
        await close();
    }
});
