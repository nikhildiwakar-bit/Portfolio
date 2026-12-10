// Office TV 4.8: the laptop is told why the TV stopped (and when its screen goes off), so it can alert the person.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CastReceiver, CastSender, TV_REASONS, readControl } from '../../../tv/cast.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

class FakeDC extends EventTarget {
    constructor() { super(); this.readyState = 'open'; this.sent = []; this.label = 'otv'; }
    send(d) { this.sent.push(d); }
}

function receiver() {
    const rx = new CastReceiver({ code: '4711', relay: 'https://ntfy.example', session: 's1', statsMs: 0, window: {} });
    const relay = [];
    rx.channel = { send: async (c, d) => { relay.push(c + ':' + d); }, close() {}, probe() {} };
    rx.state = 'playing';
    rx.pc = { connectionState: 'connected', iceConnectionState: 'connected', close() {} };
    rx.lanChecked = true;
    const dc = new FakeDC();
    rx._watchChannel(dc);
    return { rx, dc, relay };
}

test('TV side: ending for a TV reason says it on the data channel and the relay', async () => {
    for (const why of ['screen-off', 'other-app', 'back', 'tv-error', 'replaced']) {
        const { rx, dc, relay } = receiver();
        rx.end(why);
        await sleep(5);
        // The reason first, then the plain 'bye' every laptop page version stops on.
        const i = dc.sent.indexOf(JSON.stringify({ type: 'tvbye', reason: why }));
        assert.ok(i >= 0 && dc.sent[i + 1] === 'bye', why + ': ' + dc.sent.join(','));
        assert.ok(relay.includes('bye:' + why), why + ' on the relay');
    }
    const { rx, dc } = receiver();
    rx.end('stopped');
    assert.ok(dc.sent.includes('bye'), 'a plain stop stays a plain bye');
});

test('TV side: the screen going off / another app / back on reaches the laptop without ending the share', () => {
    const { rx, dc } = receiver();
    rx.tvState('screen-off');
    rx.tvState('nonsense');
    rx.tvState('screen-on');
    const c = dc.sent.map(readControl).filter(Boolean);
    assert.deepEqual(c, [{ type: 'tvstate', state: 'screen-off' }, { type: 'tvstate', state: 'screen-on' }]);
    assert.equal(rx.state, 'playing');
});

function sender() {
    const states = [];
    const tv = [];
    const s = new CastSender({ link: { send: async () => {} }, window: {}, onstate: (st, d) => states.push([st, d]), ontvstate: x => tv.push(x) });
    s.state = 'sharing';
    return { s, states, tv };
}

test('laptop side: "bye:<reason>" from the TV ends the share with that reason; unknown reasons are plain', () => {
    for (const why of TV_REASONS) {
        const { s, states } = sender();
        s._tvStopped(why);
        assert.deepEqual(states.at(-1), ['stopped', { reason: 'tv', tvReason: why }]);
    }
    const { s, states } = sender();
    s._tvStopped('<script>');
    assert.deepEqual(states.at(-1), ['stopped', { reason: 'tv', tvReason: '' }]);
});

test('laptop side: the TV screen state arrives as ontvstate, the share goes on', () => {
    const { s, tv, states } = sender();
    s._onControl({ type: 'tvstate', state: 'screen-off' });
    assert.deepEqual(tv, ['screen-off']);
    assert.equal(s.tvScreen, 'screen-off');
    assert.equal(states.length, 0);
});

test('laptop side: the TV reason then a plain bye (an older page would stop on the bye alone)', () => {
    const { s, states } = sender();
    s._onControl({ type: 'tvbye', reason: 'screen-off' });
    s._tvStopped(s._tvByeReason);
    assert.deepEqual(states.at(-1), ['stopped', { reason: 'tv', tvReason: 'screen-off' }]);
});
