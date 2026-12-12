// Office TV Helper, on the Office TV website: tells the page the extension is here and carries its messages
// (tv/tvcam.js: the TV camera; tv/presenter.js: 'whoami', who is signed in to Chrome) to the extension and back.
// Messages go to this window only, with this page's own origin as the target.
(() => {
    'use strict';
    const ORIGIN = location.origin;
    // Only the Office TV website (manifest.json runs this script nowhere else) may learn Chrome's account e-mail.
    const OFFICE_TV = /^(https:\/\/fs-office-tv\.up\.railway\.app|https:\/\/nikhildiwakar-bit\.github\.io|https?:\/\/localhost(:\d{1,5})?)$/;
    const TRUSTED = OFFICE_TV.test(ORIGIN);
    let port = null;
    // <html data-otv-camera-ext="1">: the page shows how to pick the camera instead of how to get the extension.
    // <html data-otv-helper="1.1">: the extension can also say who is signed in to Chrome (Office TV 5.1).
    const mark = () => {
        if (document.documentElement) {
            document.documentElement.dataset.otvCameraExt = '1';
            if (TRUSTED) document.documentElement.dataset.otvHelper = '1.1';
        } else {
            document.addEventListener('readystatechange', mark, { once: true });
        }
    };
    mark();

    const toPage = m => {
        if (m && m.type === 'whoami' && !TRUSTED) return;
        window.postMessage(Object.assign({}, m, { otvcam: 'ext' }), ORIGIN);
    };

    function connect() {
        port = chrome.runtime.connect({ name: 'site' });
        port.onMessage.addListener(m => { if (m && typeof m === 'object') toPage(m); });
        port.onDisconnect.addListener(() => {
            port = null;
            // The background restarted: reconnect, and the page sends its camera state again.
            setTimeout(() => { connect(); toPage({ type: 'hello' }); }, 500);
        });
    }

    function send(m) {
        if (!port) connect();
        try { port.postMessage(m); } catch (e) { /* reconnecting */ }
    }

    window.addEventListener('message', e => {
        if (e.source !== window || !e.data || e.data.otvcam !== 'site') return;
        const m = e.data;
        if (m.type === 'hello') { toPage({ type: 'hello' }); return; }
        if (m.type === 'whoami') { if (TRUSTED) send({ type: 'whoami', id: m.id }); return; }
        send({ type: m.type, id: m.id, sdp: m.sdp, available: m.available, on: m.on, name: m.name, msg: m.msg });
    });
    connect();
    toPage({ type: 'hello' });
    setInterval(() => send({ type: 'ping' }), 20000);
})();
