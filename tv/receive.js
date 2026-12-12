// Screen sharing receiver. The Office TV app opens this page full screen in its own WebView with
// #s=<session>&code=<pairing code>[&ip=<TV LAN IPv4>][&relay=<url>] (Office TV 3.6+ serves it from the app
// itself, so it opens without the internet). The fragment never leaves the device; it is removed from the
// address bar right away. `ip` lets the laptop reach the TV's real address at once and, for 4-digit codes,
// limits sharing to laptops on the same network. See PROTOCOL.md section 8.
import { CastReceiver, approvalText, parseReceiverFragment } from './cast.js?v=20';

const $ = id => document.getElementById(id);
const video = $('video');
// Provided by the TV app: close(), closeWith(reason) (4.2+), state(state) and conflict() (4.9+).
const bridge = window.OfficeTvCast || null;

/** Office TV 4.9+: the receiver's state, so the TV app never lets another laptop replace a live meeting. */
function tellApp(state) {
    try { if (bridge && typeof bridge.state === 'function') bridge.state(String(state)); } catch (e) { /* older app */ }
}

function show(text, sub) {
    $('status').hidden = !text;
    $('statusText').textContent = text || '';
    $('statusSub').textContent = sub || '';
}

function note(text) {
    $('note').hidden = !text;
    $('note').textContent = text || '';
}

const END_TEXT = {
    stopped: 'Screen sharing ended.',
    disconnected: 'The connection to the laptop was lost.',
    timeout: 'The laptop did not connect in time.',
    error: 'Screen sharing could not start.',
    'tv-error': 'Screen sharing stopped because of a problem on this TV.',
    network: 'Screen sharing works only from a laptop on the same network as this TV.',
    denied: 'The guest laptop was not allowed to share.',
    conflict: 'Another TV has the same code, so nothing was shown here.',
    'turn-ended': 'This turn ended. The next laptop in the line is called.',
};
const END_SUB = {
    network: 'Connect the laptop to the same Wi-Fi as this TV, then share again.',
    conflict: 'This TV gets a new code now. Share again with the code shown on the TV.',
};

function finish(reason) {
    closeGuest(false);
    $('cam').hidden = true;
    video.srcObject = null;
    video.style.visibility = '';
    note('');
    $('sound').hidden = true;
    // 5.3: a laptop on this network that was not allowed ("Ask before showing a laptop") is not a guest.
    const rx = window.__otvCast;
    const text = reason === 'denied' && rx && rx.asked && !rx.guest ? 'The laptop was not allowed to show its screen.'
        : END_TEXT[reason] || END_TEXT.stopped;
    show(text, END_SUB[reason] || 'Returning to the previous screen…');
    setTimeout(() => {
        if (bridge && typeof bridge.closeWith === 'function') bridge.closeWith(String(reason || ''));
        else if (bridge && typeof bridge.close === 'function') bridge.close();
    }, reason === 'stopped' ? 800 : reason === 'network' ? 6000 : 3000);
}

// ---------- guest sharing: a laptop on another network asks first ----------

let guestDone = null;

/**
 * Shows the question with the check number; resolves true (Allow) or false (Don't allow). "Don't allow" has the focus
 * first, so a stray OK on the remote never lets a laptop in; the arrows move to "Allow".
 */
function askGuest(pin, info) {
    closeGuest(false);
    const t = approvalText(info);
    $('guestTitle').textContent = t.title;
    $('guestWho').textContent = t.who;
    $('guestWho').hidden = !t.who;
    $('guestText').textContent = t.text;
    $('guestPin').textContent = String(pin || '');
    $('guest').hidden = false;
    $('guestDeny').focus();
    tellApp('approval');
    return new Promise(resolve => { guestDone = resolve; });
}

function closeGuest(answer) {
    const done = guestDone;
    guestDone = null;
    $('guest').hidden = true;
    if (done) {
        const rx = window.__otvCast;
        if (rx && rx.state !== 'ended') tellApp(rx.state);
        done(answer);
    }
}

$('guestAllow').addEventListener('click', () => closeGuest(true));
$('guestDeny').addEventListener('click', () => closeGuest(false));
// The remote's arrows move between the two buttons (no spatial navigation in the TV's WebView).
document.addEventListener('keydown', e => {
    if ($('guest').hidden) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        (document.activeElement === $('guestAllow') ? $('guestDeny') : $('guestAllow')).focus();
    }
});

const T0 = (performance && performance.now) ? performance.now() : 0;
const since = () => Math.round(performance.now() - T0) + 'ms';

// No picture-in-picture, no controls, no remote-playback UI: the video is only ever painted full screen.
try { video.disablePictureInPicture = true; } catch (e) { /* optional */ }
try { video.disableRemotePlayback = true; } catch (e) { /* optional */ }
video.controls = false;

// Per-frame timing for the laptop's "Connection info" (no buffering, nothing is held back): the time from
// a frame's last packet arriving to it being on screen (receiveTime -> expectedDisplayTime), averaged over
// each 2 s stats interval.
const timing = { sum: 0, n: 0, first: true };

