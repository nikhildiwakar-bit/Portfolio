// End-to-end "Share screen": the website (sender) and tv/receive.html (the page the TV app shows) run in two
// Chromium pages. They signal over a local MQTT broker (standing in for the public ones) and the local mock relay
// (standing in for https://ntfy.sh) with real encryption, and WebRTC media flows between the pages. The fake TV
// acks 'cast' and "opens" the receiver like CastActivity does. Run: node --test tv-app/tests/web/
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import {
    CODE_C, CODE_OLD, FAKE_NATIVE, HAS_TLS, NTFY_ONLY, PAGE_DISPLAY, RECORD_DISPLAY, SHOTS, STILL_DISPLAY, acquire, assertLayout, lanIp, mqttTo, open,
    postedTo, receiverFor, receiverPlaying, release, reset, sentTo, sleep, text, timeouts, until,
} from './harness.mjs';
import { PUSH_OUT, REFINE_MAX } from '../../../tv/steady.js';
import * as otv from '../../../tv/otv.js';
import { sameNetworkAddress, withLanCandidates } from '../../../tv/cast.js';

let E;
before(async () => { E = await acquire(); });
after(release);
beforeEach(reset);

const skip = !HAS_TLS && 'openssl missing';
const label = page => page.$eval('#liveTitle', el => el.textContent);
/** ntfy messages posted to one TV's topic (other tests' stragglers go to other topics); sentTo() adds MQTT. */
const postsTo = tv => E.relay.posts.filter(p => p.topic === tv.topic).length;
const sharing = (page, ms = 30000) => page.waitForFunction(() => /^Sharing to /.test(document.getElementById('liveLabel').textContent)
    && document.getElementById('liveChip').textContent === 'Live', null, { timeout: ms });
const receiverClosed = p => until(() => p.evaluate(() => window.__closed >= 1 && window.__otvCast.state === 'ended').catch(() => false), 10000, 'receiver closed');
const SOUND_TEXTS = [
    'Sound plays on the TV only.',
    'Sound plays on the TV. Lower the laptop volume if you hear the sound twice.',
    'No sound is going to the TV. Click “Share again with sound”, pick the Chrome tab and keep “Also share tab audio” on.',
];

/** Opens the site and shares to `code` (typed, then Enter or the button). */
async function shareTo(page, code, { enter = false } = {}) {
    await page.goto(E.web.url + '/tv/');
    await page.fill('#code', code);
    if (enter) await page.press('#code', 'Enter');
    else await page.click('#shareBtn');
}

/** Frames per second over `ms`: framesSent of the outgoing video (sender) or framesDecoded (receiver). */
const measureFps = (page, side, ms = 3000) => page.evaluate(async ([side, ms]) => {
    const pc = side === 'tx' ? window.__otvCastSender.pc : window.__otvCast.pc;
    const count = async () => {
        let n = 0;
        (await pc.getStats()).forEach(r => {
            if (side === 'tx' && r.type === 'outbound-rtp' && r.kind === 'video') n += r.framesSent || 0;
            if (side === 'rx' && r.type === 'inbound-rtp' && r.kind === 'video') n += r.framesDecoded || 0;
        });
        return n;
    };
    const a = await count();
    const t = performance.now();
    await new Promise(r => setTimeout(r, ms));
    return (await count() - a) / ((performance.now() - t) / 1000);
}, [side, ms]);

