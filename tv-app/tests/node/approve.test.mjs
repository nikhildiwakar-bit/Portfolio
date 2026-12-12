// Office TV 5.3: "Ask before showing a laptop" (TV setting, on by default). The receiver URL says ask=1 (with the
// presenter); then every laptop, on the TV's own network too, waits for "Allow" on the TV before anything of it is
// shown. Off = the 4.3-5.2 behaviour (only guests on another network are asked). A reconnect of an allowed session
// never asks again; the same browser's quick re-share is decided by the TV app (it opens that page without ask=1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CastReceiver, CastSender, approvalText, parseReceiverFragment, readControl } from '../../../tv/cast.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const SESSION = 'k3j9x0abcd12ef';

class FakeDC extends EventTarget {
    constructor() { super(); this.readyState = 'connecting'; this.sent = []; this.label = 'otv'; }
    send(d) { this.sent.push(d); }
    _open() { this.readyState = 'open'; this.dispatchEvent(new Event('open')); }
}

/** A receiver connected to a laptop at `address`; code '4711' (4 digits: the network check) unless given. */
function connected({ address = '192.168.1.77', code = '4711', approve, approveMs, askEvery, presenter, video, onapproval } = {}) {
    const rx = new CastReceiver({ code, relay: 'https://ntfy.example', session: SESSION, ip: '192.168.1.40',
        statsMs: 0, window: {}, approve, approveMs, video, holdMs: 0, askEvery, presenter, onapproval });
    const relaySent = [];
    rx.channel = { send: async (c, d) => { relaySent.push(c + ':' + d); }, close() {}, probe() {} };
    rx.state = 'connecting';
    rx.pc = {
        connectionState: 'connected', iceConnectionState: 'connected', close() {},
        getStats: async () => new Map([
            ['p', { id: 'p', type: 'candidate-pair', state: 'succeeded', nominated: true, selected: true, localCandidateId: 'l', remoteCandidateId: 'r' }],
            ['t', { id: 't', type: 'transport', selectedCandidatePairId: 'p' }],
            ['l', { id: 'l', type: 'local-candidate', address: '192.168.1.40', candidateType: 'host' }],
            ['r', { id: 'r', type: 'remote-candidate', address, candidateType: 'host' }],
        ]),
    };
    const shown = [];
    rx.ontrack = s => shown.push(s);
    rx._media = ['stream', 'track'];
    const dc = new FakeDC();
    rx._watchChannel(dc);
    return { rx, dc, relaySent, shown };
}

const controls = dc => dc.sent.map(m => readControl(m)).filter(Boolean);
const fakeVideo = () => ({ caps: () => JSON.stringify({ codecs: ['avc'], maxWidth: 1920, maxHeight: 1080, maxFps: 60 }), start: () => true, stop() {} });
const NIKHIL = { name: 'Nikhil Diwakar', email: 'nikhil.diwakar@fsksurat.in', source: 'chrome' };

test('receiver URL: ask=1 with the presenter and the line\'s wait; older fragments unchanged', () => {
    const base = '#s=' + SESSION + '&code=4711&ip=192.168.1.40';
    assert.deepEqual(parseReceiverFragment(base), { session: SESSION, code: '4711', relay: 'https://ntfy.sh', ip: '192.168.1.40' });
    const p = parseReceiverFragment(base + '&ask=1&pn=Nikhil%20Diwakar&pe=nikhil.diwakar%40fsksurat.in&ps=chrome&aw=60');
    assert.equal(p.askEvery, true);
    assert.deepEqual(p.presenter, NIKHIL);
    assert.equal(p.approveMs, 60000);
    const typed = parseReceiverFragment(base + '&ask=1&pn=%20Ravi%20%20K%20&ps=typed&pe=x%40y.in');
    assert.deepEqual(typed.presenter, { name: 'Ravi K', source: 'typed' }, 'typed: cleaned, no e-mail');
    const bare = parseReceiverFragment(base + '&ask=1&aw=5');
    assert.equal(bare.askEvery, true);
    assert.equal('presenter' in bare, false);
    assert.equal('approveMs' in bare, false, 'aw outside 15..300 s is ignored (the 90 s default)');
    assert.equal('askEvery' in parseReceiverFragment(base + '&ask=0'), false);
});

