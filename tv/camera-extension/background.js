// Office TV Helper (1.0 was "Office TV Camera"): connects meeting tabs to the Office TV tab that is sharing to a TV
// with a camera. Office TV tabs report {type:'status', available, name}; meeting tabs ask with {type:'open', id} and the
// offer / answer / close / ended messages of that id are passed between the two tabs as they are.
// 1.1: an Office TV tab may ask {type:'whoami', id}: the answer {type:'whoami', id, email} is the e-mail of the Google
// account signed in to Chrome ('' if none), so the TV can show who is sharing without a login. Only the Office TV
// website gets it (the site bridge runs only there, and the sender's origin is checked again here).
'use strict';

const sites = new Map();    // port -> {available, name, at}
const meetings = new Set(); // ports
const calls = new Map();    // id -> {site, meeting}
const ID = /^[a-z0-9]{8,40}$/;
/** The Office TV website (the same pages manifest.json gives site-bridge.js). */
const OFFICE_TV = /^(https:\/\/fs-office-tv\.up\.railway\.app|https:\/\/nikhildiwakar-bit\.github\.io|https?:\/\/localhost(:\d{1,5})?)$/;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[^\s@<>"]+$/;

/** The origin of the page a port came from ('' if unknown). */
function originOf(port) {
    const s = (port && port.sender) || {};
    if (typeof s.origin === 'string' && s.origin) return s.origin;
    try { return new URL(String(s.url || '')).origin; } catch (e) { return ''; }
}

/** Answers 'whoami' with the e-mail of Chrome's signed-in account, only for the Office TV website. */
function whoami(port, id) {
    const reply = email => { try { port.postMessage({ type: 'whoami', id, email }); } catch (e) { /* closing */ } };
    const identity = typeof chrome !== 'undefined' ? chrome.identity : null;
    if (!OFFICE_TV.test(originOf(port)) || !identity || typeof identity.getProfileUserInfo !== 'function') { reply(''); return; }
    try {
        identity.getProfileUserInfo({ accountStatus: 'ANY' }, info => {
            const e = info && typeof info.email === 'string' ? info.email.trim() : '';
            reply(e.length <= 254 && EMAIL.test(e) ? e : '');
        });
    } catch (e) {
        reply('');
    }
}

function best() {
    let pick = null;
    for (const [port, s] of sites) if (s.available && (!pick || s.at > pick[1].at)) pick = [port, s];
    return pick;
}

function status() {
    const b = best();
    return { type: 'status', available: !!b, name: b ? b[1].name : '' };
}

function broadcast() {
    const m = status();
    for (const p of meetings) { try { p.postMessage(m); } catch (e) { /* closing */ } }
}

function onSite(port) {
    sites.set(port, { available: false, name: '', at: Date.now() });
    port.onMessage.addListener(m => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'status') {
            sites.set(port, { available: m.available === true, name: String(m.name || '').slice(0, 60), at: Date.now() });
            broadcast();
            return;
        }
        if (!ID.test(String(m.id || ''))) return;
        if (m.type === 'whoami') { whoami(port, m.id); return; }
        const c = calls.get(m.id);
        if (!c || c.site !== port) return;
        if (m.type === 'offer' && typeof m.sdp === 'string') c.meeting.postMessage({ type: 'offer', id: m.id, sdp: m.sdp });
        else if (m.type === 'ended') {
            calls.delete(m.id);
            c.meeting.postMessage({ type: 'ended', id: m.id, msg: String(m.msg || '').slice(0, 240) });
        }
    });
    port.onDisconnect.addListener(() => {
        sites.delete(port);
        for (const [id, c] of calls) {
            if (c.site !== port) continue;
            calls.delete(id);
            try { c.meeting.postMessage({ type: 'ended', id, msg: 'The Office TV tab was closed.' }); } catch (e) { /* closing */ }
        }
        broadcast();
    });
}

function onMeeting(port) {
    meetings.add(port);
    port.postMessage(status());
    port.onMessage.addListener(m => {
        if (!m || typeof m !== 'object') return;
        if (m.type === 'query') { port.postMessage(status()); return; }
        if (!ID.test(String(m.id || ''))) return;
        if (m.type === 'open') {
            const b = best();
            if (!b) { port.postMessage({ type: 'ended', id: m.id, msg: 'The Office TV camera is not available. Share your screen to the TV with Office TV first.' }); return; }
            calls.set(m.id, { site: b[0], meeting: port });
            b[0].postMessage({ type: 'open', id: m.id });
            return;
        }
        const c = calls.get(m.id);
        if (!c || c.meeting !== port) return;
        if (m.type === 'answer' && typeof m.sdp === 'string') c.site.postMessage({ type: 'answer', id: m.id, sdp: m.sdp });
        else if (m.type === 'close') { calls.delete(m.id); c.site.postMessage({ type: 'close', id: m.id }); }
    });
    port.onDisconnect.addListener(() => {
        meetings.delete(port);
        for (const [id, c] of calls) {
            if (c.meeting !== port) continue;
            calls.delete(id);
            try { c.site.postMessage({ type: 'close', id }); } catch (e) { /* closing */ }
        }
    });
}

chrome.runtime.onConnect.addListener(port => {
    if (port.sender && port.sender.id !== chrome.runtime.id) return;
    if (port.name === 'site') onSite(port);
    else if (port.name === 'meeting') onMeeting(port);
});
