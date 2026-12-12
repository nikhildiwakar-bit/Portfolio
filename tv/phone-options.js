// Office TV 5.2: which options the phone page (phone.html, opened by the TV's QR code) shows, in which order.
// Pure functions (no DOM), shared by phone.js and tv-app/tests/node/phone-options.test.mjs.
//
// Phone browsers cannot capture the screen (no getDisplayMedia on Android Chrome or iPhone Safari), so the first
// option without any app is the phone's own screen casting to the TV's built-in Google Cast receiver (Android TV /
// Google TV): Quick Settings, Cast, tap the TV's Cast name. The TV puts that name in the QR link (cast=1|0,
// castName=...). On iPhone the same idea is Screen Mirroring (AirPlay), which works only on TVs with AirPlay.
// The second option is the Office TV app (Android only).

/** Opens Android's Cast settings; some brands block it, so the page always shows the manual steps too. */
export const CAST_SETTINGS_INTENT = 'intent:#Intent;action=android.settings.CAST_SETTINGS;end';

const MAX_NAME = 40;

/** Printable text, single spaces, at most 40 characters ('' if nothing is left). */
export function cleanName(s) {
    if (typeof s !== 'string') return '';
    // Control and invisible formatting characters (bidi overrides, zero width) are dropped.
    const out = s.replace(/[\u0000-\u001f\u007f-\u009f­؜​-‏‪-‮⁠-⁤⁦-⁯﻿]/g, '')
        .replace(/\s+/g, ' ').trim();
    return out.slice(0, MAX_NAME).trim();
}

/** cast: 'yes' (cast=1), 'no' (cast=0) or 'unknown' (a TV before 5.2); castName: the TV's name in the Cast list. */
export function parseCast(params) {
    const p = params || {};
    const cast = p.cast === '1' ? 'yes' : p.cast === '0' ? 'no' : 'unknown';
    const castName = cast === 'yes' ? (cleanName(p.castName) || cleanName(p.n) || 'the TV') : '';
    return { cast, castName };
}

/**
 * The page's cards, in page order, and what to do.
 * In: { android, ios, canWeb, validApp, hasHash, fromInstall, cast, castName }.
 * Out: { show: [card ids], autoOpenApp, noCastText, openTitle }.
 * Cards (phone.html): web, appAltRow, noApp, noAppIos, noCast, open, castAlt, install, ios, desktop, bad.
 */
export function phoneOptions(o) {
    const show = [];
    let autoOpenApp = false;
    let noCastText = '';
    let openTitle = 'Opening Office TV…';
    const bad = o.hasHash && !o.validApp && !o.fromInstall;
    if (o.ios) {
        if (o.cast === 'no') {
            show.push('noCast');
            noCastText = 'This TV has no built-in Cast, and the Office TV app is for Android phones only. '
                + 'Share from a laptop or an Android phone instead.';
        } else {
            show.push('noAppIos');
        }
        show.push('ios');
    } else if (o.canWeb) {
        show.push('web');
        if (o.android && o.validApp) show.push('appAltRow');
    } else if (!o.android) {
        show.push('desktop');
    } else if (o.cast === 'yes') {
        // First: the phone's own Cast (no app). Second: the Office TV app, only when tapped (no automatic opening).
        show.push('noApp');
        if (o.hasHash && o.validApp) {
            show.push('open');
            openTitle = 'Or use the Office TV app';
        }
        show.push('install');
    } else {
        if (o.cast === 'no') {
            show.push('noCast');
            noCastText = 'This TV has no built-in Cast, so this phone can share its screen only with the Office TV app.';
        } else {
            show.push('castAlt');
        }
        if (o.hasHash && o.validApp && !o.fromInstall) {
            show.push('open');
            autoOpenApp = true;
        }
        show.push('install');
    }
    if (bad && o.android && !o.ios) show.push('bad');
    return { show, autoOpenApp, noCastText, openTitle };
}

/** The app's install fallback keeps the Cast details (never the TV address or secret) in the fragment. */
export function installFallback(base, name, cast, castName) {
    let frag = '';
    if (cast === 'yes' || cast === 'no') {
        frag = '#n=' + encodeURIComponent(name) + '&cast=' + (cast === 'yes' ? '1' : '0');
        if (cast === 'yes' && castName) frag += '&castName=' + encodeURIComponent(castName);
    }
    return base + '?install=1' + frag;
}