test('approvalText: the presenter\'s name, else "A laptop ...", the guest hint for another network', () => {
    assert.deepEqual(approvalText({ every: true, other: false, presenter: NIKHIL }), {
        title: 'Nikhil Diwakar wants to show their screen', who: 'nikhil.diwakar@fsksurat.in',
        text: 'It is on the same network as this TV. Allow it only if you expect this share. The laptop shows this number:',
    });
    assert.equal(approvalText({ every: true, other: false, presenter: { name: 'Ravi', source: 'typed' } }).who, 'name typed on the laptop');
    assert.equal(approvalText({ every: true, other: false }).title, 'A laptop wants to show its screen');
    assert.equal(approvalText({ every: true, other: false }).who, '');
    assert.match(approvalText({ every: true, other: true }).text, /another network/);
    // Setting off: a guest on another network sees the 4.3 question, word for word.
    assert.deepEqual(approvalText({ every: false, other: true }), {
        title: 'A guest laptop wants to share its screen', who: '',
        text: 'It is on another network. Allow it only if the guest\'s laptop shows this number:',
    });
});

test('ask on: a laptop on the TV\'s own network waits for Allow; nothing (not even direct video) before it', async () => {
    let resolveOk;
    let gotPin = '';
    let gotInfo = null;
    const answers = [];
    const { rx, dc, shown } = connected({
        askEvery: true, presenter: NIKHIL, video: fakeVideo(), onapproval: a => answers.push(a),
        approve: (pin, info) => { gotPin = pin; gotInfo = info; return new Promise(r => { resolveOk = r; }); },
    });
    let prepared = 0;
    rx.onprepare = () => { prepared++; };
    dc._open();
    assert.deepEqual(controls(dc), [], 'no direct-video hello or camera before the OK');
    rx._onConn();
    await sleep(30);
    assert.match(gotPin, /^\d{3}$/);
    assert.equal(gotInfo.every, true);
    assert.equal(gotInfo.other, false, 'same network');
    assert.equal(gotInfo.presenter.name, 'Nikhil Diwakar');
    assert.equal(rx.guest, false, 'not a guest');
    assert.deepEqual(shown, [], 'nothing on the TV before Allow');
    assert.equal(prepared, 0, 'not even attached hidden');
    assert.deepEqual(controls(dc), [{ type: 'guest', state: 'waiting', pin: gotPin, ask: 'every', network: 'same' }],
        'the laptop is told to wait (older laptops read it as the guest wait, with the same number)');
    let started = 0;
    rx.video.start = () => { started++; return true; };
    dc.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify({ type: 'video', v: 1, state: 'start', codec: 'avc', width: 1920, height: 1080 }) }));
    assert.equal(started, 0, 'no direct video before Allow');
    resolveOk(true);
    await sleep(20);
    assert.deepEqual(shown, ['stream']);
    assert.deepEqual(answers, ['allowed']);
    const c = controls(dc);
    assert.deepEqual(c[1], { type: 'guest', state: 'allowed' });
    assert.equal(c[2].type, 'native', 'direct video offered after Allow');
    rx.end('stopped');
});

test('ask off: the old behaviour (same network shown at once, no question, no guest message)', async () => {
    let asked = 0;
    const { rx, dc, shown } = connected({ askEvery: false, approve: async () => { asked++; return true; } });
    dc._open();
    rx._onConn();
    await sleep(30);
    assert.equal(asked, 0);
    assert.deepEqual(shown, ['stream']);
    assert.deepEqual(controls(dc).filter(c => c.type === 'guest'), []);
    rx.end('stopped');
});

test('ask on: "Don\'t allow" and no answer in time end with "denied"; nothing shown; the answer is reported', async () => {
    for (const [approve, want] of [[async () => false, 'denied'], [() => new Promise(() => {}), 'timeout']]) {
        const answers = [];
        const { rx, dc, relaySent, shown } = connected({ askEvery: true, approve, approveMs: 60, onapproval: a => answers.push(a) });
        let ended = '';
        rx.onend = r => { ended = r; };
        dc._open();
        rx._onConn();
        await sleep(800);
        assert.equal(ended, 'denied');
        assert.deepEqual(answers, [want]);
        assert.deepEqual(shown, []);
        assert.ok(dc.sent.includes('bye:denied'));
        assert.ok(relaySent.includes('bye:denied'));
    }
});

