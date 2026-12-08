// The TV camera (Office TV 4.4), end to end: the receiver page (the TV, with Chromium's fake camera) sends its
// camera to the website over the sharing connection; the website shows it and passes it to a "meeting" over the
// extension's message protocol (tvcam.js), here played by the same page. Run: node --test tv-app/tests/web/
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CODE_C, HAS_TLS, RECORD_DISPLAY, SHOTS, acquire, assertLayout, open, receiverFor, receiverPlaying, release, reset, until } from './harness.mjs';

let E;
before(async () => { E = await acquire(); });
after(release);
beforeEach(reset);

const skip = !HAS_TLS && 'openssl missing';
const sharing = (page, ms = 30000) => page.waitForFunction(() => /^Sharing to /.test(document.getElementById('liveLabel').textContent)
    && document.getElementById('liveChip').textContent === 'Live', null, { timeout: ms });
const camOn = p => p.evaluate(() => window.__otvCamera.cam.on);
const tvCamTrack = p => p.evaluate(() => !!(window.__otvCast && window.__otvCast.camTrack && window.__otvCast.camTrack.readyState === 'live'));
const visible = (p, sel) => p.$eval(sel, el => !el.hidden && getComputedStyle(el).display !== 'none'); // #cam is position: fixed (no offsetParent)
/** Frames of a <video> are really arriving (the fake camera draws a moving picture). */
const framesIn = (p, sel) => p.evaluate(async sel => {
    const v = document.querySelector(sel);
    const a = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : 0;
    await new Promise(r => setTimeout(r, 1200));
    return { w: v.videoWidth, h: v.videoHeight, frames: (v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : 0) - a };
}, sel);

/** The meeting side of the extension protocol, inside the website page: open -> offer -> answer -> track. */
const MEETING = () => {
    window.__meet = { offers: 0, ended: [], stream: null };
    window.__meetOpen = id => new Promise((resolve, reject) => {
        const pc = new RTCPeerConnection({ iceServers: [] });
        pc.ontrack = e => { window.__meet.stream = new MediaStream([e.track]); resolve(true); };
        window.addEventListener('message', async e => {
            const m = e.data;
            if (!m || m.otvcam !== 'site' || m.id !== id) return;
            if (m.type === 'ended') { window.__meet.ended.push(m.msg); reject(new Error(m.msg)); return; }
            if (m.type !== 'offer') return;
            window.__meet.offers++;
            await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
            await pc.setLocalDescription(await pc.createAnswer());
            await new Promise(r => setTimeout(r, 300));
            window.postMessage({ otvcam: 'ext', type: 'answer', id, sdp: pc.localDescription.sdp }, location.origin);
        });
        window.__meetPc = pc;
        window.postMessage({ otvcam: 'ext', type: 'open', id }, location.origin);
    });
};

test('TV camera: the button turns it on (the TV says so), the laptop shows it, off again; a meeting turns it on and off by itself', { skip, timeout: 120000 }, async () => {
    const sender = await open({ viewport: { width: 1440, height: 900 }, init: [RECORD_DISPLAY, MEETING] });
    const rx = receiverFor(E.tvC);
    await sender.goto(E.web.url + '/tv/');
    await sender.fill('#code', CODE_C);
    await sender.click('#shareBtn');
    await sharing(sender);
    const tv = await rx.wait(1);
    await receiverPlaying(tv);

    // The TV has a camera: the panel offers it, nothing is captured yet.
    await sender.waitForSelector('#camPanel', { state: 'visible', timeout: 10000 });
    assert.equal(await sender.textContent('#camBtnLabel'), 'Turn on TV camera');
    assert.equal(await tvCamTrack(tv), false, 'the camera stays off until asked');
    assert.equal(await visible(tv, '#cam'), false);
    await assertLayout(sender, '1440 sharing, TV camera offered');

    // The button: on.
    await sender.click('#camBtn');
    await until(() => camOn(sender), 10000, 'camera on');
    assert.equal(await tvCamTrack(tv), true);
    assert.equal(await visible(tv, '#cam'), true, 'the TV shows "TV camera on"');
    assert.equal(await sender.textContent('#camBtnLabel'), 'Turn off TV camera');
    const preview = await framesIn(sender, '#camPreview');
    assert.ok(preview.w > 0 && preview.frames > 3, 'the laptop shows the TV camera: ' + JSON.stringify(preview));
    await assertLayout(sender, '1440 sharing, TV camera on');
    await sender.screenshot({ path: join(SHOTS, 'tv-camera-on-1440.png') });

    // A network blip (ICE restart over the relay) keeps the camera coming.
    assert.equal(await sender.evaluate(() => window.__otvCastSender.reconnect()), true);
    const again = await framesIn(sender, '#camPreview');
    assert.ok(again.frames > 3, 'the TV camera after a reconnect: ' + JSON.stringify(again));
    assert.equal(await camOn(sender), true);

    // ...and off: the TV releases the camera.
    await sender.click('#camBtn');
    await until(async () => !(await camOn(sender)) && !(await tvCamTrack(tv)), 10000, 'camera off');
    assert.equal(await visible(tv, '#cam'), false);

    // A meeting asks for "Office TV camera": the camera turns on by itself and the meeting gets its picture.
    await sender.evaluate(() => window.__meetOpen('meetingone1'));
    await until(() => camOn(sender), 10000, 'camera on for the meeting');
    assert.equal(await sender.evaluate(() => window.__otvCamera.users.size), 1);
    assert.equal(await sender.textContent('#camText'), 'Your meeting is using the TV camera.');
    const meet = await sender.evaluate(async () => {
        const v = document.createElement('video');
        v.muted = true;
        v.srcObject = window.__meet.stream;
        document.body.appendChild(v);
        await v.play();
        await new Promise(r => setTimeout(r, 1500));
        return { w: v.videoWidth, h: v.videoHeight, frames: v.getVideoPlaybackQuality().totalVideoFrames };
    });
    assert.ok(meet.w > 0 && meet.frames > 3, 'the meeting gets the TV camera: ' + JSON.stringify(meet));

    // The meeting lets it go: the camera it turned on goes off again.
    await sender.evaluate(() => window.postMessage({ otvcam: 'ext', type: 'close', id: 'meetingone1' }, location.origin));
    await until(async () => !(await camOn(sender)) && !(await tvCamTrack(tv)), 10000, 'camera off after the meeting');

    // A meeting holding the camera when sharing stops is told why.
    await sender.evaluate(() => window.__meetOpen('meetingtwo2'));
    await until(() => camOn(sender), 10000, 'camera on again');
    await sender.click('#stopBtn');
    await until(() => sender.evaluate(() => window.__meet.ended.length === 1), 10000, 'meeting told');
    assert.match(await sender.evaluate(() => window.__meet.ended[0]), /Sharing to the TV stopped/);
    assert.equal(await sender.evaluate(() => window.__otvCamera.users.size), 0);
    await tv.done();
    await sender.done();
});

test('TV camera: a meeting asking while nothing is shared gets a clear answer', { skip, timeout: 60000 }, async () => {
    const page = await open({ init: [MEETING] });
    await page.goto(E.web.url + '/tv/');
    const err = await page.evaluate(() => window.__meetOpen('lonelymeet1').then(() => '', e => e.message));
    assert.equal(err, 'Share your screen to the TV with Office TV first. The TV camera works while you share.');
    assert.equal(await page.$eval('#camPanel', el => el.hidden), true);
    await page.done();
});
