// Office TV: show a laptop screen on an office TV (PROTOCOL.md section 8). The relay protocol lives in
// otv.js, screen sharing in cast.js. The ?v= queries keep app.js, cast.js and otv.js from mixing versions
// in a browser cache; bump them together (and the one in index.html) whenever a file changes.
//
// One screen: type the code the TV shows (4 digits on Office TV 3.6+; 4.9+ shows a new one after each meeting;
// 10 letters and numbers on older TVs; 4.9+ in "Many laptops" mode also 6-digit personal codes like 4821-37) and press
// Share screen. 4- and 6-digit codes join the TV's line first (line.js): a TV in line mode lets this laptop wait for its
// turn (the screen picked with the click is kept and shared at once when the turn comes); older TVs answer "not
// available" and the share starts as before. Nothing is saved: the code is typed
// each time. Nothing talks to the relay until Share screen is pressed, and the relay connection is closed
// again when sharing ends.
import { ALPHABET, CONTROLLER_URL, DEFAULT_RELAY, TvLink, cleanName, displayCode, isDigitCode, isSlotCode, normalizeCode, normalizeRelay, parsePairFragment, tvCodeOf } from './otv.js?v=5';
import { LineClient, cleanPersonName, newTicket } from './line.js?v=2';
import { CastSender, captureScreen, senderSupport } from './cast.js?v=20';
import { CameraBridge } from './tvcam.js?v=4';
import { askWho, chromePresenter, cleanPresenter, helperInstalled } from './presenter.js?v=1';

const $ = id => document.getElementById(id);
const INFO_KEY = 'officetv.info';
/**
 * The name this laptop gives itself on the TV (only saved once someone types one): the "Your name on the TV" field
 * (5.1) and the line's name field. Not used when Chrome's account e-mail is known (presenter.js).
 */
const NAME_KEY = 'officetv.name';
/** This tab's line ticket (sessionStorage: a reload keeps its place in the line). */
const TICKET_KEY = 'officetv.ticket';
/** Keys of the saved-TV list older versions kept; removed on load. */
const OLD_KEYS = ['officetv.tvs', 'officetv.selected'];
const INFO_MS = 2000;
/** While connecting: after this long without an answer from the TV, the panel asks to check the code. */
const SLOW_MS = 8000;
const UNSUPPORTED_TEXT = 'Screen sharing needs Chrome, Edge or Safari on a laptop, Chromebook or Mac.';
const TEST = window.__otvTest || {}; // test-only overrides (shorter timeouts)

// ---------- storage (only the "Connection info" toggle; falls back to memory) ----------

const storage = (() => {
    const mem = new Map();
    const ls = () => { try { return window.localStorage; } catch (e) { return null; } };
    return {
        get(k) {
            try { const v = ls() && ls().getItem(k); if (v !== null && v !== undefined) return v; } catch (e) { /* blocked */ }
            return mem.has(k) ? mem.get(k) : null;
        },
        set(k, v) {
            mem.set(k, v);
            try { if (ls()) ls().setItem(k, v); } catch (e) { /* memory only */ }
        },
        remove(k) {
            mem.delete(k);
            try { if (ls()) ls().removeItem(k); } catch (e) { /* ignore */ }
        },
    };
})();

const state = {
    session: null,          // {code, relay, link, phase, sender, stream, clickedAt, startedAt, info}
    notice: null,           // {kind: 'info' | 'bad', title, text} on the home card
    lastCode: '',           // the code of the last session: the button says "Share again" while it is typed
    relay: DEFAULT_RELAY,   // from a '#pair=...&relay=...' link (tests, other relays)
    unsupported: '',        // why this browser cannot share its screen
    view: '',
    infoOpen: false,        // "Connection info" details expanded (remembered)
    // Office TV 5.1: who is signed in to Chrome (the Office TV Helper extension): '' if not known (yet).
    whoEmail: '',
    whoAsk: null,           // the pending askWho() promise, null once answered
    whoAsked: false,        // the extension answered (or did not, in time) at least once
};

// ---------- who is sharing (Office TV 5.1): the TV shows "<Name> is sharing" ----------

/** Asks the extension once who is signed in to Chrome (at most WHO_WAIT_MS; no extension: no wait at all). */
function askChrome() {
    if (state.whoEmail || state.whoAsk || !helperInstalled(window)) return state.whoAsk;
    const p = askWho(window).then(r => {
        if (state.whoAsk === p) state.whoAsk = null;
        state.whoAsked = true;
        if (r && r.email) state.whoEmail = r.email;
        renderWho();
        return r;
    });
    state.whoAsk = p;
    return p;
}

/** What the TV shows: {name, email, source: 'chrome'} from Chrome's account, else the typed name, else null. */
function presenter() {
    if (state.whoEmail) return chromePresenter(state.whoEmail);
    return cleanPresenter({ name: storage.get(NAME_KEY) || '', source: 'typed' });
}

/** The typed name (the "Your name on the TV" field or the line's name field), remembered on this laptop. */
function saveTypedName(raw) {
    const n = cleanPersonName(raw);
    if (n) storage.set(NAME_KEY, n);
    else storage.remove(NAME_KEY);
    return n;
}

/** The home card: the name field without Chrome's account, or the line saying what the TV will show. */
function renderWho() {
    const chrome = state.whoEmail ? chromePresenter(state.whoEmail) : null;
    $('nameField').hidden = !!chrome;
    $('whoLine').hidden = !chrome;
    if (chrome) $('whoText').textContent = chrome.name + ' · ' + chrome.email;
    const typed = savedName();
    if (!chrome && document.activeElement !== $('myName') && $('myName').value !== typed) $('myName').value = typed;
}

// ---------- code input ----------

