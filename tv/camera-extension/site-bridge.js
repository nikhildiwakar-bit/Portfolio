// Office TV Camera, on the Office TV website: tells the page the extension is here and carries its messages
// (tv/tvcam.js) to the extension and back.
(() => {
    'use strict';
    const ORIGIN = location.origin;
    let port = null;
    // <html data-otv-camera-ext="1">: the page shows how to pick the camera instead of how to get the extension.
    const mark = () => {
        if (document.documentElement) document.documentElement.dataset.otvCameraExt = '1';
        else document.addEventListener('readystatechange', mark, { once: true });
    };
    mark();

    const toPage = m => window.postMessage(Object.assign({}, m, { otvcam: 'ext' }), ORIGIN);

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
        send({ type: m.type, id: m.id, sdp: m.sdp, available: m.available, on: m.on, name: m.name, msg: m.msg });
    });
    connect();
    toPage({ type: 'hello' });
    setInterval(() => send({ type: 'ping' }), 20000);
})();
