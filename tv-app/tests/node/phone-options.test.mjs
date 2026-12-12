// Office TV 5.2: the phone page's options (tv/phone-options.js, used by tv/phone.js): the phone's built-in Cast
// first (no app), the Office TV app second; iPhone gets Screen Mirroring (AirPlay) steps; a TV without built-in
// Cast says the app is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAST_SETTINGS_INTENT, cleanName, installFallback, parseCast, phoneOptions } from '../../../tv/phone-options.js';

const base = { android: false, ios: false, canWeb: false, validApp: true, hasHash: true, fromInstall: false };

test('parseCast: cast=1|0, the Cast name cleaned, older TVs unknown', () => {
    assert.deepEqual(parseCast({ cast: '1', castName: 'BRAVIA 4K VH2', n: 'Board Room' }), { cast: 'yes', castName: 'BRAVIA 4K VH2' });
    assert.deepEqual(parseCast({ cast: '1', n: 'Board Room' }), { cast: 'yes', castName: 'Board Room' }, 'no castName: the TV name');
    assert.deepEqual(parseCast({ cast: '1' }), { cast: 'yes', castName: 'the TV' });
    assert.deepEqual(parseCast({ cast: '0', castName: 'X' }), { cast: 'no', castName: '' });
    assert.deepEqual(parseCast({ n: 'Board Room' }), { cast: 'unknown', castName: '' }, 'a TV before 5.2');
    assert.deepEqual(parseCast({ cast: 'yes' }), { cast: 'unknown', castName: '' });
    assert.deepEqual(parseCast(null), { cast: 'unknown', castName: '' });
    assert.equal(cleanName('  Board‮ \n Room​ '), 'Board Room');
    assert.equal(cleanName('x'.repeat(70)).length, 40);
    assert.equal(cleanName(42), '');
});

test('Android, TV with built-in Cast: no-app option first, the app second (only when tapped)', () => {
    const v = phoneOptions({ ...base, android: true, cast: 'yes', castName: 'Board Room' });
    assert.deepEqual(v.show, ['noApp', 'open', 'install']);
    assert.equal(v.autoOpenApp, false, 'the app is not opened by itself');
    assert.equal(v.openTitle, 'Or use the Office TV app');
    assert.equal(CAST_SETTINGS_INTENT, 'intent:#Intent;action=android.settings.CAST_SETTINGS;end');
    const noApp = phoneOptions({ ...base, android: true, validApp: false, hasHash: true, fromInstall: true, cast: 'yes' });
    assert.deepEqual(noApp.show, ['noApp', 'install'], 'back from the app install fallback: the Cast steps stay');
    const bad = phoneOptions({ ...base, android: true, validApp: false, cast: 'yes' });
    assert.deepEqual(bad.show, ['noApp', 'install', 'bad']);
});

test('Android, TV without built-in Cast: the app is needed (opens by itself as before)', () => {
    const v = phoneOptions({ ...base, android: true, cast: 'no' });
    assert.deepEqual(v.show, ['noCast', 'open', 'install']);
    assert.equal(v.autoOpenApp, true);
    assert.match(v.noCastText, /no built-in Cast.*only with the Office TV app/);
});

test('Android, TV before 5.2 (no cast parameter): unchanged', () => {
    assert.deepEqual(phoneOptions({ ...base, android: true, cast: 'unknown' }),
        { show: ['castAlt', 'open', 'install'], autoOpenApp: true, noCastText: '', openTitle: 'Opening Office TV…' });
    assert.deepEqual(phoneOptions({ ...base, android: true, hasHash: false, validApp: false, cast: 'unknown' }).show, ['castAlt', 'install']);
    assert.deepEqual(phoneOptions({ ...base, android: true, fromInstall: true, cast: 'unknown' }).show, ['castAlt', 'install']);
});

test('iPhone: Screen Mirroring steps (AirPlay TVs only); cast=0 says the app is needed and is Android only', () => {
    assert.deepEqual(phoneOptions({ ...base, ios: true, cast: 'yes', castName: 'Board Room' }).show, ['noAppIos', 'ios']);
    assert.deepEqual(phoneOptions({ ...base, ios: true, cast: 'unknown' }).show, ['noAppIos', 'ios']);
    const no = phoneOptions({ ...base, ios: true, cast: 'no' });
    assert.deepEqual(no.show, ['noCast', 'ios']);
    assert.match(no.noCastText, /Android phones only/);
    assert.equal(no.autoOpenApp, false);
});

test('a browser that can capture the screen, and laptops, are unchanged', () => {
    assert.deepEqual(phoneOptions({ ...base, android: true, canWeb: true, cast: 'yes' }).show, ['web', 'appAltRow']);
    assert.deepEqual(phoneOptions({ ...base, cast: 'yes' }).show, ['desktop']);
});

test('the app install fallback keeps the Cast details, never the TV address or secret', () => {
    const b = 'https://fs-office-tv.up.railway.app/phone.html';
    assert.equal(installFallback(b, 'Board Room', 'yes', 'BRAVIA 4K'), b + '?install=1#n=Board%20Room&cast=1&castName=BRAVIA%204K');
    assert.equal(installFallback(b, 'Lab', 'no', ''), b + '?install=1#n=Lab&cast=0');
    assert.equal(installFallback(b, 'Lab', 'unknown', ''), b + '?install=1');
});