function looseCode(raw) {
    return String(raw || '').toUpperCase().replace(/[\s\-‐-―]+/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/** The code in the field ({code, relay}; a pasted pairing link works too), or null. */
function typedTarget(raw) {
    if (/pair=/i.test(raw)) {
        const p = parsePairFragment(raw);
        return p ? { code: p.code, relay: p.relay } : null;
    }
    const code = normalizeCode(looseCode(raw));
    return code ? { code, relay: state.relay } : null;
}

/** Explains what is wrong with a typed code, or returns '' when it is valid. */
function explainCode(raw) {
    if (/pair=/i.test(raw)) return parsePairFragment(raw) ? '' : 'This TV link is incomplete. Type the code shown on the TV instead.';
    const s = looseCode(raw);
    if (!s) return 'Type the code shown on the TV.';
    if (/^\d+$/.test(s)) {
        if (s.length === 4 || s.length === 6 || s.length === 10) return '';
        return 'The code on the TV has 4 digits (a personal code 6, like 4821-37). This one has ' + s.length + '.';
    }
    // Letters: an older TV's code (10 letters and numbers, Office TV 3.5 and older).
    const bad = [];
    for (const ch of s) if (ALPHABET.indexOf(ch) < 0 && bad.indexOf(ch) < 0) bad.push(ch);
    if (bad.indexOf('U') >= 0) return 'TV codes never contain the letter U. Could it be a V? Check the TV and try again.';
    if (bad.length) return 'Remove "' + bad.join(' ') + '". The code on the TV has only numbers (older TVs: letters and numbers).';
    if (s.length !== 10) return 'Older TV codes have 10 letters and numbers. This one has ' + s.length + '.';
    return '';
}

function setCodeError(text) {
    $('codeErr').textContent = text;
    $('codeErr').hidden = !text;
    if (text) $('code').setAttribute('aria-invalid', 'true');
    else $('code').removeAttribute('aria-invalid');
}

function onCodeInput() {
    const raw = $('code').value;
    const s = looseCode(raw);
    $('code').classList.toggle('long', s.length > 4 || /[^0-9]/.test(s));
    // A personal code shows as 4821-37 once complete.
    if (/^\d{6}$/.test(s) && raw !== displayCode(s) && document.activeElement === $('code')) {
        $('code').value = displayCode(s);
    }
    // Explain only clear mistakes while typing (a wrong character, too many digits); the rest on submit.
    const problem = explainCode(raw);
    const now = problem && (/letter U|^Remove/.test(problem) || (/^\d+$/.test(s) && s.length > 10));
    setCodeError(now ? problem : '');
    renderButton();
}

// ---------- sharing ----------

function captureProblem(e) {
    const name = e && e.name;
    const msg = String((e && e.message) || '');
    if (e && e.code === 'unsupported') return { title: UNSUPPORTED_TEXT, text: '' };
    if (name === 'NotAllowedError' && /system/i.test(msg)) {
        return {
            title: 'Your computer blocked screen recording.',
            text: 'On a Mac, open System Settings → Privacy & Security → Screen Recording, allow your browser, then reopen the browser.',
        };
    }
    if (name === 'NotAllowedError' || name === 'AbortError') return null; // the user closed the picker
    if (name === 'InvalidStateError') return { title: 'Please click the button again.', text: 'Your browser needs a fresh click to show its screen picker.' };
    if (name === 'NotReadableError') return { title: 'The screen could not be captured.', text: 'Close other apps that record the screen, then try again.' };
    if (name === 'NotFoundError') return { title: 'There is no screen to share.', text: 'Please try again.' };
    return { title: 'Your browser could not start screen sharing.', text: 'Please try again.' };
}

function castProblem(code, err, s) {
    const e = err || {};
    switch (code) {
        case 'timeout':
            return { title: 'No TV answered with code ' + displayCode(s.code) + '.', text: 'Check the code on the TV.', codeProblem: true };
        case 'rate_limit':
            return e.limit === 'burst'
                ? { title: 'Too many attempts in a short time.', text: 'Wait a minute, then try again.' }
                : { title: 'The free relay limit for today has been reached.', text: 'This office network has used up today\'s free messages. Please try again later.' };
        case 'offline':
            return { title: 'This laptop seems to be offline.', text: 'Check the internet connection, then try again.' };
        case 'network':
            return { title: 'Screen sharing works only from a laptop on the same network as this TV.', text: 'Connect the laptop to the same Wi-Fi as the TV, or update the Office TV app on the TV (4.3 or newer allows guests on other networks).' };
        case 'denied':
            return { title: 'The TV did not allow this laptop.', text: 'This laptop is on another network. Ask someone at the TV to press OK when the request appears, then share again.' };
        case 'relay':
            return { title: 'The connection service did not respond.', text: 'Please try again in a moment.' };
        case 'tv':
            return { title: e.message || 'The TV could not open the screen receiver.', text: '' };
        case 'no_answer':
            return { title: 'The TV did not connect.', text: 'Update the Office TV app and Android System WebView on the TV, then try again.' };
        case 'tv_error':
            return { title: 'The TV could not show your screen.', text: 'Update Android System WebView on the TV, then try again.' };
        case 'ice':
            return { title: 'Could not reach the TV.', text: 'Connect the laptop to the same Wi-Fi as the TV.' };
        case 'lost':
            return e.laptopOffline
                ? { title: 'This laptop\'s Wi-Fi is off or disconnected.', text: 'Connect to the Wi-Fi again, then share again.' }
                : { title: 'The TV stopped responding.', text: 'It may have been switched off, or its Wi-Fi dropped. Check the TV, then share again.' };
        default:
            return { title: 'Screen sharing stopped unexpectedly.', text: 'Please try again.' };
    }
}

function stopStream(stream) {
    if (stream) for (const t of stream.getTracks()) { try { t.stop(); } catch (e) { /* ignore */ } }
}

/** The TV's name from its answer (the status object), or "the TV". */
function tvName(s) {
    const d = (s && s.sender && s.sender.tvData) || (s && s.tvStatus);
    return (d && typeof d.name === 'string' && cleanName(d.name)) || 'the TV';
}

/**
 * Starts sharing to the TV with `code`. Must run synchronously inside the click (or submit) handler:
 * getDisplayMedia is the very first call, so the browser still sees the user gesture. Key derivation and
 * the relay connections then run while the picker is open.
 */
function share(code, relay, picked) {
    if (state.session || state.unsupported) {
        if (picked) picked.then(stopStream, () => {});
        return;
    }
    if (!picked) picked = captureScreen();
    const link = new TvLink({ code, relay });
    link.ready(8000).catch(() => {});
    const s = { code, relay, link, phase: 'picking', sender: null, stream: null, clickedAt: Date.now(), startedAt: 0 };
    state.session = s;
    state.notice = null;
    state.lastCode = code;
    setCodeError('');
    render();
    picked.then(stream => {
        if (state.session !== s) {
            stopStream(stream);
            return;
        }
        s.stream = stream;
        s.clickedAt = Date.now(); // the connecting clock starts once something was picked
        // 4- and 6-digit codes: join the TV's line first (Office TV 4.9+); older TVs (10-symbol codes) share at once.
        if (isDigitCode(code)) joinLine(s);
        else startSender(s, '');
    }, err => {
        if (state.session !== s) return;
        endSession(s, captureProblem(err));
    });
}

// ---------- the TV's line (Office TV 4.9+ "Many laptops"): wait for the turn, then share at once ----------

const REMOVED_TEXT = {
    skipped: ['You missed your turn.', 'You were called twice and did not share in time. Join the line again with the code on the TV.'],
    removed: ['You were removed from the line.', 'Someone at the TV removed this laptop from the line.'],
    'new-meeting': ['The TV started a new meeting.', 'The line was cleared and the TV has new codes. Type the code shown on the TV to join again.'],
    expired: ['Your place in the line expired.', 'This laptop was away for too long. Join the line again with the code on the TV.'],
};

function ticketForTab() {
    let t = '';
    try { t = sessionStorage.getItem(TICKET_KEY) || ''; } catch (e) { /* storage blocked */ }
    if (!/^[a-z0-9]{16}$/.test(t)) {
        t = newTicket();
        try { sessionStorage.setItem(TICKET_KEY, t); } catch (e) { /* memory only */ }
    }
    return t;
}

function savedName() {
    return cleanPersonName(storage.get(NAME_KEY) || '');
}

function joinLine(s) {
    s.phase = 'joining';
    render();
    const who = presenter();
    const lc = new LineClient({
        link: s.link, ticket: ticketForTab(), name: who ? who.name : '',
        joinTimeoutMs: TEST.joinTimeoutMs, beatMs: TEST.beatMs, waitMqttMs: TEST.waitMqttMs,
        onchange: () => { if (state.session === s) render(); },
        onturn: () => onTurn(s),
        onremoved: why => onRemoved(s, why),
    });
    s.line = lc;
    lc.join().then(r => {
        if (state.session !== s) { lc.leave(); return; }
        s.link = r.link;
        if (lc.status) s.tvStatus = lc.status;
        if (r.mode === 'old') { lc.close(); s.line = null; startSender(s, ''); return; }
        if (r.state !== 'waiting') { startSender(s, lc.ticket); return; }
        s.phase = 'queued';
        render();
        $('leaveBtn').focus();
    }, err => {
        if (state.session !== s) return;
        endSession(s, err && err.code === 'tv' ? { title: err.message, text: '' } : castProblem(err && err.code, err, s));
    });
}

/** True while the screen picked at the join can still be shared. */
function captureLive(stream) {
    return !!stream && stream.getTracks().some(t => t.readyState === 'live' && t.kind === 'video');
}

/** The TV calls this laptop: share the screen picked at the join at once; if that capture ended, "Your turn - Share now". */
function onTurn(s) {
    if (state.session !== s || (s.phase !== 'queued' && s.phase !== 'joining')) return;
    if (captureLive(s.stream)) {
        alertLaptop('It is your turn.', 'Your screen is now going to ' + tvName(s) + '.', { tag: 'officetv-turn', quiet: true });
        startSender(s, s.line.ticket);
        return;
    }
    s.phase = 'turn';
    render();
    $('shareNowBtn').focus();
    alertLaptop('Your turn - Share now', 'It is your turn on ' + tvName(s) + '. Open the Office TV tab and click Share now.', { tag: 'officetv-turn', sticky: true });
}

function onRemoved(s, why) {
    if (state.session !== s || (s.phase !== 'queued' && s.phase !== 'turn' && s.phase !== 'joining')) return;
    const t = REMOVED_TEXT[why] || REMOVED_TEXT.removed;
    alertLaptop(t[0], t[1], { tag: 'officetv-turn', sticky: true });
    endSession(s, { title: t[0], text: t[1] }, 'bad');
}

/** "Share now" (the capture picked at the join ended while waiting): a new pick inside this click, then the share. */
function shareNow() {
    const s = state.session;
    if (!s || s.phase !== 'turn') return;
    const picked = captureScreen();
    $('shareNowBtn').disabled = true;
    picked.then(stream => {
        $('shareNowBtn').disabled = false;
        if (state.session !== s || s.phase !== 'turn') { stopStream(stream); return; }
        stopStream(s.stream);
        s.stream = stream;
        startSender(s, s.line ? s.line.ticket : '');
    }, () => { $('shareNowBtn').disabled = false; });
}

function leaveLine() {
    const s = state.session;
    if (!s || !s.line) return;
    s.line.leave();
    endSession(s, { title: 'You left the line.', text: '' }, 'info');
}

function renameInLine() {
    const n = saveTypedName($('lineName').value);
    renderWho();
    const s = state.session;
    if (s && s.line) s.line.rename(n);
}

/**
 * Starts the share (ticket: this laptop's turn in the TV's line, '' for older TVs). Waits for the extension's answer
 * about Chrome's account only while it is still pending (at most WHO_WAIT_MS after the page opened; usually long done
 * by the time a screen is picked).
 */
function startSender(s, ticket) {
    if (state.session !== s) return;
    const pending = state.whoAsk;
    if (pending) {
        const go = () => startSender(s, ticket);
        pending.then(go, go);
        return;
    }
    const link = s.link;
    if (s.line && ticket) s.line.presenting();
    {
        const stream = s.stream;
        const sender = new CastSender({
            link, onstate: (st, d) => onCastState(s, st, d),
            oncamera: cam => { if (state.session === s) { camBridge.update(cam); render(); } },
            ontvstate: tv => onTvState(s, tv),
            ackTimeoutMs: TEST.ackTimeoutMs, answerTimeoutMs: TEST.answerTimeoutMs, connectTimeoutMs: TEST.connectTimeoutMs,
            dropMs: TEST.dropMs, reconnectTimeoutMs: TEST.reconnectTimeoutMs, lostMs: TEST.lostMs,
        });
        s.sender = sender;
        window.__otvCastSender = sender; // for tests
        s.phase = 'starting';
        render();
        const opts = {};
        if (ticket) opts.ticket = ticket;
        const who = presenter();
        if (who) opts.presenter = who; // Office TV 5.1: the TV shows "<name> is sharing"; older TVs ignore it
        sender.start(stream, opts);
    }
}

// ---------- keep the laptop's screen on while sharing ----------

// A Chromebook or laptop on battery dims, locks or sleeps after a few idle minutes, which stops the picture (and
// sleep drops the Wi-Fi). A screen wake lock prevents that while this page is visible; the browser releases it
// whenever the page is hidden, so it is taken again each time the page comes back.
let wakeLock = null;
let wakePending = false;

async function keepAwake() {
    const s = state.session;
    const want = !!s && s.phase !== 'picking';
    if (!want || wakeLock || wakePending || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    wakePending = true;
    try {
        const l = await navigator.wakeLock.request('screen');
        if (state.session !== s || wakeLock) { l.release().catch(() => {}); return; }
        wakeLock = l;
        l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
    } catch (e) {
        /* not allowed here (policy, battery saver): the OS idle settings apply */
    } finally {
        wakePending = false;
    }
}

function letSleep() {
    const l = wakeLock;
    wakeLock = null;
    if (l) l.release().catch(() => {});
}

document.addEventListener('visibilitychange', () => { keepAwake(); });

// ---------- alerts: this laptop is told when the TV stops showing it, and why ----------

// The Office TV tab is usually hidden behind the shared window, so a system notification (when allowed) says
// what happened; the tab title and the page say it too.
const TV_STOP_TEXT = {
    'screen-off': ['The TV was switched off.', 'The TV was turned off or went to standby, so screen sharing stopped.'],
    'other-app': ['Another app was opened on the TV.', 'Someone opened another app or input on the TV, so screen sharing stopped.'],
    back: ['Sharing was stopped on the TV.', 'Someone pressed Back on the TV remote.'],
    'tv-error': ['The TV app hit an error.', 'Office TV on the TV stopped because of an error. Share again; if it keeps happening, restart the TV.'],
    replaced: ['Another laptop is sharing to this TV now.', 'Someone else started sharing to the same TV.'],
    disconnected: ['The TV lost the connection to this laptop.', 'The Wi-Fi between this laptop and the TV dropped for too long.'],
    timeout: ['The TV did not get this laptop in time.', 'Share again.'],
    'turn-ended': ['Your turn on the TV ended.', 'Someone at the TV ended your turn, and the next laptop in the line is shown now.'],
    conflict: ['Two TVs have the same code.', 'Nothing was shown, and the TV gets a new code now. Type the code shown on the TV, then share again.'],
};
const TV_STATE_TEXT = {
    'screen-off': ['The TV screen turned off.', 'The TV went to standby. Sharing goes on if it is switched back on within 10 minutes.'],
    'other-app': ['Another app is open on the TV.', 'Your screen is hidden on the TV. Sharing ends in 30 seconds unless Office TV comes back.'],
    'screen-on': ['The TV is showing your screen again.', ''],
};
const SLOW_ALERT_MS = 180000; // at most one "slow Wi-Fi" alert in 3 minutes
const DROP_ALERT_MS = TEST.dropAlertMs || 10000; // a dropped connection is alerted after this long
let titleFlash = null;

/** Asks once, inside the Share click, whether this page may show notifications (no-op when decided). */
function askAlerts() {
    try {
        if (window.Notification && Notification.permission === 'default') {
            const p = Notification.requestPermission();
            if (p && p.catch) p.catch(() => {});
        }
    } catch (e) { /* not supported: the page and the tab title still say it */ }
}

/** A system notification (if allowed) and a flashing tab title until this tab is looked at. */
function alertLaptop(title, body, { tag = 'officetv', sticky = false, quiet = false } = {}) {
    state.lastAlert = { title, body, at: Date.now() };
    try {
        if (window.Notification && Notification.permission === 'granted') {
            const n = new Notification(title, { body, tag, icon: 'school-logo.png', requireInteraction: sticky, renotify: !quiet });
            n.onclick = () => { try { window.focus(); n.close(); } catch (e) { /* ignore */ } };
        }
    } catch (e) { /* some browsers need a service worker for notifications: the title still flashes */ }
    if (document.visibilityState !== 'visible') {
        clearInterval(titleFlash);
        let on = false;
        titleFlash = setInterval(() => {
            if (document.visibilityState === 'visible') { clearInterval(titleFlash); titleFlash = null; render(); return; }
            on = !on;
            document.title = on ? '(!) ' + title : 'Office TV';
        }, 1000);
    }
}

/** Why the share ended, for the notice and the alert: [title, text]. */
function stopText(d) {
    if (d.reason !== 'tv') return ['Sharing stopped.', ''];
    return TV_STOP_TEXT[d.tvReason] || ['The TV stopped showing your screen.', ''];
}

/** The TV's screen went off / another app / back on, while the share goes on. */
function onTvState(s, tvState) {
    if (state.session !== s) return;
    const t = TV_STATE_TEXT[tvState];
    if (!t) return;
    if (tvState === 'screen-on') { if (s.tvAway) alertLaptop(t[0], t[1], { tag: 'officetv-tv' }); s.tvAway = ''; }
    else { s.tvAway = tvState; alertLaptop(t[0], t[1], { tag: 'officetv-tv', sticky: true }); }
    render();
}

/** While sharing: a "slow Wi-Fi" alert when the connection stays bad (two checks in a row). */
function watchQuality(s, v) {
    if (!v) return;
    s.badChecks = v.level === 'bad' ? (s.badChecks || 0) + 1 : 0;
    if (s.badChecks < 2 || Date.now() - (s.slowAlertAt || 0) < SLOW_ALERT_MS) return;
    s.slowAlertAt = Date.now();
    alertLaptop('The Wi-Fi is slow.', (v.hints && v.hints[0]) || 'The picture on the TV may lag. Move closer to the Wi-Fi or use a cable for the TV.', { tag: 'officetv-slow' });
}

window.addEventListener('offline', () => {
    const s = state.session;
    if (!s || s.phase === 'picking') return;
    alertLaptop('This laptop\'s Wi-Fi is off.', 'This laptop lost its Wi-Fi or network. Sharing goes on if it reconnects within 90 seconds.', { tag: 'officetv-net', sticky: true });
});

function onCastState(s, st, d) {
    if (state.session !== s) return;
    keepAwake();
    if (st === 'stopped') {
        const [title, text] = stopText(d);
        if (d.reason === 'tv') alertLaptop(title, text, { sticky: true });
        if (d.reason === 'tv') endSession(s, { title, text }, 'bad');
        else endSession(s, { title, text }, 'info');
        return;
    }
    if (st === 'error') {
        const problem = castProblem(d.code, d.error, s);
        if (s.phase === 'sharing' || s.phase === 'reconnecting' || s.phase === 'approval') {
            alertLaptop(problem.title, problem.text || '', { sticky: true });
        }
        endSession(s, problem);
        return;
    }
    // A short Wi-Fi hiccup heals by itself: alert only if it is still down after 10 s, and "connected again"
    // only after such an alert.
    if (st === 'reconnecting' && s.phase !== 'reconnecting') {
        clearTimeout(s.dropAlert);
        s.dropAlert = setTimeout(() => {
            if (state.session !== s || s.phase !== 'reconnecting') return;
            const off = navigator.onLine === false;
            s.dropAlerted = true;
            alertLaptop(off ? 'This laptop\'s Wi-Fi is off.' : 'The connection to the TV dropped.',
                off ? 'Reconnecting as soon as this laptop is back online…' : 'The Wi-Fi to the TV dropped or is very slow. Reconnecting…', { tag: 'officetv-net', quiet: true });
        }, DROP_ALERT_MS);
    }
    if (st === 'sharing' && s.phase === 'reconnecting') {
        clearTimeout(s.dropAlert);
        if (s.dropAlerted) alertLaptop('Connected to the TV again.', '', { tag: 'officetv-net', quiet: true });
        s.dropAlerted = false;
    }
    s.phase = st;
    if (st === 'approval') s.startedAt = 0; // the clock starts when the TV allows it
    if (st === 'sharing' && !s.startedAt) s.startedAt = Date.now();
    render();
}

/**
 * Closes a finished session's relay link once nothing needs it: the sender may still be telling the TV to close
 * its receiver ('cast stop' when the share was cancelled before the connection was up), so wait for that
 * command's ack (TvLink.suspend() refuses while one is pending), at most about 10 s.
 */
function retire(link) {
    let tries = 0;
    const attempt = () => {
        let idle = false;
        try { idle = link.suspend(); } catch (e) { idle = true; }
        if (idle || ++tries > 40) {
            try { link.close(); } catch (e) { /* ignore */ }
            return;
        }
        setTimeout(attempt, 250);
    };
    setTimeout(attempt, 0); // after the sender's last send() has registered
}

function endSession(s, problem, kind = 'bad') {
    state.session = null;
    if (s.line) {
        s.line.close();
        // A personal code is used once: "Share again" joins with the TV code (the TV gives a new personal code).
        if (isSlotCode(s.code)) {
            $('code').value = displayCode(tvCodeOf(s.code));
            state.lastCode = tvCodeOf(s.code);
        }
    }
    camBridge.stop();
    letSleep();
    stopStream(s.stream);
    retire(s.link);
    if (problem) state.notice = Object.assign({ kind }, problem);
    render();
    // A wrong code: back to the field, selected, ready for the right one. Otherwise one click on Share again.
    if (problem && problem.codeProblem) {
        $('code').focus();
        try { $('code').select(); } catch (e) { /* ignore */ }
    } else {
        $('shareBtn').focus();
    }
}

function stopSharing(reason) {
    const s = state.session;
    if (!s) return;
    if (s.line && (s.phase === 'queued' || s.phase === 'turn' || s.phase === 'joining')) {
        s.line.leave();
        endSession(s, reason === 'page' ? null : { title: 'You left the line.', text: '' }, 'info');
        return;
    }
    if (s.sender) s.sender.stop(reason);
    else endSession(s, null);
}

// ---------- connection info (while sharing) ----------

let clock = null;
let infoClock = null;

/** Reads the connection numbers (this browser's getStats() + the TV's, from the data channel) and shows them. */
async function refreshInfo() {
    const s = state.session;
    if (!s || s.phase !== 'sharing' || !s.sender) return;
    const info = await s.sender.connectionInfo();
    if (state.session !== s || s.phase !== 'sharing' || !info) return;
    s.info = info;
    renderInfo(s);
    watchQuality(s, info.verdict);
}

function renderInfo(s) {
    const info = s && s.info;
    const v = info ? info.verdict : { text: 'Measuring…', level: 'wait', hints: [] };
    $('connText').textContent = v.text;
    $('connDot').className = 'dot ' + v.level;
    const open = state.infoOpen;
    $('connToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('connDetails').hidden = !open;
    $('connHint').hidden = open || !v.hints.length;
    $('connHint').textContent = v.hints[0] || '';
    const hints = $('connHints');
    hints.hidden = !v.hints.length;
    hints.textContent = '';
    for (const h of v.hints) {
        const li = document.createElement('li');
        li.textContent = h;
        hints.appendChild(li);
    }
    const rows = $('connRows');
    rows.textContent = '';
    for (const r of (info ? info.rows : [])) {
        const div = document.createElement('div');
        div.dataset.k = r.k;
        const dt = document.createElement('dt');
        dt.textContent = r.label;
        const dd = document.createElement('dd');
        dd.textContent = r.value;
        div.appendChild(dt);
        div.appendChild(dd);
        rows.appendChild(div);
    }
}

function toggleInfo() {
    state.infoOpen = !state.infoOpen;
    storage.set(INFO_KEY, state.infoOpen ? '1' : '');
    renderInfo(state.session);
}

// ---------- view ----------

const hms = ms => {
    const t = Math.max(0, Math.floor(ms / 1000));
    const p = n => (n < 10 ? '0' : '') + n;
    return p(Math.floor(t / 3600)) + ':' + p(Math.floor(t / 60) % 60) + ':' + p(t % 60);
};

const LIVE_TEXT = {
    joining: ['Connecting', 'Connecting to {tv}…', 'Asking the TV for your turn.'],
    starting: ['Connecting', 'Connecting to {tv}…', 'Getting the connection ready.'],
    waiting: ['Connecting', 'Connecting to {tv}…', 'Opening the screen receiver on the TV.'],
    connecting: ['Connecting', 'Connecting to {tv}…', 'The TV is getting ready. This takes a moment.'],
    sharing: ['Live', 'Sharing to {tv}', 'Everything in the screen, window or tab you picked is visible on the TV.'],
    reconnecting: ['Reconnecting', 'Reconnecting to {tv}…', 'The connection dropped for a moment. Trying again.'],
    approval: ['Waiting', 'Waiting for {tv} to allow this laptop…', 'This laptop is on another network, so someone at the TV must press OK. Check that the TV shows the number {pin}.'],
    // Office TV 5.3+: the TV asks before it shows any laptop ("Ask before showing a laptop", sender.guestEvery).
    approvalEvery: ['Waiting', 'Waiting for someone at the TV to allow it…', 'Nothing is shown on {tv} until someone there presses Allow. The TV shows the number {pin}.'],
    approvalEveryGuest: ['Waiting', 'Waiting for someone at the TV to allow it…', 'This laptop is on another network. Nothing is shown on {tv} until someone there presses Allow. Check that the TV shows the number {pin}.'],
};

/** The live panel's line for a phase, with the TV's name and the guest check number filled in. */
function liveLine(s, i) {
    // While sharing, the TV's screen went off or another app is on top: say so instead of the usual line.
    if (i === 2 && s.phase === 'sharing' && s.tvAway && TV_STATE_TEXT[s.tvAway]) return TV_STATE_TEXT[s.tvAway][0] + ' ' + TV_STATE_TEXT[s.tvAway][1];
    let phase = s.phase;
    if (phase === 'approval' && s.sender && s.sender.guestEvery) phase = s.sender.guestSameNetwork ? 'approvalEvery' : 'approvalEveryGuest';
    const t = (LIVE_TEXT[phase] || LIVE_TEXT.starting)[i];
    const pin = (s.sender && s.sender.guestPin) || '';
    return t.replace('{tv}', tvName(s)).replace('{pin}', pin);
}
const SLOW_TEXT = 'No answer from the TV yet. Check that the code matches the one on the TV.';

/** Clock and slow-connection hint, every second while the live panel shows. */
function tick() {
    const s = state.session;
    const on = !!(s && s.phase === 'sharing' && s.startedAt);
    $('liveTimer').hidden = !on;
    $('liveSep').textContent = on ? ' · ' : '';
    $('liveClock').textContent = on ? hms(Date.now() - s.startedAt) : '';
    if (s && LIVE_TEXT[s.phase] && s.phase !== 'sharing' && s.phase !== 'reconnecting') {
        const slow = (s.phase === 'starting' || s.phase === 'waiting') && Date.now() - s.clickedAt > (TEST.slowMs || SLOW_MS);
        $('liveText').textContent = slow ? SLOW_TEXT : liveLine(s, 2);
    }
}

function showNotice(n) {
    const el = $('notice');
    el.hidden = !n;
    if (!n) return;
    el.classList.toggle('bad', n.kind === 'bad');
    el.setAttribute('role', n.kind === 'bad' ? 'alert' : 'status');
    $('noticeIcon').setAttribute('href', n.kind === 'bad' ? '#i-alert' : '#i-info');
    $('noticeTitle').textContent = n.title;
    $('noticeText').textContent = n.text ? ' ' + n.text : '';
}

/** "Share screen", "Share again" (the last code is still typed) or busy while the picker is open. */
function renderButton() {
    const busy = !!state.session;
    const btn = $('shareBtn');
    btn.disabled = busy;
    if (busy) btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
    const t = typedTarget($('code').value);
    const again = !!state.lastCode && !!t && t.code === state.lastCode;
    $('shareLabel').textContent = busy ? 'Choose what to share…' : again ? 'Share again' : 'Share screen';
    $('code').readOnly = busy;
}

/**
 * Sound: a shared tab's sound plays on the TV only (suppressLocalAudioPlayback in the capture options);
 * system audio of an entire screen cannot be muted on the laptop; no audio track: how to share it.
 */
function soundStatus(stream) {
    const a = stream && stream.getAudioTracks ? stream.getAudioTracks()[0] : null;
    if (!a) {
        return { on: false, text: 'No sound is going to the TV. Click “Share again with sound”, pick the Chrome tab and keep “Also share tab audio” on.' };
    }
    const v = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    let surface = '';
    let suppressed = null;
    try { surface = (v && v.getSettings && v.getSettings().displaySurface) || ''; } catch (e) { /* unknown */ }
    try {
        const as = a.getSettings ? a.getSettings() : {};
        if (typeof as.suppressLocalAudioPlayback === 'boolean') suppressed = as.suppressLocalAudioPlayback;
    } catch (e) { /* unknown */ }
    const md = navigator.mediaDevices;
    const canSuppress = !!(md && md.getSupportedConstraints && md.getSupportedConstraints().suppressLocalAudioPlayback);
    if (surface === 'browser' && canSuppress && suppressed !== false) return { on: true, text: 'Sound plays on the TV only.' };
    return { on: true, text: 'Sound plays on the TV. Lower the laptop volume if you hear the sound twice.' };
}

function renderSound(s) {
    const show = s.phase === 'sharing' || s.phase === 'reconnecting';
    $('soundNote').hidden = !show;
    if (!show) return;
    const st = soundStatus(s.stream);
    $('soundNote').classList.toggle('off', !st.on);
    $('soundIcon').setAttribute('href', st.on ? '#i-sound' : '#i-mute');
    $('soundText').textContent = st.text;
    $('soundBtn').hidden = st.on;
}

// ---------- the TV's camera (tvcam.js) ----------

const camBridge = new CameraBridge({
    sender: () => (state.session && state.session.sender) || null,
    name: () => (state.session ? tvName(state.session) : ''),
    onchange: () => { if (state.session) renderCamera(state.session); },
});
window.__otvCamera = camBridge; // for tests

function renderCamera(s) {
    const c = camBridge.cam;
    const show = c.has && (s.phase === 'sharing' || s.phase === 'reconnecting');
    $('camPanel').hidden = !show;
    const pv = $('camPreview');
    const want = show && c.on ? c.stream : null;
    if (pv.srcObject !== want) pv.srcObject = want;
    pv.hidden = !want;
    if (!show) return;
    $('camBtn').disabled = c.busy;
    $('camBtnLabel').textContent = c.busy ? 'Turning on the TV camera…' : c.on ? 'Turn off TV camera' : 'Turn on TV camera';
    const users = camBridge.users.size;
    $('camText').textContent = c.msg || (c.on
        ? (users ? 'Your meeting is using the TV camera.' : 'The TV camera is on.')
        : 'Use the TV’s camera in your Google Meet, Zoom or Teams call instead of the laptop’s.');
    $('camPanel').classList.toggle('off', !!c.msg);
    $('camHow').hidden = !camBridge.installed;
    $('camGet').hidden = camBridge.installed;
}

/**
 * "Share again with sound": the picker opens straight from this click (user gesture). Only once something is
 * picked does the current share end and a new one start with the new stream, same TV code; cancelling the
 * picker keeps the current share running.
 */
function reshareWithSound() {
    const old = state.session;
    if (!old || old.phase === 'picking') return;
    const picked = captureScreen();
    $('soundBtn').disabled = true;
    $('soundBtnLabel').textContent = 'Choose what to share…';
    const done = () => {
        $('soundBtn').disabled = false;
        $('soundBtnLabel').textContent = 'Share again with sound';
    };
    picked.then(stream => {
        done();
        if (state.session !== old) { stopStream(stream); return; }
        stopSharing('user');
        share(old.code, old.relay, Promise.resolve(stream));
    }, () => { done(); });
}

function render() {
    const s = state.session;
    const live = !!s && s.phase !== 'picking';
    let view;
    if (state.unsupported) view = 'unsupported';
    else if (live && (s.phase === 'queued' || s.phase === 'turn')) view = 'queue';
    else if (live) view = 'live';
    else view = 'home';
    const changed = view !== state.view;
    state.view = view;
    document.body.classList.toggle('is-live', view === 'live');
    document.body.classList.toggle('unsupported', view === 'unsupported');
    $('homeCard').hidden = view !== 'home';
    $('livePanel').hidden = view !== 'live';
    $('unsupportedCard').hidden = view !== 'unsupported';
    $('queuePanel').hidden = view !== 'queue';
    if (view === 'queue') renderQueue(s);

    if (view === 'home') {
        showNotice(state.notice);
        renderButton();
    }

    if (view === 'live') {
        const chip = liveLine(s, 0);
        const name = tvName(s);
        $('liveChip').textContent = chip;
        $('liveChip').classList.toggle('on', s.phase === 'sharing');
        $('liveLabel').textContent = liveLine(s, 1);
        $('liveText').textContent = liveLine(s, 2);
        $('stopLabel').textContent = s.phase === 'sharing' || s.phase === 'reconnecting' ? 'Stop sharing' : 'Cancel';
        $('onAir').hidden = s.phase !== 'sharing';
        $('veil').hidden = s.phase === 'sharing';
        const pv = $('preview');
        if (pv.srcObject !== s.stream) {
            pv.srcObject = s.stream;
            // A still picture, refreshed every 3 s: playing the shared screen here all the time costs a slow laptop
            // a full extra video, and with the whole screen shared it would never let the screen go still.
            const glimpse = () => {
                if (pv.srcObject !== s.stream) { clearInterval(pv._otvGlimpse); return; }
                const p = pv.play && pv.play();
                if (p && p.then) p.then(() => setTimeout(() => { try { pv.pause(); } catch (e) { /* ignore */ } }, 250), () => {});
            };
            clearInterval(pv._otvGlimpse);
            pv._otvGlimpse = setInterval(glimpse, 3000);
            glimpse();
        }
        renderSound(s);
        renderCamera(s);
        document.title = (s.phase === 'sharing' ? 'Sharing to ' : s.phase === 'reconnecting' ? 'Reconnecting to '
            : s.phase === 'approval' ? 'Waiting for ' : 'Connecting to ') + name + ' · Office TV';
    } else if (view !== 'queue') {
        if ($('preview').srcObject) { clearInterval($('preview')._otvGlimpse); $('preview').srcObject = null; }
        document.title = 'Office TV · Share your laptop screen';
    }
    tick();
    if (view === 'live' && !clock) clock = setInterval(tick, 1000);
    if (view !== 'live' && clock) { clearInterval(clock); clock = null; }
    const sharing = view === 'live' && s.phase === 'sharing';
    $('connInfo').hidden = !sharing;
    if (sharing && !infoClock) {
        renderInfo(s);
        refreshInfo();
        infoClock = setInterval(refreshInfo, INFO_MS);
    }
    if (!sharing && infoClock) { clearInterval(infoClock); infoClock = null; }
    if (changed && view === 'live') $('stopBtn').focus();
}

/** The waiting panel: the place in the line, the personal code, Leave line, the optional name; or "Your turn - Share now". */
function renderQueue(s) {
    const lc = s.line;
    const turn = s.phase === 'turn';
    const name = tvName(s);
    $('queueChip').textContent = turn ? 'Your turn' : 'In line';
    $('queueChip').classList.toggle('on', turn);
    $('queueTitle').textContent = turn ? 'Your turn - Share now' : 'You are number ' + (lc ? lc.pos : '?') + ' in line for ' + name;
    const code = lc && lc.personal ? displayCode(lc.personal) : '';
    $('queueText').textContent = turn
        ? 'The screen you picked is no longer shared. Click Share now and pick it again.'
        : 'Keep this tab open. Your screen appears on the TV by itself when it is your turn' + (lc && lc.of ? ' (' + lc.of + ' in the line).' : '.');
    $('queueCode').textContent = code ? 'Your personal code: ' + code : '';
    $('queueCode').hidden = !code;
    $('shareNowBtn').hidden = !turn;
    if (document.activeElement !== $('lineName') && $('lineName').value !== ((lc && lc.name) || '')) $('lineName').value = (lc && lc.name) || '';
    document.title = (turn ? '(!) Your turn - ' : 'Number ' + (lc ? lc.pos : '?') + ' in line - ') + name + ' · Office TV';
}

// ---------- actions ----------

function onSubmit(e) {
    e.preventDefault();
    if (state.session || state.unsupported) return;
    const raw = $('code').value;
    const problem = explainCode(raw);
    const target = problem ? null : typedTarget(raw);
    if (!target) {
        setCodeError(problem || 'Type the code shown on the TV.');
        $('code').focus();
        return;
    }
    askAlerts(); // inside the click, before the screen picker opens: the browser may ask once
    if (!state.whoEmail) saveTypedName($('myName').value);
    share(target.code, target.relay);
    askChrome(); // not answered at load (e.g. the extension came later): ask again, without holding up the picker
}

/** '#pair=<code>[&relay=<url>]' links: the code goes into the field (not saved); the fragment is cleared. */
function handleFragment() {
    const hash = location.hash || '';
    if (!/pair=/i.test(hash)) return;
    const p = parsePairFragment(hash);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    if (!p) {
        state.notice = { kind: 'bad', title: 'This TV link is incomplete.', text: 'Type the code shown on the TV instead.' };
        return;
    }
    state.relay = normalizeRelay(p.relay) || DEFAULT_RELAY;
    $('code').value = displayCode(p.code);
    state.notice = null;
}

function wire() {
    $('shareForm').addEventListener('submit', onSubmit);
    $('code').addEventListener('input', onCodeInput);
    $('stopBtn').addEventListener('click', () => stopSharing('user'));
    $('soundBtn').addEventListener('click', reshareWithSound);
    $('camBtn').addEventListener('click', () => camBridge.toggle());
    $('connToggle').addEventListener('click', toggleInfo);
    $('leaveBtn').addEventListener('click', leaveLine);
    $('shareNowBtn').addEventListener('click', shareNow);
    $('lineName').addEventListener('change', renameInLine);
    $('lineName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); renameInLine(); } });
    $('myName').addEventListener('change', () => { saveTypedName($('myName').value); renderWho(); });
    // The extension announces itself with a hello; ask it then (it may load after this page).
    window.addEventListener('message', e => {
        if (e.source === window && e.data && e.data.otvcam === 'ext' && e.data.type === 'hello' && !state.whoAsked) askChrome();
    });
    // Closing or leaving the tab stops sharing (the TV hears it over the data channel).
    window.addEventListener('pagehide', () => stopSharing('page'));
    window.addEventListener('hashchange', () => {
        if (state.session) return;
        handleFragment();
        onCodeInput();
        render();
    });
}

function detectUnsupported() {
    const ua = navigator.userAgent || '';
    const mobile = (navigator.userAgentData && navigator.userAgentData.mobile === true)
        || /Android.+Mobile|iPhone|iPod|Windows Phone/i.test(ua);
    if (mobile || senderSupport(window) || typeof window.EventSource !== 'function' || typeof window.fetch !== 'function') return UNSUPPORTED_TEXT;
    return '';
}

function start() {
    for (const k of OLD_KEYS) storage.remove(k); // the saved-TV list is gone: codes change every time now
    wire();
    if (!window.crypto || !window.crypto.subtle) {
        // Web Crypto only exists on https pages.
        $('unsupTitle').textContent = 'Open the secure page';
        $('unsupText').textContent = 'This page only works over https: ' + CONTROLLER_URL;
        state.unsupported = 'https';
        render();
        return;
    }
    state.unsupported = detectUnsupported();
    if (state.unsupported) $('unsupText').textContent = state.unsupported;
    state.infoOpen = storage.get(INFO_KEY) === '1';
    handleFragment();
    onCodeInput();
    renderWho();
    askChrome();
    render();
    if (!state.unsupported && !$('code').value) {
        try { $('code').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
}

start();