test('a 4-digit code: one click shares with TV-only sound; the TV plays a steady picture; Stop, then Share again', { skip, timeout: 120000 }, async () => {
    const sender = await open({ viewport: { width: 1440, height: 900 }, init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC);
    const t0 = Date.now();
    await shareTo(sender, CODE_C);

    // The picker opened straight from that click, with the quality options and the sound on the TV only.
    const gdm = await sender.evaluate(() => window.__gdm.calls);
    assert.ok(gdm.length >= 1);
    assert.equal(gdm[0].active, true, 'still inside the user gesture');
    assert.deepEqual(gdm[0].options.video, { displaySurface: 'browser', width: { ideal: 1920, max: 1920 }, height: { ideal: 1080, max: 1080 }, frameRate: { ideal: 60, max: 60 } });
    assert.deepEqual(gdm[0].options.audio, { suppressLocalAudioPlayback: true }, 'a shared tab is silent on the laptop');
    assert.equal(gdm[0].options.selfBrowserSurface, 'exclude');
    assert.equal(gdm[0].options.surfaceSwitching, 'include');
    assert.equal(gdm[0].options.systemAudio, 'include');

    await sharing(sender);
    const connectMs = Date.now() - t0;
    console.log('# page load + click to sharing: ' + connectMs + ' ms (the TV page opens 300 ms after the cast command)');
    assert.ok(connectMs < 10000, 'connected in ' + connectMs + ' ms');
    const receiver = await rx.wait(1);
    const info = await receiverPlaying(receiver);
    assert.equal(info.tracks, 1);
    assert.ok(info.width > 0 && info.height > 0);
    assert.equal(info.fit, 'contain');
    assert.deepEqual(info.render, { imageRendering: 'auto', transform: 'none', filter: 'none', position: 'fixed' }, 'drawn at full quality');
    assert.deepEqual(info.box, { left: 0, top: 0, width: 1280, height: 720 }, 'full screen');
    assert.equal(info.hash, '', 'the TV code is removed from the receiver address bar');
    assert.ok(info.overlay, 'no overlay while playing');
    await sleep(700);
    assert.ok(await receiver.evaluate(() => document.getElementById('video').currentTime) > info.time, 'video keeps playing');

    // Status panel: TV name (from the TV's ack), running clock, live mini preview, where the sound plays.
    const clock = async () => {
        const m = /^Sharing to Board Room · (\d\d):(\d\d):(\d\d)$/.exec(await label(sender));
        assert.ok(m, 'status line: ' + await label(sender));
        return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
    };
    const c1 = await until(async () => /Board Room/.test(await label(sender)) && clock(), 5000, 'the TV name');
    await sleep(2100);
    assert.ok(await clock() > c1, 'the clock runs');
    assert.equal(await text(sender, '#stopBtn'), 'Stop sharing');
    assert.ok(await sender.isHidden('#homeCard'), 'the panel takes the page');
    const pv = await until(() => sender.evaluate(() => {
        const v = document.getElementById('preview');
        const live = !!v.srcObject && v.srcObject.getVideoTracks()[0].readyState === 'live';
        return live && v.videoWidth > 0 ? { muted: v.muted } : null;
    }), 5000, 'mini preview');
    assert.equal(pv.muted, true);
    assert.equal(await sender.title(), 'Sharing to Board Room · Office TV');
    assert.ok(await sender.isVisible('#soundNote'));
    const sound = await text(sender, '#soundText');
    assert.ok(SOUND_TEXTS.includes(sound), 'sound status: ' + sound);
    assert.equal(await sender.$$eval('#soundToggle, [data-sound]', l => l.length), 0, 'no sound toggle');

    // Quality settings reached the encoder, through the steady track (at least 30 frames per second).
    const q = await sender.evaluate(async () => {
        const s = window.__otvCastSender;
        const p = s.videoSender.getParameters();
        const sent = s.videoSender.track;
        return {
            hint: s.stream.getVideoTracks()[0].contentHint, sentHint: sent.contentHint, steady: !!s.steady,
            wrapped: sent !== s.stream.getVideoTracks()[0], sentLive: sent.readyState,
            tick: performance.getEntriesByType('resource').some(e => /\/tv\/tick\.js/.test(e.name)),
            enc: p.encodings[0], degradation: p.degradationPreference, stats: await s.videoStats(),
        };
    });
    assert.equal(q.hint, 'detail');
    assert.equal(q.steady, true, 'steady frame rate on (MediaStreamTrackProcessor + Generator)');
    assert.equal(q.wrapped, true, 'the encoder gets the steady track');
    assert.equal(q.sentHint, 'detail', 'same content hint on the steady track');
    assert.equal(q.sentLive, 'live');
    assert.equal(q.tick, true, 'the tick worker runs (tv/tick.js)');
    assert.equal(q.enc.maxBitrate, 8000000);
    assert.equal(q.enc.maxFramerate, 60);
    assert.ok(q.enc.scaleResolutionDownBy >= 1 && q.enc.scaleResolutionDownBy <= 2, 'scale ' + q.enc.scaleResolutionDownBy);
    assert.ok(['maintain-framerate-and-resolution', 'maintain-resolution'].includes(q.degradation), q.degradation);
    await until(() => sender.evaluate(() => window.__otvCastSender.videoSender.getParameters().encodings[0].scaleResolutionDownBy > 1),
        10000, 'picture scaled to the TV screen (1920 x 1080 -> 1280 x 720)');
    console.log('# video: ' + JSON.stringify(q.stats) + ', display source: ' + await sender.evaluate(() => window.__gdm.source) + ', sound: ' + sound);

    // Relay: only ciphertext, and all of it over MQTT (no daily quota): the command, the offer (before the ack,
    // again for the TV page's 'ready'), the page's 'ready' and its answer. Not one ntfy message.
    assert.equal(postsTo(E.tvC), 0, 'no ntfy message while a broker is connected');
    const n = mqttTo(E.tvC).length;
    assert.ok(n >= 4 && n <= 20, 'MQTT messages: ' + n);
    assert.equal(E.tvC.received('cast').length, 1);
    assert.deepEqual(E.tvC.vias, ['mqtt', 'mqtt'], 'the TV got the line join (an older TV: not available) and the command over MQTT');
    assert.equal(E.tvC.received('queue').length, 1, 'the line join first (Office TV 4.9+)');
    assert.equal(E.tvC.received('ping').length, 0, 'no ping');
    const cmd = E.tvC.received('cast')[0];
    assert.equal(cmd.args.action, 'start');
    assert.match(cmd.args.session, /^[a-z0-9]{16}$/);
    for (const p of mqttTo(E.tvC)) assert.ok(/^otv1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(p.text) && !/a=candidate:|v=0/.test(p.text), 'only ciphertext on the relay');
    const msgs = await postedTo(E.tvC);
    const kinds = msgs.map(m => m.dir + ':' + (m.cmd || m.cast));
    for (const k of ['c2t:cast', 'c2r:offer', 'r2c:ready', 'r2c:answer']) assert.ok(kinds.includes(k), k + ' in ' + kinds.join(' '));
    assert.equal(kinds.filter(k => k === 'r2c:answer').length, 1, 'one answer');
    console.log('# relay messages (MQTT): ' + kinds.join(' '));
    await assertLayout(sender, '1440 sharing');
    await sender.screenshot({ path: join(SHOTS, 'sharing-1440-light.png') });
    await receiver.screenshot({ path: join(SHOTS, 'receiver-tv.png') });

    // Stop: the TV hears it over the data channel (no relay message) and closes the receiver.
    const before = sentTo(E.tvC);
    await sender.click('#stopBtn');
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 5000 });
    assert.equal(await text(sender, '#noticeTitle'), 'Sharing stopped.');
    assert.equal(await text(sender, '#shareLabel'), 'Share again');
    assert.equal(await sender.inputValue('#code'), CODE_C, 'the code is still typed in');
    assert.equal(await sender.evaluate(() => document.activeElement.id), 'shareBtn');
    await receiverClosed(receiver);
    assert.equal(sentTo(E.tvC), before, 'stopping used no relay messages');
    const ended = await sender.evaluate(() => ({
        capture: window.__gdm.stream.getTracks().every(t => t.readyState === 'ended'),
        steady: window.__otvCastSender.steady.track.readyState === 'ended',
    }));
    assert.deepEqual(ended, { capture: true, steady: true }, 'capture and steady track released');
    assert.equal(await sender.title(), 'Office TV · Share your laptop screen');
    assert.deepEqual(await sender.evaluate(() => Object.keys(localStorage).filter(k => k !== 'officetv.info')), [], 'no TV is saved');
    await until(() => E.relay.sseCount(E.tvC.topic) === 0, 5000, 'relay streams closed');
    await receiver.done();

    // Share again: one click, same code.
    await sender.click('#shareBtn');
    await sharing(sender);
    const second = await rx.wait(2);
    await receiverPlaying(second);
    assert.equal(E.tvC.received('cast').length, 2);
    await sender.click('#stopBtn');
    await receiverClosed(second);
    await second.done();
    await sender.done();
});

test('push-out: a still slide sends a few repeats to flush the TV decoder, then stays quiet', { skip, timeout: 120000 }, async () => {
    const run = async steady => {
        const init = [STILL_DISPLAY, RECORD_DISPLAY];
        if (!steady) init.push(() => { window.MediaStreamTrackGenerator = undefined; }); // like Safari / Firefox
        const sender = await open({ init });
        const rx = receiverFor(E.tvC);
        await shareTo(sender, CODE_C, { enter: true });
        await sharing(sender);
        const receiver = await rx.wait(1);
        await sender.evaluate(() => window.__gdmPoke()); // the next slide, once: the TV has a picture to show
        await until(() => receiver.evaluate(() => window.__otvCast.state === 'playing' && window.__otvCast.shown && document.getElementById('video').videoWidth > 0),
            20000, 'the slide on the TV');
        await sleep(1500); // past the start-up burst; the slide stays still from here on
        const [tx, tvFps] = await Promise.all([measureFps(sender, 'tx'), measureFps(receiver, 'rx')]);
        const s = await sender.evaluate(() => ({ source: window.__gdm.source, steady: window.__otvCastSender.steady && window.__otvCastSender.steady.stats }));
        await sender.click('#stopBtn');
        await receiverClosed(receiver);
        await receiver.done();
        await sender.done();
        return { tx, tvFps, s };
    };
    const on = await run(true);
    console.log('# still slide, steady: sent ' + on.tx.toFixed(1) + ' fps, TV decoded ' + on.tvFps.toFixed(1) + ' fps, ' + JSON.stringify(on.s));
    assert.equal(on.s.source, 'still canvas');
    assert.ok(on.s.steady && on.s.steady.frames <= 10, 'the still slide itself produced almost no frames: ' + JSON.stringify(on.s.steady));
    // Per new frame: PUSH_OUT repeats at once, then at most REFINE_MAX slower refinement repeats; then nothing.
    assert.ok(on.s.steady.repeats >= PUSH_OUT && on.s.steady.repeats <= (PUSH_OUT + REFINE_MAX) * (on.s.steady.frames + 2),
        'a few push-out and refinement repeats only: ' + JSON.stringify(on.s.steady));
    assert.ok(on.tvFps >= 0, 'TV frame rate ' + on.tvFps.toFixed(1) + ' fps');
    const off = await run(false);
    console.log('# still slide, without the steady track: sent ' + off.tx.toFixed(1) + ' fps, TV decoded ' + off.tvFps.toFixed(1) + ' fps');
    assert.equal(off.s.steady, null, 'no wrapper without MediaStreamTrackGenerator: the original track is sent');
});

