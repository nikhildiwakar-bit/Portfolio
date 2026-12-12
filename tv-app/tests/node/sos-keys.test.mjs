// Office TV 5.0: tools/sos-keys.mjs (the school's SOS keys, admin QR codes, signed messages) and the shared vectors
// tests/sos-vectors.json that the Java side (tests/jvm/sos/SosCryptoTest.java) checks too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import * as sos from '../../tools/sos-keys.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL = resolve(HERE, '../../tools/sos-keys.mjs');
const V = JSON.parse(readFileSync(resolve(HERE, '../sos-vectors.json'), 'utf8'));
const run = (args, input) => spawnSync(process.execPath, [TOOL, ...args], { input, encoding: 'utf8' });

test('vectors: school id, topics and canonical string', () => {
    const sid = sos.schoolId(Buffer.from(V.publicKey, 'base64url'));
    assert.equal(sid, V.schoolId);
    assert.match(sid, /^[0-9a-f]{16}$/);
    assert.equal(sos.mqttTopic(sid), V.mqttTopic);
    assert.equal(sos.ntfyTopic(sid), V.ntfyTopic);
    assert.equal(sos.canonical(V.valid[0], sid), V.canonical);
});

test('vectors: valid signatures verify, tampered and wrong-key ones do not', () => {
    for (const m of V.valid) assert.equal(sos.verifyMessage(m, V.publicKey), true, m.kind + ' ' + m.by);
    for (const m of V.tampered) assert.equal(sos.verifyMessage(m, V.publicKey), false);
    assert.equal(sos.verifyMessage(V.wrongKey, V.publicKey), false);
    assert.equal(sos.verifyMessage(Object.assign({}, V.valid[0], { v: 2 }), V.publicKey), false);
});

test('vectors: PBKDF2 and the admin blob', () => {
    assert.equal(sos.deriveKey(V.kdf.pin, Buffer.from(V.kdf.salt, 'base64url')).toString('hex'), V.kdf.keyHex);
    assert.equal(V.kdf.iterations, sos.KDF_ITERATIONS);
    assert.ok(sos.KDF_ITERATIONS >= 100000);
    const out = sos.decryptAdmin(V.admin.blob, V.admin.pin);
    assert.equal(out.label, V.admin.label);
    assert.equal(out.plaintext.toString('base64url'), V.admin.plaintext);
    assert.throws(() => sos.decryptAdmin(V.admin.blob, V.admin.wrongPin));
    const relabeled = Object.assign({}, V.admin.blob, { l: Buffer.from('Someone', 'utf8').toString('base64url') });
    assert.throws(() => sos.decryptAdmin(relabeled, V.admin.pin), 'the label is authenticated');
    const again = sos.encryptAdmin({ label: V.admin.label, pin: V.admin.pin, plaintext: Buffer.from(V.admin.plaintext, 'base64url'),
        salt: Buffer.from(V.admin.blob.s, 'base64url'), iv: Buffer.from(V.admin.blob.i, 'base64url') });
    assert.deepEqual(again, V.admin.blob);
    assert.equal(sos.adminHttpsLink(again), V.admin.httpsLink);
    assert.equal(sos.adminAppLink(again), V.admin.appLink);
    assert.ok(V.admin.httpsLink.startsWith('https://fs-office-tv.up.railway.app/admin.html#v=1&l='));
    assert.ok(V.admin.appLink.startsWith('officetv://admin/1?l='));
});

test('vectors file holds no private key', () => {
    const text = readFileSync(resolve(HERE, '../sos-vectors.json'), 'utf8');
    assert.doesNotMatch(text, /-----BEGIN|"private[A-Za-z]*"\s*:/i);
    // A P-256 PKCS8 key is 138 bytes (184 base64url characters) and starts with MIGHAgEAMBMG.
    assert.doesNotMatch(text, /MIGHAgEAMBMG/);
});

test('makeVectors is self-consistent', () => {
    const v = sos.makeVectors();
    for (const m of v.valid) assert.equal(sos.verifyMessage(m, v.publicKey), true);
    for (const m of v.tampered) assert.equal(sos.verifyMessage(m, v.publicKey), false);
    assert.equal(sos.decryptAdmin(v.admin.blob, '123456').plaintext.toString('base64url'), v.admin.plaintext);
});

