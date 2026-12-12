// Office TV 5.0: target of the admin QR code (.../admin.html#v=1&l=<label>&s=<salt>&i=<iv>&k=<key, encrypted with the
// admin's PIN>). The details live only in the fragment, which browsers never send to a server; it is removed from the
// address bar at once, and this page makes no network requests (CSP connect-src 'none'). On Android it hands the
// details to the Office TV app (officetv://admin/1?...), which asks the PIN. Plain ES5 (old WebViews bundle tv/*.js).
(function () {
    'use strict';
    var APP_PACKAGE = 'com.nikhil.officetv';
    function $(id) { return document.getElementById(id); }
    function show(id) { $(id).hidden = false; }

    var hash = location.hash.replace(/^#/, '');
    if (hash && history.replaceState) {
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    }
    var p = {};
    hash.split('&').forEach(function (kv) {
        var i = kv.indexOf('=');
        if (i > 0) p[kv.slice(0, i)] = kv.slice(i + 1);
    });
    var b64 = /^[A-Za-z0-9_-]{1,2048}$/;
    var valid = p.v === '1' && b64.test(p.l || '') && b64.test(p.s || '') && b64.test(p.i || '') && b64.test(p.k || '');
    var ua = navigator.userAgent || '';
    var android = /Android/i.test(ua);
    var fromIntent = /[?&]install=1/.test(location.search);

    if (fromIntent) {
        show('install');
    } else if (!android) {
        show('other');
    } else if (!valid) {
        show('bad');
        show('install');
    } else {
        var query = 'l=' + p.l + '&s=' + p.s + '&i=' + p.i + '&k=' + p.k;
        var fallback = location.origin + location.pathname + '?install=1';
        var intent = 'intent://admin/1?' + query + '#Intent;scheme=officetv;package=' + APP_PACKAGE
            + ';S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end';
        $('openBtn').href = intent;
        show('open');
        setTimeout(function () { location.href = intent; }, 50);
    }
}());