// ---------- direct video (direct.js) to a TV app bridge (FAKE_NATIVE), with a 1920 x 1080 web page ----------

/** Shares the 1920 x 1080 page (PAGE_DISPLAY) to a receiver with the direct video bridge; resolves once the TV decodes. */
async function shareDirect(senderInit = [], viewport) {
    const sender = await open({ init: [PAGE_DISPLAY, RECORD_DISPLAY].concat(senderInit) });
    const rx = receiverFor(E.tvC, { init: [FAKE_NATIVE], viewport });
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await until(() => receiver.evaluate(() => window.__native && window.__native.decoded > 0).catch(() => false), 20000, 'direct video decoded on the TV');
    await until(() => sender.evaluate(() => !!window.__otvCastSender.direct && window.__otvCastSender.direct.config !== null), 5000, 'direct video on the laptop');
    await until(() => sender.evaluate(() => window.__gdmPageN >= 3), 5000, 'the start-up pages drawn'); // pokes come after them
    return { sender, receiver };
}

/** The next page on the laptop, then how sharp it is on the TV after `ms`: {n, psnr, edges}. */
async function pokeAndMeasure(sender, receiver, ms = 2500) {
    const n = await sender.evaluate(() => { window.__gdmPoke(); return window.__gdmPageN; });
    await sleep(ms);
    return Object.assign({ n }, await receiver.evaluate(k => window.__sharpness(k), n));
}

const captureInfo = sender => sender.evaluate(() => {
    const s = window.__otvCastSender;
    const t = s.stream.getVideoTracks()[0];
    const d = s.direct;
    return {
        settings: t.getSettings(), constraints: t.getConstraints(), fpsLevel: s.fpsLevel, direct: !!d,
        hardware: d ? d.hardware : null, small: d ? d.small : null, fps: d ? d.fps : null,
        config: d && d.config ? { codec: d.config.codec, width: d.config.width, height: d.config.height, framerate: d.config.framerate,
            bitrate: d.config.bitrate, contentHint: d.config.contentHint } : null,
    };
});

// Sharp enough on the TV: luma PSNR and edge energy against the original page. In this Chromium (software OpenH264)
// Office TV 4.9 measures about 30-31.5 dB and 0.99; 4.8 (1280 x 720, scaled up by the TV) measured 13.7 dB and 0.52.
const SHARP_DB = 27;
const SHARP_EDGES = 0.9;

