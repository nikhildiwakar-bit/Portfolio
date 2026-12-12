// Office TV camera test: lists the cameras like a meeting does and shows the chosen one.
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const md = navigator.mediaDevices;
    let stream = null;

    function say(text, bad) {
        $('msg').textContent = text || '';
        $('msg').classList.toggle('bad', !!bad);
    }

    function stop() {
        if (stream) for (const t of stream.getTracks()) t.stop();
        stream = null;
        $('video').srcObject = null;
    }

    async function list() {
        const btn = $('list');
        btn.disabled = true;
        btn.textContent = 'Looking for cameras…';
        try {
            const keep = $('cams').value;
            const cams = (await md.enumerateDevices()).filter(d => d.kind === 'videoinput');
            const sel = $('cams');
            sel.textContent = '';
            cams.forEach((d, i) => {
                const o = document.createElement('option');
                o.value = d.deviceId;
                o.textContent = d.label || ('Camera ' + (i + 1));
                sel.appendChild(o);
            });
            if (!cams.length) {
                const o = document.createElement('option');
                o.value = '';
                o.textContent = 'No camera found';
                sel.appendChild(o);
            }
            const tv = cams.find(d => d.deviceId === 'office-tv-camera');
            sel.value = keep && cams.some(d => d.deviceId === keep) ? keep : tv ? tv.deviceId : (cams[0] ? cams[0].deviceId : '');
            say(tv ? '“Office TV camera” is in the list.' : 'No “Office TV camera” in the list. Share to the TV from Office TV first, and check that the Office TV Helper extension is on.', !tv);
        } catch (e) {
            say('The cameras could not be listed: ' + (e && e.message), true);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Show cameras';
        }
    }

    async function use() {
        const id = $('cams').value;
        if (!id) { say('Choose a camera first.', true); return; }
        const btn = $('use');
        btn.disabled = true;
        btn.textContent = 'Starting the camera…';
        stop();
        try {
            stream = await md.getUserMedia({ audio: false, video: { deviceId: { exact: id } } });
            $('video').srcObject = stream;
            const t = stream.getVideoTracks()[0];
            t.addEventListener('ended', () => { say('The camera stopped.', true); stop(); });
            say('Showing ' + ($('cams').selectedOptions[0] ? $('cams').selectedOptions[0].textContent : 'the camera') + '.');
        } catch (e) {
            say((e && e.message) || 'The camera could not start.', true);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Use this camera';
        }
    }

    if (!md) { say('This browser has no camera support here (the page must be opened over https).', true); return; }
    $('list').addEventListener('click', list);
    $('use').addEventListener('click', use);
    md.addEventListener('devicechange', () => { if ($('cams').options.length > 1 || $('cams').value) list(); });
})();
