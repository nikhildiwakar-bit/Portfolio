// The extension's own scripts (camera-extension/*.js) around the real website and receiver. Full Chromium
// (which can load extensions) cannot run here, so: meeting-page.js runs as the page's first script, the two bridges
// run with a stand-in `chrome.runtime`, and background.js runs in Node with ports wired to the pages.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODE_C, RECORD_DISPLAY, SHOTS, acquire, open, receiverFor, receiverPlaying, release, reset, until } from './harness.mjs';

let E;
before(async () => { E = await acquire(); });
after(release);
beforeEach(reset);

const EXT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'tv', 'camera-extension');
const src = f => readFileSync(join(EXT, f), 'utf8');

/** background.js in Node, with a fake chrome.runtime. Returns attach(page) to give a page its bridge. */
function fakeExtension() {
    const listeners = [];
    const chrome = { runtime: { id: 'otvtest', onConnect: { addListener: f => listeners.push(f) } } };
    new Function('chrome', src('background.js'))(chrome);
    let n = 0;
    const ports = new Map();
    return async function attach(page, bridgeFile) {
        await page.exposeBinding('__extConnect', (_src, name) => {
            const id = ++n;
            const onMsg = [], onDis = [];
            const port = {
                name, sender: { id: 'otvtest' },
                postMessage: m => { page.evaluate(([id, m]) => window.__extDeliver(id, m), [id, m]).catch(() => {}); },
                onMessage: { addListener: f => onMsg.push(f) },
                onDisconnect: { addListener: f => onDis.push(f) },
                _onMsg: onMsg, _onDis: onDis,
            };
            ports.set(id, port);
            page.on('close', () => { for (const f of onDis) f(port); });
            for (const f of listeners) f(port);
            return id;
        });
        await page.exposeBinding('__extSend', (_src, id, m) => { const p = ports.get(id); if (p) for (const f of p._onMsg) f(m); });
        // chrome.runtime.connect for the bridge (it normally runs in the extension's isolated world).
        await page.ctx.addInitScript(code => {
            const handlers = new Map();
            window.__extDeliver = (id, m) => { for (const f of handlers.get(id) || []) f(m); };
            window.chrome = window.chrome || {};
            window.chrome.runtime = {
                connect: ({ name }) => {
                    const port = { _id: 0, _q: [], onMessage: { addListener: f => { port._h.push(f); } }, onDisconnect: { addListener() {} }, _h: [],
                        postMessage: m => { if (port._id) window.__extSend(port._id, m); else port._q.push(m); } };
                    window.__extConnect(name).then(id => {
                        port._id = id;
                        handlers.set(id, port._h);
                        for (const m of port._q) window.__extSend(id, m);
                        port._q = [];
                    });
                    return port;
                },
            };
            // The bridge after the page's first script has set things up (like document_start, but with chrome.runtime).
            new Function(code)();
        }, src(bridgeFile));
    };
}

test('extension scripts: a meeting tab lists "Office TV camera", shows it, and lets it go', { timeout: 120000 }, async () => {
    const attach = fakeExtension();
    const sender = await open({ viewport: { width: 1280, height: 860 }, init: [RECORD_DISPLAY] });
    await attach(sender, 'site-bridge.js');
    const rx = receiverFor(E.tvC);
    await sender.goto(E.web.url + '/tv/');
    await sender.fill('#code', CODE_C);
    await sender.click('#shareBtn');
    await sender.waitForFunction(() => document.getElementById('liveChip').textContent === 'Live', null, { timeout: 30000 });
    const tv = await rx.wait(1);
    await receiverPlaying(tv);
    await sender.waitForSelector('#camPanel', { state: 'visible', timeout: 10000 });
    assert.equal(await sender.evaluate(() => document.documentElement.dataset.otvCameraExt), '1', 'the site sees the extension');
    assert.equal(await sender.isVisible('#camHow'), true, 'how to pick it in the meeting');

    const meet = await open({ viewport: { width: 1000, height: 760 }, init: [{ fn: code => { new Function(code)(); }, arg: src('meeting-page.js') }] });
    await attach(meet, 'meeting-bridge.js');
    await meet.goto(E.web.url + '/tv/camera-test.html');
    await meet.click('#list');
    await until(() => meet.evaluate(() => Array.from(document.querySelectorAll('#cams option')).some(o => o.value === 'office-tv-camera')), 10000, 'listed');
    const labels = await meet.$$eval('#cams option', os => os.map(o => o.textContent));
    console.log('# cameras in the meeting tab: ' + JSON.stringify(labels));
    assert.ok(labels.length >= 2, 'the laptop camera stays in the list too');
    await meet.selectOption('#cams', 'office-tv-camera');
    await meet.click('#use');
    await until(() => meet.evaluate(() => document.getElementById('video').videoWidth > 0), 20000, 'meeting shows the TV camera');
    const q = await meet.evaluate(async () => {
        const v = document.getElementById('video');
        const a = v.getVideoPlaybackQuality().totalVideoFrames;
        await new Promise(r => setTimeout(r, 1500));
        return { w: v.videoWidth, h: v.videoHeight, frames: v.getVideoPlaybackQuality().totalVideoFrames - a, msg: document.getElementById('msg').textContent };
    });
    console.log('# meeting video: ' + JSON.stringify(q));
    assert.ok(q.frames > 5);
    assert.ok(q.w >= 640, 'sharp from the start: ' + q.w + 'x' + q.h);
    assert.equal(await tv.evaluate(() => !!window.__otvCast.camTrack), true, 'the TV camera is on');
    assert.equal(await sender.textContent('#camText'), 'Your meeting is using the TV camera.');
    await sender.screenshot({ path: join(SHOTS, 'ext-sender.png') });
    await meet.screenshot({ path: join(SHOTS, 'ext-meeting.png') });

    // The laptop's own camera still works (the extension only answers for "Office TV camera").
    const own = await meet.evaluate(async () => {
        const s = await navigator.mediaDevices.getUserMedia({ video: true });
        const label = s.getVideoTracks()[0].label;
        s.getTracks().forEach(t => t.stop());
        return label;
    });
    assert.ok(own && own !== 'Office TV camera', 'laptop camera: ' + own);

    // The meeting turns its camera off: the TV camera goes off.
    await meet.evaluate(() => document.getElementById('video').srcObject.getTracks().forEach(t => t.stop()));
    await until(() => tv.evaluate(() => !window.__otvCast.camTrack), 10000, 'TV camera off after the meeting let go');
    assert.equal(await sender.evaluate(() => window.__otvCamera.users.size), 0);

    // Picked again, then sharing stops: the meeting's track ends and "Office TV camera" leaves the list.
    await meet.click('#use');
    await until(() => tv.evaluate(() => !!window.__otvCast.camTrack), 10000, 'on again');
    await sender.click('#stopBtn');
    await until(() => meet.evaluate(() => document.getElementById('video').srcObject === null), 10000, 'meeting track ended');
    await meet.click('#list');
    await until(() => meet.evaluate(() => !Array.from(document.querySelectorAll('#cams option')).some(o => o.value === 'office-tv-camera')), 10000, 'gone from the list');
    await tv.done();
    await meet.done();
    await sender.done();
});
