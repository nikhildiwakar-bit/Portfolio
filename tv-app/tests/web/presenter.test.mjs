// Office TV 5.1: the TV shows who is sharing. In the real website (tv/index.html + tv/app.js): without the extension
// the page offers "Your name on the TV" (remembered, no login) and sends it as args.presenter {name, source:'typed'};
// with the Office TV Helper extension (the real site-bridge.js in the page, background.js in Node with a fake
// chrome.identity) it shows and sends the Chrome account: {name, email, source:'chrome'}.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODE_C, RECORD_DISPLAY, SHOTS, acquire, open, release, reset, until } from './harness.mjs';

let E;
before(async () => { E = await acquire(); });
after(release);
beforeEach(reset);

const EXT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'tv', 'camera-extension');
const src = f => readFileSync(join(EXT, f), 'utf8');

/** The presenter of the first 'cast start' the TV got (undefined if none had one). */
async function castStartPresenter(tv) {
    await until(() => tv.received('cast').some(c => c.args && c.args.action === 'start'), 20000, 'cast start');
    return tv.received('cast').find(c => c.args.action === 'start').args.presenter;
}

test('without the extension: "Your name on the TV" (optional, remembered) goes to the TV as a typed name', { timeout: 90000 }, async () => {
    const page = await open({ init: [RECORD_DISPLAY] });
    await page.goto(E.web.url + '/tv/');
    assert.equal(await page.isVisible('#nameField'), true, 'the name field shows');
    assert.equal(await page.isVisible('#whoLine'), false);
    assert.equal(await page.textContent('label[for="myName"]'), 'Your name on the TV (optional)');
    assert.equal(await page.$('input[type="password"], #signIn'), null, 'no login of any kind');
    await page.fill('#myName', '  Ravi   Kumar ');
    await page.fill('#code', CODE_C);
    await page.click('#shareBtn');
    const p = await castStartPresenter(E.tvC);
    assert.deepEqual(p, { name: 'Ravi Kumar', source: 'typed' });
    assert.equal(await page.evaluate(() => localStorage.getItem('officetv.name')), 'Ravi Kumar', 'remembered');
    const joined = E.tvC.received('queue').find(c => c.args && c.args.action === 'join');
    if (joined) assert.equal(joined.args.name, 'Ravi Kumar', 'the line join carries the same name');
    await page.screenshot({ path: join(SHOTS, 'presenter-typed.png') }).catch(() => {});
    await page.done([/Failed to load resource/, /ERR_/]);

    // Next time the field is filled in; an empty field sends no presenter (the TV shows "Laptop is sharing").
    await reset();
    const again = await open({ init: [RECORD_DISPLAY, () => { try { localStorage.setItem('officetv.name', 'Asha'); } catch (e) { /* ignore */ } }] });
    await again.goto(E.web.url + '/tv/');
    assert.equal(await again.inputValue('#myName'), 'Asha', 'prefilled from this browser');
    await again.fill('#myName', '');
    await again.fill('#code', CODE_C);
    await again.click('#shareBtn');
    assert.equal(await castStartPresenter(E.tvC), undefined, 'no name: no presenter');
    assert.equal(await again.evaluate(() => localStorage.getItem('officetv.name')), null, 'an emptied field forgets the name');
    await again.done([/Failed to load resource/, /ERR_/]);
});

test('with the Office TV Helper extension: the Chrome account\'s name and e-mail, no name field', { timeout: 90000 }, async () => {
    // background.js in Node with a fake chrome.identity; the page's site-bridge.js talks to it through bindings.
    const listeners = [];
    const chrome = {
        runtime: { id: 'otvtest', onConnect: { addListener: f => listeners.push(f) } },
        identity: { getProfileUserInfo: (d, cb) => setTimeout(() => cb({ email: 'Nikhil.Diwakar@fsksurat.in', id: '42' }), 5) },
    };
    new Function('chrome', src('background.js'))(chrome);
    const page = await open({ init: [RECORD_DISPLAY] });
    const ports = new Map();
    let n = 0;
    await page.exposeBinding('__extConnect', (source, name) => {
        const id = ++n;
        const onMsg = [];
        const port = {
            name, sender: { id: 'otvtest', url: source.frame.url() },
            postMessage: m => { page.evaluate(([id, m]) => window.__extDeliver(id, m), [id, m]).catch(() => {}); },
            onMessage: { addListener: f => onMsg.push(f) },
            onDisconnect: { addListener() {} },
            _onMsg: onMsg,
        };
        ports.set(id, port);
        for (const f of listeners) f(port);
        return id;
    });
    await page.exposeBinding('__extSend', (_s, id, m) => { const p = ports.get(id); if (p) for (const f of p._onMsg) f(m); });
    await page.ctx.addInitScript(code => {
        const handlers = new Map();
        window.__extDeliver = (id, m) => { for (const f of handlers.get(id) || []) f(m); };
        window.chrome = window.chrome || {};
        window.chrome.runtime = {
            connect: ({ name }) => {
                const port = { _id: 0, _q: [], _h: [], onMessage: { addListener: f => { port._h.push(f); } }, onDisconnect: { addListener() {} },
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
        new Function(code)();
    }, src('site-bridge.js'));
    // The extension runs only on the Office TV website and localhost (manifest.json): open the page as localhost.
    const local = E.web.url.replace('127.0.0.1', 'localhost');
    await page.goto(local + '/tv/');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.otvHelper), '1.1');
    await page.waitForSelector('#whoLine', { state: 'visible', timeout: 5000 });
    assert.equal(await page.textContent('#whoText'), 'Nikhil Diwakar · nikhil.diwakar@fsksurat.in');
    assert.equal(await page.isVisible('#nameField'), false, 'no name field: the account says who it is');
    await page.fill('#code', CODE_C);
    await page.click('#shareBtn');
    const p = await castStartPresenter(E.tvC);
    assert.deepEqual(p, { name: 'Nikhil Diwakar', source: 'chrome', email: 'nikhil.diwakar@fsksurat.in' });
    await page.screenshot({ path: join(SHOTS, 'presenter-chrome.png') }).catch(() => {});
    await page.done([/Failed to load resource/, /ERR_/]);
});