test('CLI: generate, admin-qr, sign, verify, topic', () => {
    const dir = mkdtempSync(join(tmpdir(), 'otv-sos-'));
    try {
        const gen = run(['generate']);
        assert.equal(gen.status, 0, gen.stderr);
        const pub = /^PUBLIC\s+(\S+)$/m.exec(gen.stdout)[1];
        const priv = /^PRIVATE\s+(\S+)$/m.exec(gen.stdout)[1];
        const sid = /^SCHOOL\s+([0-9a-f]{16})/m.exec(gen.stdout)[1];
        assert.equal(sos.schoolId(Buffer.from(pub, 'base64url')), sid);
        const keyFile = join(dir, 'key.txt');
        writeFileSync(keyFile, 'PRIVATE ' + priv + '\n'); // the 'generate' line as is

        const qr = run(['admin-qr', '--label', 'Principal', '--pin', '482913', '--private', keyFile]);
        assert.equal(qr.status, 0, qr.stderr);
        const link = qr.stdout.trim();
        assert.ok(link.startsWith(sos.ADMIN_PAGE + '#v=1&'), link);
        const q = Object.fromEntries(link.split('#')[1].split('&').map(kv => kv.split('=')));
        const opened = sos.decryptAdmin(q, '482913');
        assert.equal(opened.label, 'Principal');
        assert.equal(opened.plaintext.toString('base64url'), priv, 'the QR holds exactly the PKCS8 private key');
        assert.throws(() => sos.decryptAdmin(q, '482914'));
        const app = run(['admin-qr', '--label', 'Vice Principal', '--pin', '123456', '--private', keyFile, '--app-link']);
        assert.match(app.stdout.trim(), /^officetv:\/\/admin\/1\?l=[A-Za-z0-9_-]+&s=[A-Za-z0-9_-]+&i=[A-Za-z0-9_-]+&k=[A-Za-z0-9_-]+$/);
        assert.notEqual(run(['admin-qr', '--label', 'X', '--pin', '123', '--private', keyFile]).status, 0, 'short PIN refused');

        for (const kind of ['sos', 'clear', 'drill']) {
            const s = run(['sign', '--kind', kind, '--label', 'Principal', '--private', keyFile]);
            assert.equal(s.status, 0, s.stderr);
            const m = JSON.parse(s.stdout);
            assert.equal(m.kind, kind);
            assert.match(m.id, /^[a-z0-9]{16}$/);
            assert.ok(Math.abs(m.ts - Date.now()) < 60000);
            assert.equal(run(['verify', '--public', pub], s.stdout).status, 0);
            const bad = JSON.stringify(Object.assign({}, m, { ts: m.ts + 1 }));
            assert.equal(run(['verify', '--public', pub], bad).status, 1, 'changed time: invalid');
        }
        const fixed = JSON.parse(run(['sign', '--kind', 'sos', '--private', keyFile, '--ts', '1760000000000', '--id', 'abcdefghij012345']).stdout);
        assert.equal(fixed.ts, 1760000000000);
        assert.equal(fixed.id, 'abcdefghij012345');
        assert.equal(fixed.by, 'Test admin');
        assert.equal(JSON.parse(run(['topic', '--public', pub]).stdout).mqtt, 'officetv/sos/' + sid);
        assert.equal(run(['nonsense']).status, 2);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('the app trusts a public key only (SosKeys.java has no private key)', () => {
    const java = readFileSync(resolve(HERE, '../../app/src/main/java/com/nikhil/officetv/sos/SosKeys.java'), 'utf8');
    const m = /PUBLIC_KEY =\s*"([A-Za-z0-9_+/=-]+)"/.exec(java);
    assert.ok(m, 'PUBLIC_KEY constant');
    assert.match(sos.schoolId(Buffer.from(m[1], 'base64url')), /^[0-9a-f]{16}$/);
    assert.doesNotMatch(java, /MIGHAgEAMBMG/);
    execFileSync(process.execPath, [TOOL, 'topic', '--public', m[1]]);
});