test('ask on: a reconnect (ICE restart) of an allowed session is not asked again', async () => {
    let asks = 0;
    const { rx, dc, shown } = connected({ askEvery: true, approve: async () => { asks++; return true; } });
    dc._open();
    rx._onConn();
    await sleep(30);
    assert.equal(asks, 1);
    assert.deepEqual(shown, ['stream']);
    // The connection drops and comes back (the laptop's ICE restart on the same connection).
    rx.pc.connectionState = 'disconnected';
    rx._onConn();
    assert.equal(rx.state, 'reconnecting');
    rx.pc.connectionState = 'connected';
    rx._onConn();
    await sleep(30);
    assert.equal(asks, 1, 'asked once');
    assert.equal(rx.state, 'playing');
    assert.equal(controls(dc).filter(c => c.type === 'guest' && c.state === 'waiting').length, 1);
    clearTimeout(rx._graceTimer);
    rx.end('stopped');
});

test('ask on: a connection blip while the question is on screen does not ask twice', async () => {
    let asks = 0;
    let resolveOk;
    const { rx, dc, shown } = connected({ askEvery: true, approve: () => { asks++; return new Promise(r => { resolveOk = r; }); } });
    dc._open();
    rx._onConn();
    await sleep(30);
    rx.pc.connectionState = 'disconnected';
    rx._onConn();
    rx.pc.connectionState = 'connected';
    rx._onConn();
    await sleep(30);
    assert.equal(asks, 1);
    resolveOk(true);
    await sleep(10);
    assert.deepEqual(shown, ['stream']);
    clearTimeout(rx._graceTimer);
    rx.end('stopped');
});

test('ask on: the TV app\'s quick re-share by the same browser opens the page without ask=1: shown at once', async () => {
    // CastActivity.mustAsk (JVM CommandsTest) keeps the earlier OK; the page then gets no ask=1.
    const p = parseReceiverFragment('#s=' + SESSION + '&code=4711&ip=192.168.1.40');
    let asked = 0;
    const { rx, dc, shown } = connected({ askEvery: !!p.askEvery, approve: async () => { asked++; return true; } });
    dc._open();
    rx._onConn();
    await sleep(30);
    assert.equal(asked, 0);
    assert.deepEqual(shown, ['stream']);
    rx.end('stopped');
});

test('ask on, another network: one question (guest hint), not two', async () => {
    let asks = 0;
    let info = null;
    const { rx, dc, shown } = connected({ address: '203.0.113.5', askEvery: true, approve: async (pin, i) => { asks++; info = i; return true; } });
    dc._open();
    rx._onConn();
    await sleep(30);
    assert.equal(asks, 1);
    assert.equal(info.other, true);
    assert.equal(rx.guest, true);
    assert.deepEqual(shown, ['stream']);
    const w = controls(dc).find(c => c.state === 'waiting');
    assert.equal(w.ask, 'every');
    assert.equal('network' in w, false);
    rx.end('stopped');
});

test('ask on, a relay (non-digit) code: held for Allow too; without an approve callback never shown', async () => {
    let asks = 0;
    const a = connected({ code: '7K3M9QX2TD', askEvery: true, approve: async () => { asks++; return true; } });
    a.dc._open();
    a.rx._onConn();
    await sleep(30);
    assert.equal(asks, 1);
    assert.deepEqual(a.shown, ['stream']);
    a.rx.end('stopped');

    const b = connected({ askEvery: true });
    let ended = '';
    b.rx.onend = r => { ended = r; };
    b.dc._open();
    b.rx._onConn();
    await sleep(800);
    assert.equal(ended, 'denied');
    assert.deepEqual(b.shown, []);
});

test('laptop: the TV\'s ask:"every" wait sets guestEvery (5.3 text); an older TV\'s guest wait does not', () => {
    const states = [];
    const s = new CastSender({ link: { send: async () => {} }, window: {}, onstate: st => states.push(st) });
    s.state = 'sharing';
    s._onControl({ type: 'guest', state: 'waiting', pin: '042', ask: 'every', network: 'same' });
    assert.equal(s.state, 'approval');
    assert.equal(s.guestEvery, true);
    assert.equal(s.guestSameNetwork, true);
    assert.equal(s.guestPin, '042');
    const old = new CastSender({ link: { send: async () => {} }, window: {} });
    old.state = 'sharing';
    old._onControl({ type: 'guest', state: 'waiting', pin: '042' });
    assert.equal(old.state, 'approval');
    assert.equal(old.guestEvery, false);
});