test('direct video keeps a 1920 x 1080 web page sharp on a laptop without a hardware encoder', { skip, timeout: 120000 }, async () => {
    const { sender, receiver } = await shareDirect();
    // This Chromium has no hardware H.264 encoder: software at the full size (Office TV 4.8: 1280 x 720 for the whole share).
    const starts = await receiver.evaluate(() => window.__native.starts);
    assert.deepEqual(starts[starts.length - 1], ['avc', 1920, 1080], 'the TV decoder is started at 1920 x 1080: ' + JSON.stringify(starts));
    const cap = await captureInfo(sender);
    assert.equal(cap.direct, true);
    assert.equal(cap.hardware, false, 'software encoder in this test browser');
    assert.equal(cap.small, false);
    assert.deepEqual(cap.config, { codec: 'avc1.42E028', width: 1920, height: 1080, framerate: 30, bitrate: 6000000, contentHint: 'text' });
    assert.equal(cap.settings.width, 1920, 'the capture keeps its full size: ' + JSON.stringify(cap.settings));
    assert.equal(cap.settings.height, 1080);
    const sharp = await pokeAndMeasure(sender, receiver);
    console.log('# direct video, software 1080p: page ' + sharp.n + ' on the TV: ' + sharp.psnr.toFixed(1) + ' dB, edges ' + sharp.edges.toFixed(3)
        + ', TV ' + JSON.stringify(await receiver.evaluate(() => window.__native)));
    assert.ok(sharp.psnr >= SHARP_DB, 'PSNR ' + sharp.psnr.toFixed(1) + ' dB');
    assert.ok(sharp.edges >= SHARP_EDGES, 'edge energy ' + sharp.edges.toFixed(3));
    // Connection info: the picture row says what the TV gets.
    const info = await sender.evaluate(async () => {
        await window.__otvCastSender.connectionInfo();
        await new Promise(r => setTimeout(r, 300));
        const i = await window.__otvCastSender.connectionInfo();
        return { picture: i.rows.find(r => r.k === 'picture').value, res: i.rows.find(r => r.k === 'res').value, hints: i.verdict.hints };
    });
    assert.equal(info.picture, '1920 x 1080 at up to 30 fps');
    assert.equal(info.res, '1920 x 1080');
    assert.ok(!info.hints.some(h => /^Sending /.test(h)), JSON.stringify(info.hints));
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('a busy laptop lowers the frame rate, never the size (no TV decoder restart); calm again, one step back up', { skip, timeout: 120000 }, async () => {
    const { sender, receiver } = await shareDirect();
    const startsBefore = await receiver.evaluate(() => window.__native.starts.length);
    const steps = await sender.evaluate(async () => {
        const s = window.__otvCastSender;
        clearInterval(s._adaptTimer); // the test drives _adapt() itself
        s.direct.busy = () => true;
        const t = s.stream.getVideoTracks()[0];
        const out = [];
        for (let i = 0; i < 8; i++) {
            await s._adapt();
            const c = t.getConstraints();
            out.push({ fps: s.fpsLevel, max: c.frameRate && c.frameRate.max, w: c.width && c.width.max, h: c.height && c.height.max, direct: s.direct.fps });
        }
        return out;
    });
    assert.deepEqual(steps.map(x => x.fps), [60, 30, 30, 20, 20, 15, 15, 15], JSON.stringify(steps));
    assert.deepEqual(steps.filter(x => x.max).map(x => x.max).filter((v, i, a) => a.indexOf(v) === i), [30, 20, 15], 'capture frame rate 60 -> 30 -> 20 -> 15');
    assert.ok(steps.every(x => !x.max || (x.w === 1920 && x.h === 1080)), 'never a smaller capture: ' + JSON.stringify(steps));
    assert.equal(steps[7].direct, 15, 'the direct encoder sends at most 15 fps');
    const cap = await captureInfo(sender);
    assert.equal(cap.settings.width, 1920);
    assert.equal(cap.settings.height, 1080);
    assert.equal(cap.config.width, 1920, 'the encoder keeps 1920 x 1080');
    const sharp = await pokeAndMeasure(sender, receiver);
    console.log('# busy laptop at 15 fps: ' + sharp.psnr.toFixed(1) + ' dB, edges ' + sharp.edges.toFixed(3));
    assert.ok(sharp.psnr >= SHARP_DB && sharp.edges >= SHARP_EDGES, 'still sharp: ' + JSON.stringify(sharp));
    assert.equal(await receiver.evaluate(() => window.__native.starts.length), startsBefore, 'the TV decoder was never restarted');
    const picture = await sender.evaluate(async () => (await window.__otvCastSender.connectionInfo()).rows.find(r => r.k === 'picture').value);
    assert.equal(picture, '1920 x 1080 at up to 15 fps (this laptop is busy)');
    // Calm again: one step back up after 10 calm checks.
    const up = await sender.evaluate(async () => {
        const s = window.__otvCastSender;
        s.direct.busy = () => false;
        const out = [];
        for (let i = 0; i < 10; i++) { await s._adapt(); out.push(s.fpsLevel); }
        return { out, max: s.stream.getVideoTracks()[0].getConstraints().frameRate.max, direct: s.direct.fps };
    });
    assert.deepEqual(up.out, [15, 15, 15, 15, 15, 15, 15, 15, 15, 20]);
    assert.equal(up.max, 20);
    assert.equal(up.direct, 20);
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('a still page is refined after a change, then the laptop goes quiet', { skip, timeout: 120000 }, async () => {
    const { sender, receiver } = await shareDirect();
    await sleep(3000); // past the start-up pages
    const count = () => sender.evaluate(() => window.__otvCastSender.direct.encoder && window.__otvCastSender.direct.frameId);
    const before = await count();
    const sharp = await pokeAndMeasure(sender, receiver, 2500);
    const after = await count();
    await sleep(3000);
    const later = await count();
    console.log('# refinement: ' + (after - before) + ' frames for one page change, then ' + (later - after) + ' in 3 s; '
        + sharp.psnr.toFixed(1) + ' dB, edges ' + sharp.edges.toFixed(3));
    assert.ok(after - before >= 1 && after - before <= 1 + PUSH_OUT + REFINE_MAX, 'frames for one change: ' + (after - before));
    assert.equal(later, after, 'nothing sent while the page stays still');
    assert.ok(sharp.psnr >= SHARP_DB && sharp.edges >= SHARP_EDGES, JSON.stringify(sharp));
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('after direct video stops, the WebRTC picture is full size again (the 720p limit of a weak encoder is undone)', { skip, timeout: 120000 }, async () => {
    // A laptop whose encoder cannot do more than 1280 x 720 (hardware or software): direct video limits the capture.
    const only720 = () => {
        if (typeof VideoEncoder !== 'function') return;
        const real = VideoEncoder.isConfigSupported.bind(VideoEncoder);
        VideoEncoder.isConfigSupported = c => (c && c.width > 1280 ? Promise.resolve({ supported: false, config: c }) : real(c));
    };
    // A TV whose Android screen is 1920 x 1080, so the WebRTC picture afterwards is not scaled to fit (fitScale).
    const { sender, receiver } = await shareDirect([only720], { width: 1920, height: 1080 });
    let cap = await captureInfo(sender);
    assert.equal(cap.small, true);
    assert.deepEqual([cap.config.width, cap.config.height, cap.config.bitrate], [1280, 720, 4000000]);
    assert.deepEqual(cap.constraints, { width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 30 } });
    await until(async () => (await captureInfo(sender)).settings.width === 1280, 5000, 'capture at 1280 x 720');
    const info = await sender.evaluate(async () => {
        await window.__otvCastSender.connectionInfo();
        const i = await window.__otvCastSender.connectionInfo();
        return { picture: i.rows.find(r => r.k === 'picture').value, hints: i.verdict.hints };
    });
    assert.equal(info.picture, '1280 x 720 at up to 30 fps (this laptop has no video encoder for the full size)');
    assert.ok(info.hints.some(h => /^Sending 1280 x 720: this laptop has no video encoder for the full 1920 x 1080/.test(h)), JSON.stringify(info.hints));
    // The TV's decoder gives up: back to the WebRTC picture, at the full size again.
    await receiver.evaluate(() => window.__otvVideoEvent('error'));
    await until(() => sender.evaluate(() => window.__otvCastSender.direct === null), 5000, 'direct video stopped');
    await until(async () => (await captureInfo(sender)).settings.width === 1920, 5000, 'capture at 1920 x 1080 again');
    cap = await captureInfo(sender);
    assert.deepEqual(cap.constraints, { width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 60 } });
    assert.equal(cap.settings.height, 1080);
    // The WebRTC picture: the full 1920 x 1080 again (Office TV 4.8 stayed at 1280 x 720 for the rest of the share).
    const sent = await until(async () => {
        await sender.evaluate(() => window.__gdmPoke());
        const v = await sender.evaluate(() => window.__otvCastSender.videoStats());
        return v && v.width === 1920 && v;
    }, 15000, 'the WebRTC picture at 1920 x 1080');
    console.log('# after direct video: WebRTC ' + JSON.stringify(sent));
    assert.equal(sent.height, 1080);
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('connection info: codec, resolution and ~30 fps from getStats; the TV\'s numbers arrive over the data channel', { skip, timeout: 90000 }, async () => {
    const sender = await open({ viewport: { width: 1366, height: 768 }, init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC);
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    const posts = sentTo(E.tvC);

    // One quiet line while sharing, details folded away.
    assert.ok(await sender.isVisible('#connInfo'));
    assert.equal(await text(sender, '#connToggle'), 'Connection info');
    assert.equal(await sender.getAttribute('#connToggle', 'aria-expanded'), 'false');
    assert.ok(await sender.isHidden('#connDetails'));

    await until(() => sender.evaluate(() => window.__otvCastSender.rxStatsCount >= 2), 15000, 'two stats messages from the TV');
    const verdict = await until(async () => { const t = await text(sender, '#connText'); return /delay$/.test(t) && t; }, 8000, 'verdict with the delay');
    assert.match(verdict, /^Direct connection · (VP8|H\.264)[\w .]* · ~\d+ ms delay$/);

    await sender.click('#connToggle');
    assert.equal(await sender.getAttribute('#connToggle', 'aria-expanded'), 'true');
    assert.ok(await sender.isVisible('#connDetails'));
    const row = k => text(sender, '#connRows [data-k="' + k + '"] dd');
    await until(async () => /bps/.test(await row('bitrate')) && /fps decoded/.test(await row('tvfps')), 8000, 'details filled in');
    assert.match(await row('codec'), /^(VP8 \(video\/VP8\)|H\.264 \(video\/H264\))$/);
    // The picker opens on the Chrome-tab pane (displaySurface 'browser'), so the test browser captures this
    // 1366 x 768 tab: scaled to fit the 1280 x 720 TV with its own shape kept (1277 x 718).
    await until(async () => {
        const m = /^(\d+) x (\d+) \(captured \d+ x \d+\)$/.exec(await row('res'));
        return !!m && +m[1] <= 1280 && +m[2] <= 720 && (+m[1] === 1280 || +m[2] === 720 || (+m[1] >= 1270 && +m[2] >= 714));
    }, 8000,
        'sent at the TV screen size (1280 x 720 window), captured at full size');
    // ~30 fps (the software encoder on a slow test machine may manage a little less at 2560 x 1440).
    const fps = await until(async () => { const m = /^(\d+) fps$/.exec(await row('fps')); return m && +m[1] >= 15 && +m[1]; }, 10000, 'frame rate sent ~30 fps');
    assert.ok(fps <= 61, 'frame rate sent ' + fps);
    assert.match(await row('bitrate'), /^[\d.]+ [Mk]bps/);
    assert.match(await row('encoder'), / · (hardware|software)$/, 'the capturing laptop names its encoder');
    assert.match(await row('limit'), /^(Nothing|The laptop's processor|Network bandwidth|Other)$/);
    assert.match(await row('rtt'), /^\d+ ms$/);
    assert.equal(await row('path'), 'Direct, same network (host / host, UDP)');
    assert.match(await row('tvfps'), /^\d+ fps decoded$/);
    assert.match(await row('tvdrop'), /^\d+ \([\d.]+%\)$/);
    assert.match(await row('tvdecoder'), /hardware|software/, 'from getStats or the web engine\'s media capabilities');
    assert.match(await row('tvjitter'), /^\d+ ms per frame$/);
    assert.match(await row('tvdecode'), /^\d+ ms per frame$/);
    assert.equal(await row('tvscreen'), '1280 x 720 pixels');
    assert.match(await row('delay'), /^~\d+ ms \(laptop \d+ \+ network \d+ \+ TV \d+ ms/);
    const hints = await sender.$$eval('#connHints li', l => l.map(x => x.textContent));
    assert.ok(!hints.some(h => /still screen at only/.test(h)), 'no low frame rate hint with the steady track');

    const tvSide = await receiver.evaluate(() => ({ sent: window.__otvCast.statsSent, last: window.__otvCast.lastStats }));
    assert.ok(tvSide.sent >= 2);
    const m = JSON.parse(tvSide.last);
    assert.equal(m.type, 'stats');
    for (const k of ['fps', 'framesDropped', 'jitterMs', 'decodeMs', 'tvMs', 'delayMs']) assert.equal(typeof m[k], 'number', k + ' in ' + tvSide.last);
    assert.ok(tvSide.last.length < 600, 'compact: ' + tvSide.last.length + ' bytes');
    assert.equal(sentTo(E.tvC), posts, 'stats never go over the relay');
    console.log('# connection info: ' + verdict + ' | fps sent ' + fps + ' | hints: ' + JSON.stringify(hints));
    console.log('# TV stats message: ' + tvSide.last);

    assert.equal(await sender.evaluate(() => localStorage.getItem('officetv.info')), '1', 'the open panel is remembered');
    await assertLayout(sender, '1366 sharing, connection info open');
    await sender.screenshot({ path: join(SHOTS, 'connection-info-1366.png'), fullPage: true });
    await sender.setViewportSize({ width: 390, height: 844 });
    await assertLayout(sender, '390 sharing, connection info open');
    await sender.screenshot({ path: join(SHOTS, 'connection-info-390.png'), fullPage: true });
    await sender.click('#connToggle');
    assert.ok(await sender.isHidden('#connDetails'));

    // The browser's own "Stop sharing" bar ends the capture track.
    await sender.evaluate(() => window.__otvCastSender.stream.getVideoTracks()[0].dispatchEvent(new Event('ended')));
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 5000 });
    assert.equal(await text(sender, '#noticeTitle'), 'Sharing stopped.');
    await receiverClosed(receiver);
    assert.ok(await sender.isHidden('#connInfo'), 'only while sharing');
    await receiver.done();
    await sender.done();
});

test('MQTT blocked on the network: a 4-digit code shares over ntfy alone, with few messages', { skip, timeout: 90000 }, async () => {
    const sender = await open({ init: [RECORD_DISPLAY], relay: NTFY_ONLY });
    const rx = receiverFor(E.tvC, { relay: NTFY_ONLY });
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    assert.match(await label(sender), /^Sharing to Board Room/);
    assert.equal(mqttTo(E.tvC).length, 0);
    assert.deepEqual(E.tvC.vias, ['ntfy', 'ntfy'], 'the line join, then the cast start');
    const kinds = (await postedTo(E.tvC)).map(m => m.dir + ':' + (m.cmd || m.cast));
    console.log('# relay messages (ntfy only): ' + kinds.join(' '));
    // Command, offer, the page's one ntfy 'ready' (and the offer once more for it), answer; offers may take 2 parts.
    assert.ok(kinds.length >= 3 && kinds.length <= 8, 'ntfy messages: ' + kinds.length);
    assert.equal(kinds.filter(k => k === 'r2c:answer').length, 1, 'one answer');
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('the offer goes out before the TV\'s ack: a TV page that opens without any ack still shows the screen', { skip, timeout: 90000 }, async () => {
    E.tvC.silent = true; // the TV app's ack never arrives (lost, or a slow relay)
    const sender = await open({ init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC, { delayMs: 1500 });
    await shareTo(sender, CODE_C);
    const cmd = await until(() => E.tvC.received('cast')[0], 10000, 'the cast command');
    // The offer is on the relay before the TV did anything.
    await until(async () => (await postedTo(E.tvC)).some(m => m.dir === 'c2r' && m.cast === 'offer' && m.session === cmd.args.session), 8000, 'the offer');
    assert.equal(E.tvC.acks.length, 0);
    rx.open(cmd.args.session);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    assert.match(await label(sender), /^Sharing to the TV/, 'no ack yet: no TV name');
    const msgs = await postedTo(E.tvC);
    const offers = msgs.filter(m => m.dir === 'c2r' && m.cast === 'offer');
    const answers = msgs.filter(m => m.dir === 'r2c' && m.cast === 'answer');
    assert.equal(answers.length, 1, 'the TV page answered one offer only, however many copies came');
    console.log('# offers posted: ' + offers.length + ', r2c ready: ' + msgs.filter(m => m.cast === 'ready').length);

    // A late ack still names the TV.
    const ack = { v: 1, dir: 't2c', id: otv.newId(), re: cmd.id, ts: Date.now(), ok: true, msg: 'The TV is ready to show your screen.',
        data: { name: 'Board Room', appVersion: '3.6' }, part: 0, parts: 1 };
    E.relay.publish(E.tvC.topic, await otv.seal(E.tvC.key, E.tvC.topic, ack), undefined, { cache: false });
    await until(async () => /^Sharing to Board Room/.test(await label(sender)), 5000, 'the TV name from the late ack');
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('mDNS: the TV\'s answer lists its real address next to every hidden .local host candidate', { skip, timeout: 90000 }, async () => {
    // Unit checks of the SDP rewrite and the same-network rule.
    const sdp = [
        'v=0', 'm=video 9 UDP/TLS/RTP/SAVPF 96',
        'a=candidate:1 1 udp 2122260223 0b4f6c1e-1111-2222-3333-444455556666.local 54321 typ host generation 0 network-cost 999',
        'a=candidate:2 1 udp 1686052607 203.0.113.9 54321 typ srflx raddr 0.0.0.0 rport 0 generation 0',
        'a=candidate:3 1 tcp 1518280447 0b4f6c1e-1111-2222-3333-444455556666.local 9 typ host tcptype active generation 0',
        'a=candidate:4 1 udp 41885439 x.local 3478 typ relay raddr 203.0.113.9 rport 54321',
        'a=end-of-candidates', '',
    ].join('\r\n');
    const out = withLanCandidates(sdp, '192.168.1.40').split('\r\n');
    assert.deepEqual(out.filter(l => /^a=candidate:/.test(l)), [
        'a=candidate:1 1 udp 2122260223 0b4f6c1e-1111-2222-3333-444455556666.local 54321 typ host generation 0 network-cost 999',
        'a=candidate:1 1 udp 2122260223 192.168.1.40 54321 typ host generation 0 network-cost 999',
        'a=candidate:2 1 udp 1686052607 203.0.113.9 54321 typ srflx raddr 0.0.0.0 rport 0 generation 0',
        'a=candidate:3 1 tcp 1518280447 0b4f6c1e-1111-2222-3333-444455556666.local 9 typ host tcptype active generation 0',
        'a=candidate:3 1 tcp 1518280447 192.168.1.40 9 typ host tcptype active generation 0',
        'a=candidate:4 1 udp 41885439 x.local 3478 typ relay raddr 203.0.113.9 rport 54321',
    ]);
    assert.equal(withLanCandidates(sdp, ''), sdp, 'no ip: unchanged');
    assert.equal(withLanCandidates(sdp, 'not-an-ip'), sdp);
    assert.equal(withLanCandidates(sdp.replace(/\r\n/g, '\n'), '10.0.0.5').split('\n').filter(l => /10\.0\.0\.5/.test(l)).length, 2, 'plain \\n SDP');
    for (const [a, ok] of [['10.1.2.3', true], ['172.16.0.9', true], ['172.31.255.1', true], ['172.32.0.1', false], ['192.168.7.7', true],
        ['100.64.0.1', true], ['100.128.0.1', false], ['169.254.3.3', true], ['127.0.0.1', true], ['fd12::1', true], ['fe80::1', true],
        ['2001:db8::1', false], ['203.0.113.5', false], ['198.51.100.7', true], ['', true], ['abc.local', true]]) {
        assert.equal(sameNetworkAddress(a, '198.51.100.20'), ok, a);
    }

    // End to end: the laptop gets both lines for each hidden candidate of the TV page.
    const ip = lanIp();
    const sender = await open({ init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC, { ip });
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    const lines = await sender.evaluate(() => window.__otvCastSender.pc.remoteDescription.sdp.split(/\r?\n/).filter(l => /^a=candidate:/.test(l)));
    const local = lines.filter(l => /\.local /.test(l) && / typ host/.test(l));
    console.log('# TV candidates seen by the laptop (ip=' + (ip || 'none') + '): ' + lines.length + ', hidden: ' + local.length);
    for (const l of local) {
        const f = l.split(' ');
        f[4] = ip;
        assert.ok(!ip || lines.includes(f.join(' ')), 'real address next to ' + l);
    }
    assert.equal(await receiver.evaluate(() => window.__otvCast.ip), ip);
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

// The TV page sees the laptop at a public address that is not on its network (a guest).
const elsewhere = () => {
    const get = RTCPeerConnection.prototype.getStats;
    RTCPeerConnection.prototype.getStats = async function (...a) {
        const r = await get.apply(this, a);
        const out = new Map();
        r.forEach((v, k) => {
            const c = Object.assign({}, v);
            if (c.type === 'remote-candidate') { c.address = '203.0.113.5'; c.ip = '203.0.113.5'; }
            out.set(k, c);
        });
        return out;
    };
};
const shownCount = () => {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'srcObject');
    Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, get() { return d.get.call(this); },
        set(v) { if (v) window.__shown = (window.__shown || 0) + 1; d.set.call(this, v); } });
};

/** Both screens while the TV asks: the same 3-digit number, nothing shown on the TV yet. */
async function guestAsked(sender, receiver) {
    await receiver.waitForSelector('#guest', { state: 'visible', timeout: 30000 });
    const pin = await text(receiver, '#guestPin');
    assert.match(pin, /^\d{3}$/);
    // Office TV 4.9: "Don't allow" has the focus first, so a stray OK on the remote never lets a laptop in.
    assert.equal(await receiver.evaluate(() => document.activeElement.id), 'guestDeny', 'OK on the remote refuses');
    assert.equal(await receiver.evaluate(() => window.__shown || 0), 0, 'nothing of the laptop is shown before the OK');
    await sender.waitForFunction(() => document.getElementById('liveChip').textContent === 'Waiting', null, { timeout: 10000 });
    assert.match(await text(sender, '#liveLabel'), /^Waiting for Board Room to allow this laptop/);
    assert.ok((await text(sender, '#liveText')).includes(pin), 'the laptop shows the same number');
    return pin;
}

test('guest (4-digit code, laptop on another network): the TV asks; "Don\'t allow" refuses with the reason on both screens', { skip, timeout: 90000 }, async () => {
    const sender = await open({ viewport: { width: 1366, height: 768 }, init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC, { init: [elsewhere, shownCount], ip: '192.168.50.20' });
    await shareTo(sender, CODE_C);
    const receiver = await rx.wait(1);
    await guestAsked(sender, receiver);
    await assertLayout(sender, '1366 guest waiting');
    await sender.screenshot({ path: join(SHOTS, 'guest-waiting-1366.png') });
    await receiver.screenshot({ path: join(SHOTS, 'receiver-guest-question.png') });
    await receiver.click('#guestDeny');
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 15000 });
    assert.equal(await text(sender, '#noticeTitle'), 'The TV did not allow this laptop.');
    assert.equal(await sender.getAttribute('#notice', 'class'), 'notice bad');
    await until(() => receiver.evaluate(() => window.__otvCast.state === 'ended'), 10000, 'receiver ended');
    assert.equal(await text(receiver, '#statusText'), 'The guest laptop was not allowed to share.');
    assert.ok(await receiver.isHidden('#guest'));
    assert.equal(await receiver.evaluate(() => window.__shown || 0), 0, 'the laptop\'s picture was never shown');
    assert.equal(await receiver.evaluate(() => window.__otvCast.remoteAddress), '203.0.113.5');
    await assertLayout(sender, '1366 guest refused');
    await until(() => receiver.evaluate(() => window.__closed >= 1), 10000, 'the TV closes the receiver');
    await receiver.done();
    await sender.done();
});

test('guest: OK on the TV allows it; the picture plays and the laptop goes live', { skip, timeout: 90000 }, async () => {
    const sender = await open({ viewport: { width: 1366, height: 768 }, init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC, { init: [elsewhere, shownCount], ip: '192.168.50.20' });
    await shareTo(sender, CODE_C);
    const receiver = await rx.wait(1);
    await guestAsked(sender, receiver);
    await receiver.keyboard.press('ArrowLeft'); // the remote's arrow moves to "Allow"
    assert.equal(await receiver.evaluate(() => document.activeElement.id), 'guestAllow');
    await receiver.keyboard.press('Enter'); // OK on the remote: the focused "Allow"
    await sharing(sender);
    assert.equal(await text(sender, '#liveChip'), 'Live');
    await receiverPlaying(receiver);
    assert.ok(await receiver.isHidden('#guest'));
    assert.equal(await receiver.evaluate(() => window.__otvCast.guest), true);
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('5.3 "Ask before showing a laptop": a laptop on the TV\'s network shows nothing until Allow; then it plays', { skip, timeout: 90000 }, async () => {
    const sender = await open({ viewport: { width: 1366, height: 768 }, init: [RECORD_DISPLAY] });
    // What CastActivity adds with the setting on: ask=1 and the presenter the website sent.
    const rx = receiverFor(E.tvC, { init: [shownCount], fragment: '&ask=1&pn=Nikhil%20Diwakar&pe=nikhil.diwakar%40fsksurat.in&ps=chrome' });
    await shareTo(sender, CODE_C);
    const receiver = await rx.wait(1);
    await receiver.waitForSelector('#guest', { state: 'visible', timeout: 30000 });
    assert.equal(await text(receiver, '#guestTitle'), 'Nikhil Diwakar wants to show their screen');
    assert.equal(await text(receiver, '#guestWho'), 'nikhil.diwakar@fsksurat.in');
    assert.match(await text(receiver, '#guestText'), /same network/);
    assert.equal(await receiver.evaluate(() => document.activeElement.id), 'guestDeny', '"Don\'t allow" has the focus');
    assert.equal(await receiver.evaluate(() => window.__otvCast.guest), false, 'not a guest: same network');
    // The laptop waits, with the 5.3 text; nothing of it is on the TV meanwhile (a few seconds of a live connection).
    await sender.waitForFunction(() => document.getElementById('liveChip').textContent === 'Waiting', null, { timeout: 10000 });
    assert.equal(await text(sender, '#liveLabel'), 'Waiting for someone at the TV to allow it…');
    const pin = await text(receiver, '#guestPin');
    assert.ok((await text(sender, '#liveText')).includes(pin), 'the laptop shows the same number');
    await sleep(2500);
    assert.equal(await receiver.evaluate(() => window.__shown || 0), 0, 'nothing of the laptop is shown before Allow');
    assert.equal(await receiver.evaluate(() => window.__otvCast.shown), false);
    assert.equal(await receiver.evaluate(() => { const v = document.getElementById('video'); return !!v.srcObject; }), false, 'no media attached');
    await receiver.keyboard.press('ArrowLeft');
    await receiver.keyboard.press('Enter'); // the focused "Allow"
    await sharing(sender);
    await receiverPlaying(receiver);
    assert.deepEqual(await receiver.evaluate(() => window.__approvals), ['allowed'], 'the TV app is told (log, Problem report)');
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('no direct connection: "Could not reach the TV. Connect the laptop to the same Wi-Fi as the TV."', { skip, timeout: 90000 }, async () => {
    // Neither side learns an address of the other one.
    const noCandidates = () => {
        const strip = sdp => sdp.split('\r\n').filter(l => !/^a=(candidate|end-of-candidates)/.test(l)).join('\r\n');
        const P = RTCPeerConnection.prototype;
        const srd = P.setRemoteDescription;
        P.setRemoteDescription = function (d) { return srd.call(this, d && d.sdp ? { type: d.type, sdp: strip(d.sdp) } : d); };
        const ld = Object.getOwnPropertyDescriptor(P, 'localDescription');
        Object.defineProperty(P, 'localDescription', { configurable: true, get() { const d = ld.get.call(this); return d && { type: d.type, sdp: strip(d.sdp) }; } });
    };
    const sender = await open({ init: [RECORD_DISPLAY, timeouts({ connectTimeoutMs: 3000 })] });
    const rx = receiverFor(E.tvC, { init: [noCandidates], ip: '' });
    await shareTo(sender, CODE_C);
    const receiver = await rx.wait(1);
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 30000 });
    assert.equal(await text(sender, '#noticeTitle'), 'Could not reach the TV.');
    assert.equal(await text(sender, '#noticeText'), 'Connect the laptop to the same Wi-Fi as the TV.');
    await receiverClosed(receiver).catch(() => {}); // the TV app closes it after the stop command
    await receiver.done();
    await sender.done();
});

test('alerts (4.8): the TV screen going off, then the TV stopping, reach the laptop with the reason, as notifications too', { skip, timeout: 90000 }, async () => {
    const notes = () => {
        window.__notes = [];
        window.Notification = class {
            constructor(title, o) { window.__notes.push([title, (o && o.body) || '']); }
            close() {}
        };
        window.Notification.permission = 'granted';
        window.Notification.requestPermission = () => Promise.resolve('granted');
    };
    const sender = await open({ init: [RECORD_DISPLAY, notes] });
    const rx = receiverFor(E.tvC);
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    // The TV went to standby: the share goes on, the laptop is told at once.
    await receiver.evaluate(() => window.__otvTvState('screen-off'));
    await until(async () => /The TV screen turned off/.test(await text(sender, '#liveText')), 8000, 'the live panel says the TV screen is off');
    assert.match(await text(sender, '#liveLabel'), /^Sharing to /, 'still sharing');
    await receiver.evaluate(() => window.__otvTvState('screen-on'));
    await until(async () => !/turned off/.test(await text(sender, '#liveText')), 8000, 'back to normal');
    // The TV ends it because its screen went off: the reason on the page and in a notification.
    await receiver.evaluate(() => window.__otvClosing('screen-off'));
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 15000 });
    assert.equal(await text(sender, '#noticeTitle'), 'The TV was switched off.');
    assert.match(await text(sender, '#noticeText'), /turned off or went to standby/);
    const n = await sender.evaluate(() => window.__notes.map(x => x[0]));
    assert.deepEqual(n, ['The TV screen turned off.', 'The TV is showing your screen again.', 'The TV was switched off.']);
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('the TV closes the receiver: "The TV stopped showing your screen." and Share again works', { skip, timeout: 90000 }, async () => {
    const sender = await open({ viewport: { width: 1366, height: 768 }, colorScheme: 'dark', init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC);
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const first = await rx.wait(1);
    await receiverPlaying(first);
    await assertLayout(sender, '1366 dark sharing');
    await sender.screenshot({ path: join(SHOTS, 'sharing-1366-dark.png') });

    // Back on the TV remote: CastActivity tears the page down, which closes the peer connection.
    await first.goto('about:blank');
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 10000 });
    assert.equal(await text(sender, '#noticeTitle'), 'The TV stopped showing your screen.');
    assert.equal(await sender.getAttribute('#notice', 'class'), 'notice bad');
    assert.equal(await text(sender, '#shareLabel'), 'Share again');
    assert.equal(await sender.evaluate(() => document.activeElement.id), 'shareBtn');
    await assertLayout(sender, '1366 dark ended');
    await sender.screenshot({ path: join(SHOTS, 'tv-stopped-1366-dark.png') });

    await sender.click('#shareBtn');
    await sharing(sender);
    const second = await rx.wait(2);
    await receiverPlaying(second);
    assert.equal(E.tvC.received('cast').length, 2);
    await sender.click('#stopBtn');
    await receiverClosed(second);
    await first.done();
    await second.done();
    await sender.done();
});

test('the TV vanishes without a goodbye (power cut): reconnect attempts (the offer repeated) until lostMs, then a clear message', { skip, timeout: 90000 }, async () => {
    const sender = await open({ init: [RECORD_DISPLAY, timeouts({ dropMs: 500, reconnectTimeoutMs: 2500, lostMs: 7000 })] });
    const rx = receiverFor(E.tvC);
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    const before = sentTo(E.tvC);
    await receiver.ctx.close(); // the renderer is gone: no data channel close, only silence
    await sender.waitForFunction(() => document.getElementById('liveChip').textContent === 'Reconnecting', null, { timeout: 20000 });
    assert.match(await text(sender, '#liveLabel'), /^Reconnecting to Board Room/);
    await sender.waitForSelector('#homeCard', { state: 'visible', timeout: 20000 });
    assert.equal(await text(sender, '#noticeTitle'), 'The TV stopped responding.');
    assert.equal(await text(sender, '#noticeText'), 'It may have been switched off, or its Wi-Fi dropped. Check the TV, then share again.');
    assert.equal(await text(sender, '#shareLabel'), 'Share again');
    { const n = sentTo(E.tvC) - before; assert.ok(n >= 3, 'the restart offer is sent again and again, never answered: ' + n); }
    await sender.done();
});

test('reconnects after a drop, again and again: ICE restart on the same session, the TV keeps playing', { skip, timeout: 90000 }, async () => {
    const sender = await open({ init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC);
    await shareTo(sender, CODE_C);
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    await sleep(1000);
    const before = sentTo(E.tvC);
    const firstOffer = await receiver.evaluate(() => window.__otvCast._lastOffer);
    const states = sender.evaluate(() => new Promise(resolve => {
        const s = window.__otvCastSender;
        const seen = [];
        const prev = s.onstate;
        s.onstate = (st, d) => { seen.push(st); prev(st, d); if (st === 'sharing') resolve(seen); };
        s.reconnect();
    }));
    assert.deepEqual(await states, ['reconnecting', 'sharing']);
    assert.equal(await sender.evaluate(() => window.__otvCastSender.reconnects), 1);
    assert.notEqual(await receiver.evaluate(() => window.__otvCast._lastOffer), firstOffer, 'the TV got the restart offer');
    { const n = sentTo(E.tvC) - before; assert.ok(n >= 2 && n <= 6, 'offer (repeated every 2 s until answered) + answer, a few messages only: ' + n); }
    const t = await receiver.evaluate(() => document.getElementById('video').currentTime);
    await sleep(600);
    assert.ok(await receiver.evaluate(() => document.getElementById('video').currentTime) > t, 'still playing');
    // A second drop later in the meeting heals the same way (no lifetime limit).
    assert.equal(await sender.evaluate(() => window.__otvCastSender.reconnect()), true, 'again');
    assert.equal(await sender.evaluate(() => window.__otvCastSender.reconnects), 2);
    { const t2 = await receiver.evaluate(() => document.getElementById('video').currentTime);
      await sleep(600);
      assert.ok(await receiver.evaluate(() => document.getElementById('video').currentTime) > t2, 'still playing after the second'); }
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('an older TV (10-symbol code, Office TV 3.5): ntfy only, the offer after the TV\'s ack, as before', { skip, timeout: 90000 }, async () => {
    // A (closed) broker is configured: an old code must not even try it.
    const countWs = () => {
        const WS = window.WebSocket;
        window.__ws = [];
        window.WebSocket = function (url, p) { window.__ws.push(String(url)); return new WS(url, p); };
        window.WebSocket.prototype = WS.prototype;
        for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) window.WebSocket[k] = WS[k];
    };
    const relay = { brokers: ['wss://127.0.0.1:9/mqtt'] };
    const sender = await open({ init: [RECORD_DISPLAY, countWs], relay });
    const rx = receiverFor(E.tvOld, { relay });
    const posts0 = postsTo(E.tvOld);
    await shareTo(sender, 'h7p2k-9r4t1');
    await sharing(sender);
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    assert.match(await label(sender), /^Sharing to Lobby/);
    assert.deepEqual(await sender.evaluate(() => window.__ws), [], 'no MQTT for an old TV');
    assert.equal(mqttTo(E.tvOld).length, 0);
    const msgs = await postedTo(E.tvOld);
    const offer = msgs.find(m => m.dir === 'c2r' && m.cast === 'offer');
    assert.ok(offer && E.tvOld.acks.length === 1 && offer.ts >= E.tvOld.acks[0].ts, 'the offer went out after the ack');
    assert.equal(msgs.filter(m => m.cast === 'ready').length, 0, 'no ready signal');
    const n = postsTo(E.tvOld) - posts0;
    assert.ok(n >= 3 && n <= 5, 'command, offer (1-2 parts), answer: ' + n);
    await sender.click('#stopBtn');
    await receiverClosed(receiver);
    await receiver.done();
    await sender.done();
});

test('receiver page without parameters explains itself', async () => {
    const page = await open();
    await page.goto(E.web.url + '/tv/receive.html');
    assert.equal(await text(page, '#statusText'), 'This page shows a laptop screen on an office TV.');
    assert.match(await text(page, '#statusSub'), /open fs-office-tv\.up\.railway\.app on a laptop/);
    await page.done();
});

test('phone: the TV\'s QR (4-digit code) opens the phone page; one tap shares with the steady track and TV-only sound', { skip, timeout: 90000 }, async () => {
    const phone = await open({ viewport: { width: 390, height: 800 }, mobile: true, init: [RECORD_DISPLAY] });
    const rx = receiverFor(E.tvC);
    const key = 'A'.repeat(43);
    await phone.goto(E.web.url + '/tv/phone.html#h=192.168.1.20&p=47300&k=' + key + '&n=Board%20Room&c=' + CODE_C);
    assert.ok(await phone.isVisible('#web'), 'browser sharing offered');
    assert.ok(await phone.isHidden('#open'), 'the app is not opened by itself');
    assert.equal(await phone.evaluate(() => location.hash), '', 'TV details removed from the address bar');
    assert.match(await text(phone, '#web h1'), /Board Room/);
    await phone.click('#webBtn');
    const gdm = await phone.evaluate(() => window.__gdm.calls);
    assert.ok(gdm.length >= 1);
    assert.deepEqual(gdm[0].options.audio, { suppressLocalAudioPlayback: true });
    await until(async () => /showing on Board Room/.test(await text(phone, '#webStatus')), 30000, 'phone says it is sharing');
    const receiver = await rx.wait(1);
    await receiverPlaying(receiver);
    assert.equal(await phone.evaluate(() => !!window.__otvCastSender.steady), true, 'steady frame rate on the phone too');
    assert.equal(await text(phone, '#webBtn'), 'Stop sharing');
    await assertLayout(phone, 'phone page 390');
    await phone.screenshot({ path: join(SHOTS, 'phone-web-sharing.png'), fullPage: true });
    await phone.click('#webBtn');
    await until(async () => /^Sharing stopped/.test(await text(phone, '#webStatus')), 10000, 'stopped');
    await receiverClosed(receiver);
    await receiver.done();
    await phone.done();
});
