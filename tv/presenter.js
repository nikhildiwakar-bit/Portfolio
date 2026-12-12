// Office TV 5.1: who is sharing. The TV shows "<Name> is sharing" with the laptop's Google account e-mail, taken from
// the "Office TV Helper" browser extension (camera-extension/, chrome.identity.getProfileUserInfo). There is no login:
// without the extension (or without a Chrome account) the page offers an optional "Your name" field instead.
// Sent with 'cast start' as args.presenter = {name, email?, source: 'chrome' | 'typed'} (tv-app/PROTOCOL.md section 8);
// TVs before 5.1 ignore it. Plain ES module for browsers and Node 22; bundled into the TV app with the other tv/*.js
// files, so it keeps to what WebView 72 understands (no ?., ??, ||=, replaceAll).
//
// The extension talks to the page with window.postMessage (site-bridge.js, same origin only):
//   page -> extension  {otvcam:'site', type:'whoami', id}
//   extension -> page  {otvcam:'ext',  type:'whoami', id, email}   (email '' if Chrome has no account)

export const NAME_MAX = 40;
export const EMAIL_MAX = 80;
/** How long the page waits for the extension's answer (it never holds up a share longer than this). */
export const WHO_WAIT_MS = 800;
/** <html data-otv-helper="1.1">: set by the extension (1.1+) that can say who is signed in to Chrome. */
export const HELPER_FLAG = 'otvHelper';

const EMAIL = /^[a-z0-9._%+'-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
// Control, invisible and direction-changing characters (a name must not reorder or hide text on the TV).
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g;

/** Up to 40 characters, no control or invisible characters, single spaces (the TV cleans it again). */
export function cleanPersonName(name) {
    let s = String(name == null ? '' : name).replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim();
    if (s.length > NAME_MAX) {
        let end = NAME_MAX;
        const c = s.charCodeAt(end - 1);
        if (c >= 0xd800 && c <= 0xdbff) end--; // never half an emoji
        s = s.slice(0, end).trim();
    }
    return s;
}

/** Lower case user@host.tld of at most 80 characters, or ''. */
export function cleanEmail(email) {
    const e = String(email == null ? '' : email).trim().toLowerCase();
    return e.length <= EMAIL_MAX && EMAIL.test(e) ? e : '';
}

/** "nikhil.diwakar@fsksurat.in" -> "Nikhil Diwakar": the part before @ (without +tag), split on . _ -, digits-only parts dropped. */
export function nameFromEmail(email) {
    const e = cleanEmail(email);
    if (!e) return '';
    let local = e.slice(0, e.indexOf('@'));
    const plus = local.indexOf('+');
    if (plus > 0) local = local.slice(0, plus);
    const words = local.split(/[._-]+/).filter(p => p && !/^\d+$/.test(p)).map(p => p.charAt(0).toUpperCase() + p.slice(1));
    return cleanPersonName(words.length ? words.join(' ') : local);
}

/** args.presenter for 'cast start': {name, email?, source}, or null when there is no usable name. */
export function cleanPresenter(p) {
    if (!p || typeof p !== 'object') return null;
    const source = p.source === 'chrome' ? 'chrome' : 'typed';
    const email = source === 'chrome' ? cleanEmail(p.email) : '';
    const name = cleanPersonName(p.name) || nameFromEmail(email);
    if (!name) return null;
    const out = { name, source };
    if (email) out.email = email;
    return out;
}

/** The presenter from Chrome's account e-mail. */
export function chromePresenter(email) {
    return cleanPresenter({ email, source: 'chrome' });
}

function newWhoId() {
    let s = '';
    try {
        const b = new Uint8Array(12);
        globalThis.crypto.getRandomValues(b);
        for (let i = 0; i < b.length; i++) s += (b[i] % 36).toString(36);
    } catch (e) {
        s = (Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '');
    }
    return s.slice(0, 16);
}

/** Whether the extension that can answer 'whoami' (1.1+) is in this browser. */
export function helperInstalled(w = globalThis) {
    const doc = w.document;
    return !!(doc && doc.documentElement && doc.documentElement.dataset && doc.documentElement.dataset[HELPER_FLAG]);
}

/**
 * Asks the extension who is signed in to Chrome: resolves {email} (cleaned), or null when there is no extension, no
 * Chrome account or no answer within ms. Never rejects.
 */
export function askWho(w = globalThis, ms = WHO_WAIT_MS) {
    return new Promise(resolve => {
        const id = newWhoId();
        let done = false;
        let timer = null;
        const finish = v => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            try { w.removeEventListener('message', onMessage); } catch (e) { /* ignore */ }
            resolve(v);
        };
        function onMessage(e) {
            const m = e && e.data;
            if (!m || e.source !== w || m.otvcam !== 'ext' || m.type !== 'whoami' || m.id !== id) return;
            const email = cleanEmail(m.email);
            finish(email ? { email } : null);
        }
        timer = setTimeout(() => finish(null), ms);
        try {
            w.addEventListener('message', onMessage);
            w.postMessage({ otvcam: 'site', type: 'whoami', id }, w.location.origin);
        } catch (e) {
            finish(null);
        }
    });
}
