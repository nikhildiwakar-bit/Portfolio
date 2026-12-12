// Office TV Helper (camera part): carries the meeting page's messages (meeting-page.js) to the extension and back.
(() => {
    'use strict';
    const ORIGIN = location.origin;
    let port = null;

    function connect() {
        port = chrome.runtime.connect({ name: 'meeting' });
        port.onMessage.addListener(m => {
            if (m && typeof m === 'object') window.postMessage(Object.assign({}, m, { otvcam: 'ext' }), ORIGIN);
        });
        port.onDisconnect.addListener(() => { port = null; });
    }

    function send(m) {
        if (!port) connect();
        try { port.postMessage(m); } catch (e) { port = null; connect(); port.postMessage(m); }
    }

    window.addEventListener('message', e => {
        if (e.source !== window || !e.data || e.data.otvcam !== 'meet') return;
        const { type, id, sdp } = e.data;
        send({ type, id, sdp });
    });
    connect();
    // The extension's background stops after ~30 s without messages, which would drop this connection.
    setInterval(() => send({ type: 'ping' }), 20000);
})();
