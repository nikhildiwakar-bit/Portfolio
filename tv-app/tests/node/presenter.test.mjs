// Office TV 5.1: who is sharing. tv/presenter.js (the name from Chrome's account e-mail or typed, cleaned), the
// "Office TV Helper" extension's 'whoami' (camera-extension/background.js and site-bridge.js with a fake chrome runtime
// and a fake window), CastSender sending args.presenter with 'cast start' to a fake TV, and the envelope size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as otv from '../../../tv/otv.js';
import { CastSender } from '../../../tv/cast.js';
import { cleanPersonName as linePersonName } from '../../../tv/line.js';
import {
    EMAIL_MAX, NAME_MAX, WHO_WAIT_MS, askWho, chromePresenter, cleanEmail, cleanPersonName, cleanPresenter, helperInstalled, nameFromEmail,
} from '../../../tv/presenter.js';
import { makeNtfy } from './fake-ntfy.mjs';
import { createFakeTv } from './fake-tv.mjs';

const EXT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'tv', 'camera-extension');
const src = f => readFileSync(join(EXT, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function until(fn, ms = 4000, what = 'condition') {
    const end = Date.now() + ms;
    while (!fn()) {
        if (Date.now() > end) throw new Error('timed out waiting for ' + what);
        await sleep(5);
    }
}

test('name from the e-mail: split on . _ -, capitalised, digits-only parts dropped', () => {
    assert.equal(nameFromEmail('nikhil.diwakar@fsksurat.in'), 'Nikhil Diwakar');
    assert.equal(nameFromEmail('Nikhil.Diwakar@FSKSurat.in'), 'Nikhil Diwakar', 'any case');
    assert.equal(nameFromEmail('ravi_kumar-2019@school.in'), 'Ravi Kumar');
    assert.equal(nameFromEmail('asha.rao.12@school.in'), 'Asha Rao');
    assert.equal(nameFromEmail('asha+tv@school.in'), 'Asha', '+tag dropped');
    assert.equal(nameFromEmail('teacher5a@school.in'), 'Teacher5a', 'letters and digits stay one word');
    assert.equal(nameFromEmail('12345@school.in'), '12345', 'only digits: the part before @');
    assert.equal(nameFromEmail('..x..@school.in'), 'X');
    assert.equal(nameFromEmail('not an e-mail'), '');
    assert.equal(nameFromEmail(''), '');
    assert.equal(nameFromEmail(null), '');
    assert.ok(nameFromEmail('a'.repeat(60) + '@school.in').length <= NAME_MAX);
});

test('e-mail shape, length and case; names cleaned like the TV does', () => {
    assert.equal(cleanEmail(' Nikhil.Diwakar@FSKSurat.in '), 'nikhil.diwakar@fsksurat.in');
    for (const bad of ['nikhil', 'nikhil@', '@school.in', 'a b@school.in', 'nikhil@school', 'x@-school.in', '<b>@x.in',
        'nikhil@sch\nool.in', 'm'.repeat(EMAIL_MAX) + '@x.in', 42, undefined]) {
        assert.equal(cleanEmail(bad), '', 'refused: ' + JSON.stringify(bad));
    }
    assert.equal(cleanPersonName('  Asha \u202e  Rao\n'), 'Asha Rao', 'bidi override and newlines become spaces');
    assert.equal(cleanPersonName('\u200b\ufeff'), '');
    assert.equal(cleanPersonName('x'.repeat(60)).length, NAME_MAX);
    assert.equal(cleanPersonName('y'.repeat(39) + '\u{1F600}'), 'y'.repeat(39), 'never half an emoji');
    for (const n of ['  Asha \u202e  Rao\n', 'y'.repeat(39) + '\u{1F600}', 'x'.repeat(60)]) {
        assert.equal(linePersonName(n), cleanPersonName(n), 'line.js uses the same cleaning');
    }
});

test('cleanPresenter: {name, email?, source}; only Chrome\'s e-mail is sent; nothing usable is null', () => {
    assert.deepEqual(chromePresenter('nikhil.diwakar@fsksurat.in'),
        { name: 'Nikhil Diwakar', source: 'chrome', email: 'nikhil.diwakar@fsksurat.in' });
    assert.deepEqual(cleanPresenter({ name: ' Ravi  ', source: 'typed' }), { name: 'Ravi', source: 'typed' });
    assert.deepEqual(cleanPresenter({ name: 'Ravi', email: 'ravi@school.in', source: 'typed' }), { name: 'Ravi', source: 'typed' },
        'a typed name never carries an e-mail');
    assert.deepEqual(cleanPresenter({ name: 'Ravi', source: 'evil' }), { name: 'Ravi', source: 'typed' });
    assert.deepEqual(cleanPresenter({ email: 'bad', source: 'chrome' }), null);
    assert.equal(cleanPresenter({ name: '', source: 'typed' }), null);
    assert.equal(cleanPresenter(null), null);
    assert.equal(cleanPresenter('Ravi'), null);
});

// ---------- the extension: background.js + site-bridge.js with a fake chrome runtime ----------

/** background.js with fake chrome.runtime and chrome.identity; connect(name, url) gives a port like Chrome's. */
function fakeBackground({ email = 'nikhil.diwakar@fsksurat.in', identity = true } = {}) {
    const listeners = [];
    const calls = [];
    const chrome = {
        runtime: { id: 'otvtest', onConnect: { addListener: f => listeners.push(f) } },
        identity: identity ? {
            getProfileUserInfo: (details, cb) => { calls.push(details); setTimeout(() => cb({ email, id: email ? '1234' : '' }), 1); },
        } : undefined,
    };
    new Function('chrome', src('background.js'))(chrome);
    const connect = (name, url) => {
        const toExt = [], toPage = [], disc = [];
        const port = {
            name, sender: { id: 'otvtest', url },
            postMessage: m => { for (const f of toPage) f(m); },
            onMessage: { addListener: f => toExt.push(f) },
            onDisconnect: { addListener: f => disc.push(f) },
        };
        for (const f of listeners) f(port);
        return {
            port,
            send: m => { for (const f of toExt) f(m); },
            onReply: f => toPage.push(f),
        };
    };
    return { connect, calls };
}

test('extension background: whoami answers Chrome\'s account e-mail to the Office TV website only', async () => {
    const bg = fakeBackground();
    const ask = async (url, id = 'abcdefgh1234') => {
        const c = bg.connect('site', url);
        const got = [];
        c.onReply(m => got.push(m));
        c.send({ type: 'whoami', id });
        await sleep(20);
        return got;
    };
    let got = await ask('https://fs-office-tv.up.railway.app/');
    assert.deepEqual(got, [{ type: 'whoami', id: 'abcdefgh1234', email: 'nikhil.diwakar@fsksurat.in' }]);
    assert.deepEqual(bg.calls[0], { accountStatus: 'ANY' }, 'any signed-in account (also when sync is off)');
    got = await ask('http://localhost:8080/tv/');
    assert.equal(got[0].email, 'nikhil.diwakar@fsksurat.in', 'localhost (development) too, like manifest.json');
    for (const url of ['https://evil.example/', 'https://fs-office-tv.up.railway.app.evil.example/', 'http://fs-office-tv.up.railway.app/', undefined]) {
        got = await ask(url);
        assert.deepEqual(got, [{ type: 'whoami', id: 'abcdefgh1234', email: '' }], 'no e-mail for ' + url);
    }
    got = await ask('https://fs-office-tv.up.railway.app/', 'BAD ID');
    assert.deepEqual(got, [], 'a bad id gets no answer');
    // A meeting tab (meeting-bridge.js) cannot ask.
    const meet = bg.connect('meeting', 'https://meet.google.com/abc');
    const mg = [];
    meet.onReply(m => mg.push(m));
    meet.send({ type: 'whoami', id: 'abcdefgh1234' });
    await sleep(20);
    assert.ok(!mg.some(m => m.type === 'whoami'), 'meeting tabs get no whoami answer');

    const none = fakeBackground({ email: '' });
    const c = none.connect('site', 'https://fs-office-tv.up.railway.app/');
    const g2 = [];
    c.onReply(m => g2.push(m));
    c.send({ type: 'whoami', id: 'abcdefgh1234' });
    await sleep(20);
    assert.deepEqual(g2, [{ type: 'whoami', id: 'abcdefgh1234', email: '' }], 'Chrome without an account: ""');

    const old = fakeBackground({ identity: false });
    const c3 = old.connect('site', 'https://fs-office-tv.up.railway.app/');
    const g3 = [];
    c3.onReply(m => g3.push(m));
    c3.send({ type: 'whoami', id: 'abcdefgh1234' });
    await sleep(20);
    assert.deepEqual(g3, [{ type: 'whoami', id: 'abcdefgh1234', email: '' }], 'no identity API (permission missing): ""');
});

/** A window with postMessage / message events (same window only), a document and the site bridge + background wired. */
function fakePage(origin, bg) {
    const handlers = [];
    const posted = [];
    const dataset = {};
    const w = {
        location: { origin },
        document: { documentElement: { dataset }, addEventListener() {} },
        addEventListener: (t, f) => { if (t === 'message') handlers.push(f); },
        removeEventListener: (t, f) => { const i = handlers.indexOf(f); if (i >= 0) handlers.splice(i, 1); },
        postMessage: (data, target) => {
            posted.push({ data, target });
            if (target !== origin) return; // the browser drops it: the target origin does not match
            const copy = JSON.parse(JSON.stringify(data));
            setTimeout(() => { for (const f of handlers.slice()) f({ source: w, data: copy, origin }); }, 0);
        },
    };
    const chrome = {
        runtime: {
            connect: ({ name }) => {
                const c = bg.connect(name, origin + '/tv/');
                const h = [];
                c.onReply(m => { for (const f of h) f(m); });
                return { postMessage: c.send, onMessage: { addListener: f => h.push(f) }, onDisconnect: { addListener() {} } };
            },
        },
    };
    const realSetInterval = globalThis.setInterval;
    const timers = [];
    const fakeInterval = (f, ms) => { const t = realSetInterval(f, ms); timers.push(t); return t; };
    new Function('window', 'location', 'document', 'chrome', 'setInterval', src('site-bridge.js'))(w, w.location, w.document, chrome, fakeInterval);
    w.stop = () => { for (const t of timers) clearInterval(t); };
    return { w, posted, dataset };
}

test('site bridge + askWho: the page learns the e-mail in time; other sites never do', async () => {
    const bg = fakeBackground();
    const page = fakePage('https://fs-office-tv.up.railway.app', bg);
    try {
        assert.equal(page.dataset.otvCameraExt, '1');
        assert.equal(page.dataset.otvHelper, '1.1', 'the page knows it may ask');
        assert.equal(helperInstalled(page.w), true);
        const t0 = Date.now();
        const r = await askWho(page.w);
        assert.deepEqual(r, { email: 'nikhil.diwakar@fsksurat.in' });
        assert.ok(Date.now() - t0 < WHO_WAIT_MS, 'answered well within ' + WHO_WAIT_MS + ' ms');
        const answers = page.posted.filter(p => p.data.type === 'whoami' && p.data.otvcam === 'ext');
        assert.ok(answers.length >= 1 && answers.every(p => p.target === 'https://fs-office-tv.up.railway.app'),
            'the answer is posted to this page\'s own origin only');
    } finally {
        page.w.stop();
    }

    const evil = fakePage('https://evil.example', bg);
    try {
        assert.equal(evil.dataset.otvHelper, undefined, 'another site is not told it may ask');
        const t0 = Date.now();
        const r = await askWho(evil.w, 300);
        assert.equal(r, null, 'no e-mail for another site');
        assert.ok(Date.now() - t0 >= 280, 'it simply times out');
        assert.ok(!evil.posted.some(p => p.data.otvcam === 'ext' && p.data.type === 'whoami'), 'nothing posted back');
    } finally {
        evil.w.stop();
    }
});

test('askWho without the extension resolves null after the short wait and never throws', async () => {
    const w = { location: { origin: 'https://fs-office-tv.up.railway.app' }, addEventListener() {}, removeEventListener() {}, postMessage() {} };
    const t0 = Date.now();
    assert.equal(await askWho(w, 120), null);
    assert.ok(Date.now() - t0 < 600);
    const broken = { location: { origin: 'x' }, addEventListener() { throw new Error('no'); }, removeEventListener() {}, postMessage() {} };
    assert.equal(await askWho(broken, 5000), null, 'a broken window resolves at once');
    assert.equal(helperInstalled({ document: { documentElement: { dataset: {} } } }), false);
});

// ---------- the share: 'cast start' carries args.presenter ----------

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

async function castStartArgs(presenter) {
    const code = '0518';
    const ntfy = makeNtfy();
    const topic = await otv.deriveTopic(code);
    const tv = await createFakeTv({ code, name: 'Room 7', publish: (t, env) => ntfy.publish(t, env, { cache: false }) });
    ntfy.subscribe(topic, ev => tv.handle(ev, 'ntfy'));
    const link = new otv.TvLink({ code, relay: 'https://ntfy.test', fetch: ntfy.fetch, EventSource: ntfy.EventSource, brokers: [] });
    const sender = new CastSender({ link, RTCPeerConnection: TxPC, window: {}, ackTimeoutMs: 6000, answerTimeoutMs: 6000, repeatMs: 100 });
    try {
        sender.start(new TxStream(), presenter === undefined ? undefined : { presenter });
        await until(() => tv.received('cast').length === 1, 6000, 'cast start');
        return { args: tv.received('cast')[0].args, sender, errors: tv.errors };
    } finally {
        if (sender.active) sender.stop('user');
        await sleep(30);
        try { link.close(); } catch (e) { /* closed */ }
    }
}

test('cast start carries the presenter (cleaned); without one it is as before', async () => {
    let r = await castStartArgs(chromePresenter('nikhil.diwakar@fsksurat.in'));
    assert.deepEqual(r.args.presenter, { name: 'Nikhil Diwakar', source: 'chrome', email: 'nikhil.diwakar@fsksurat.in' });
    assert.equal(r.args.action, 'start');
    assert.deepEqual(r.errors, []);
    r = await castStartArgs({ name: '  Ravi\u202e Kumar ', email: 'ravi@school.in', source: 'typed' });
    assert.deepEqual(r.args.presenter, { name: 'Ravi Kumar', source: 'typed' }, 'cleaned again by CastSender');
    r = await castStartArgs({ name: '', source: 'typed' });
    assert.equal('presenter' in r.args, false, 'nothing usable: no presenter key');
    r = await castStartArgs(undefined);
    assert.equal('presenter' in r.args, false, 'an older page (no options): unchanged');
});

test('envelope size: the largest cast start with a presenter stays far under 3,900 bytes', async () => {
    for (const code of ['4821', '482137']) {
        const key = await otv.deriveKey(code);
        const topic = await otv.deriveTopic(code);
        const name = 'न'.repeat(NAME_MAX); // 40 Devanagari letters: 3 bytes each in UTF-8
        const email = 'n'.repeat(64) + '@' + 'school.in'.padStart(EMAIL_MAX - 65, 's');
        assert.equal(cleanEmail(email), email, 'an 80-character e-mail is valid');
        const presenter = cleanPresenter({ name, email, source: 'chrome' });
        assert.equal(presenter.email.length, EMAIL_MAX);
        const m = { v: 1, dir: 'c2t', id: otv.newId(), ts: Date.now(), cmd: 'cast',
            args: { action: 'start', session: otv.newId(32), owner: 'o'.repeat(64), ticket: otv.newId(32), presenter } };
        const env = await otv.seal(key, topic, m);
        assert.ok(env.length < otv.MAX_ENVELOPE_BYTES && env.length < 1000, code + ': ' + env.length + ' bytes');
    }
});