function watchFrames(stream) {
    if (typeof video.requestVideoFrameCallback !== 'function') {
        video.addEventListener('playing', () => console.info('[otv] rx page +' + since() + ' playing'), { once: true });
        return;
    }
    const onFrame = (now, meta) => {
        if (video.srcObject !== stream) return; // a new stream has its own loop
        if (timing.first) {
            timing.first = false;
            console.info('[otv] rx page +' + since() + ' first-frame ' + (meta && meta.width) + 'x' + (meta && meta.height));
        }
        const d = meta && typeof meta.receiveTime === 'number' && typeof meta.expectedDisplayTime === 'number'
            ? meta.expectedDisplayTime - meta.receiveTime : -1;
        if (d >= 0 && d < 10000) { timing.sum += d; timing.n++; }
        video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
}

/** Extra numbers for the stats message: measured TV-side delay (ms, null if unknown) and the page size in device pixels. */
function frameStats() {
    const tvMs = timing.n ? timing.sum / timing.n : null;
    timing.sum = 0;
    timing.n = 0;
    const dpr = window.devicePixelRatio || 1;
    return { tvMs, screen: Math.round(window.innerWidth * dpr) + 'x' + Math.round(window.innerHeight * dpr) };
}

/**
 * Office TV 4.9: the laptop is on this network, but the TV waits a moment in case another TV answered too. The stream
 * goes to the video now, hidden and muted under the black status screen, so the first frames of a still screen are
 * not lost; play() shows it.
 */
function prepare(stream) {
    video.style.visibility = 'hidden';
    video.muted = true;
    if (video.srcObject !== stream) { video.srcObject = stream; watchFrames(stream); }
    try { const p = video.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* shown by play() later */ }
}

async function play(stream) {
    video.style.visibility = '';
    if (video.srcObject !== stream) { video.srcObject = stream; watchFrames(stream); }
    video.muted = false;
    try {
        await video.play();
        $('sound').hidden = true;
    } catch (e) {
        // Autoplay with sound was blocked: play muted, unmute on the first key press.
        video.muted = true;
        try { await video.play(); } catch (e2) { /* stays paused until a key press */ }
        $('sound').hidden = !stream.getAudioTracks().length;
    }
}

function unmute() {
    if (!video.srcObject || !$('guest').hidden || video.style.visibility === 'hidden') return;
    video.muted = false;
    video.play().then(() => { $('sound').hidden = true; }).catch(() => { video.muted = true; });
}

function main() {
    const params = parseReceiverFragment(location.hash);
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
    if (!params) {
        show('This page shows a laptop screen on an office TV.',
            'To share a screen, open fs-office-tv.up.railway.app on a laptop.');
        return;
    }
    if (typeof RTCPeerConnection !== 'function') {
        show('This TV cannot receive screen sharing.', 'Please update Android System WebView or Google Chrome on the TV.');
        return;
    }
    show('Waiting for the laptop…', 'Screen sharing is starting.');
    const rx = new CastReceiver(Object.assign({}, params, {
        onstate: s => {
            tellApp(s); // 'ended' too, before the closing text: the TV is free for "Share again" at once
            if (s === 'connecting') show('Connecting to the laptop…');
            else if (s === 'playing') { if (rx.shown) show(''); note(''); }
            else if (s === 'reconnecting') note('Reconnecting to the laptop…');
        },
        onprepare: stream => { prepare(stream); },
        ontrack: stream => { show(''); play(stream); },
        onend: reason => finish(reason),
        // Office TV 4.9+: another TV answered this session (two TVs with one code): this TV gets a new code.
        onconflict: () => { try { if (bridge && typeof bridge.conflict === 'function') bridge.conflict(); } catch (e) { /* older app */ } },
        extraStats: frameStats,
        video: window.OfficeTvVideo || null, // Office TV 3.7+: the laptop's stream decoded by the TV's hardware
        approve: askGuest,                    // Office TV 4.3+: a laptop on another network may share once allowed
        // Office TV 5.3+: the answer for the TV app's log and Problem report ('allowed' | 'denied' | 'timeout').
        onapproval: answer => {
            try { if (bridge && typeof bridge.approval === 'function') bridge.approval(String(answer)); } catch (e) { /* older app */ }
        },
        oncamera: s => { $('cam').hidden = s !== 'on'; }, // Office TV 4.4+: the TV camera goes to the laptop's meeting
    }));
    window.__otvCast = rx; // for tests
    // Office TV 5.3: the debug build's test API answers the question on screen (OTV smoke test), like the buttons.
    window.__otvAnswer = yes => { if (!$('guest').hidden) closeGuest(yes === true); };
    document.addEventListener('keydown', unmute);
    document.addEventListener('click', unmute);
    // The TV app closing this screen: close the connection so the laptop knows at once. Office TV 4.8+ says
    // why first (screen-off, other-app, back, tv-error, replaced), so the laptop can tell the person.
    window.__otvClosing = why => rx.end(String(why || 'stopped'));
    // The TV's screen went off (standby) or another app came on top, or it is back: the laptop is told at once.
    window.__otvTvState = st => rx.tvState(String(st || ''));
    window.addEventListener('pagehide', () => rx.end('stopped'));
    rx.start().catch(() => rx.end('error'));
}

main();
