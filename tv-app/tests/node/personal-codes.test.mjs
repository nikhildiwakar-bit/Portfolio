// Office TV 4.9+ personal codes (6 digits, "4821-37") on the website side (tv/otv.js, tv/relay.js, tv/cast.js): the v3
// vectors, a receiver on a personal code keeps the network check (lanOnly) and the MQTT 'ready', and it only hears
// its own laptop (signals sealed with the TV code's key are ignored); and envelope sizes of the line's messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as otv from '../../../tv/otv.js';
import { Relay } from '../../../tv/relay.js';
import { CastChannel, CastReceiver, signalMessages } from '../../../tv/cast.js';
import { startFakeMqtt } from './fake-mqtt.mjs';
import { makeNtfy } from './fake-ntfy.mjs';

const V = JSON.parse(readFileSync(new URL('../vectors.json', import.meta.url), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hex = b => Buffer.from(b).toString('hex');

test('v3 vectors: 6-digit codes normalize, display as 4821-37, share the TV code\'s topic and have their own key', async () => {
    const s = V.slot;
    for (const c of ['482137', '4821 37', '4821-37', ' 48-21-37 ']) assert.equal(otv.normalizeCode(c), s.code, c);
    for (const c of ['48213', '4821370', '4821-3']) assert.equal(otv.normalizeCode(c), null, c);
    for (const n of V.normalize) assert.equal(otv.normalizeCode(n.input), n.output, n.input);
    assert.equal(otv.displayCode(s.code), s.displayCode);
    assert.equal(otv.tvCodeOf(s.code), s.tvCode);
    assert.ok(otv.isSlotCode(s.code) && !otv.isShortCode(s.code) && otv.isDigitCode(s.code) && otv.isDigitCode('4821'));
    assert.equal(await otv.deriveTopic(s.code), s.topic);
    assert.equal(await otv.deriveTopic(s.code), await otv.deriveTopic(s.tvCode));
    assert.equal(hex(await otv.deriveKeyBytes(s.code)), s.keyHex);
    const key = await otv.deriveKey(s.code);
    const iv = Buffer.from(s.message.ivHex, 'hex');
    assert.equal(await otv.sealText(key, s.topic, s.message.plaintext, iv), s.message.envelope);
    assert.deepEqual(await otv.open(key, s.topic, s.message.envelope), JSON.parse(s.message.plaintext));
    assert.equal(await otv.open(await otv.deriveKey(s.tvCode), s.topic, s.message.envelope), null, 'the TV code\'s key cannot open it');
    assert.equal(new Relay({ topic: s.topic, code: s.code }).short, true, 'relay.js: a 6-digit code uses the brokers');
    assert.equal(new otv.TvLink({ code: '4821-37' }).short, true);
});

test('a receiver on a personal code: lanOnly, MQTT ready, and only its own laptop\'s signals count', async () => {
    const b = await startFakeMqtt();
    const ntfy = makeNtfy();
    const code = '482137';
    const topic = await otv.deriveTopic(code);
    const session = 'personalsession01';
    try {
        const rx = new CastReceiver({ code, session, relay: 'https://ntfy.test', fetch: ntfy.fetch, EventSource: ntfy.EventSource, brokers: [b.url], window: {} });
        assert.equal(rx.lanOnly, true, 'a 6-digit code keeps the network check and the guest question');
        const ch = new CastChannel({ code, session, out: 'r2c', announce: true, relay: 'https://ntfy.test', fetch: ntfy.fetch,
            EventSource: ntfy.EventSource, brokers: [b.url], repeatMs: 100 });
        assert.equal(ch.short, true);
        assert.equal(ch.announce, true);
        const got = [];
        ch.onsignal = (cast, data) => got.push(cast + ':' + data);
        await ch.init();
        await ch.waitOpen(3000);
        const mtopic = 'officetv/' + topic;
        const deadline = Date.now() + 3000;
        while (!b.published.of(mtopic).length && Date.now() < deadline) await sleep(20);
        const ready = b.published.of(mtopic)[0];
        assert.ok(ready, "'ready' over MQTT on the TV code's topic");
        assert.equal((await otv.open(await otv.deriveKey(code), topic, ready.text)).cast, 'ready', 'sealed with the personal key');
        // An offer sealed with the TV code's key (anyone in the room knows it) is ignored; the personal key's is heard.
        for (const [c, data] of [['4821', 'from-tv-key'], [code, 'from-personal-key']]) {
            const key = await otv.deriveKey(c);
            for (const m of signalMessages({ dir: 'c2r', session, cast: 'offer', data })) b.publish(mtopic, await otv.seal(key, topic, m));
        }
        const end = Date.now() + 3000;
        while (!got.length && Date.now() < end) await sleep(20);
        await sleep(200);
        assert.deepEqual(got, ['offer:from-personal-key']);
        ch.close();
        rx.end('stopped');
    } finally {
        await b.close();
    }
});

test('envelope sizes: the largest join ack and every t2l push stay under 3,900 bytes', async () => {
    const key = await otv.deriveKey('482137');
    const topic = await otv.deriveTopic('482137');
    const forty = 'W'.repeat(40);
    const status = {
        name: forty, model: 'Some Very Long Manufacturer Name Interactive Panel Model X-9000 Pro Max', android: '14',
        appVersion: '4.9', flavor: 'full', features: ['cast', 'phone', 'queue'], phone: true, phonePort: 47309, phoneConnected: false,
        accessibility: true, needsPermission: false, keepAwake: true, webview: '131.0.6778.135', webviewOk: true, casting: true,
        busy: true, tvId: 'abcdefghij123456', mode: 'line', line: 10, autoOpen: 'blocked-setup-needed',
        homeApp: 'com.google.android.apps.tv.launcherx', lastProblem: forty + forty, problems7d: 99,
    };
    const queue = { v: 1, mode: 'line', state: 'waiting', pos: 10, of: 11, code: '482137', turnMs: 120000, left: 119000, beatMs: 60000, paused: false };
    const ack = { v: 1, dir: 't2c', id: otv.newId(), re: otv.newId(), ts: Date.now(), ok: true,
        msg: 'You are number 10 in line for ' + forty + '.', data: { queue, status }, part: 0, parts: 1 };
    const env = await otv.seal(key, topic, ack);
    assert.ok(env.length < otv.MAX_ENVELOPE_BYTES, 'join ack: ' + env.length);
    const join = { v: 1, dir: 'c2t', id: otv.newId(), ts: Date.now(), cmd: 'queue', args: { action: 'join', ticket: otv.newId(32), name: forty, mqtt: true } };
    assert.ok((await otv.seal(key, topic, join)).length < 600, 'join command');
    for (const body of [{ q: 'pos', pos: 10, of: 11 }, { q: 'turn', ms: 120000 }, { q: 'removed', why: 'new-meeting' }]) {
        const m = Object.assign({ v: 1, dir: 't2l', id: otv.newId(), ts: Date.now(), ticket: otv.newId(32) }, body);
        const e = await otv.seal(key, topic, m);
        assert.ok(e.length < 500, body.q + ': ' + e.length);
    }
});
