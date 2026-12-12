#!/usr/bin/env node
// Office TV 5.0: the school's earthquake SOS keys (PROTOCOL.md section 12). Node 18+, built-in crypto only.
//
//   node sos-keys.mjs generate
//       A new school keypair. PUBLIC goes into app/src/main/java/com/nikhil/officetv/sos/SosKeys.java (PUBLIC_KEY);
//       PRIVATE (PKCS8, base64) is the master key: keep it offline (a password manager or a USB stick in the
//       office safe). It never goes into the repository.
//   node sos-keys.mjs admin-qr --label "Principal" --pin 123456 --private key.txt [--app-link]
//       The admin QR text for one admin's phone: the private key encrypted with that admin's PIN, exactly like the
//       app does it (PBKDF2-HMAC-SHA256, 150000 iterations, AES-256-GCM). key.txt holds the PRIVATE line of
//       'generate' (base64 PKCS8, or a PEM file). Prints the https link to put in a QR code (any QR generator), or
//       with --app-link the officetv://admin/1?... form the app also accepts.
//   node sos-keys.mjs sign --kind sos|clear|drill --label "Principal" --private key.txt [--ts ms] [--id id]
//       A signed SOS message (JSON), as an admin phone sends it. For tests (smoke.sh uses it with a throwaway key).
//   node sos-keys.mjs verify --public <base64 X.509> < message.json
//       Checks a message's signature; exit 0 if valid.
//   node sos-keys.mjs topic --public <base64 X.509>
//       The school id, the MQTT topic and the ntfy topic of a public key.
//   node sos-keys.mjs vectors
//       Test vectors shared by the Java and JavaScript tests (tests/sos-vectors.json). Uses a throwaway key whose
//       private half is NOT written anywhere.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, pbkdf2Sync, randomBytes,
    createCipheriv, createDecipheriv, sign as cSign, verify as cVerify } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** The private key from a key file: just the key, or the whole output of `generate` (its PRIVATE line). */
function privateText(file) {
    const m = /^PRIVATE\s+(\S+)/m.exec(file);
    return m ? m[1] : file.trim();
}
import { pathToFileURL } from 'node:url';

export const KDF_ITERATIONS = 150000;
export const ADMIN_PAGE = 'https://fs-office-tv.up.railway.app/admin.html';
export const ADMIN_APP = 'officetv://admin/1';
export const KINDS = ['sos', 'clear', 'drill'];

const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

/** First 16 hex characters of SHA-256 over the public key's X.509 (SubjectPublicKeyInfo) DER bytes. */
export function schoolId(publicDer) {
    return createHash('sha256').update(Buffer.from(publicDer)).digest('hex').slice(0, 16);
}
export const mqttTopic = id => 'officetv/sos/' + id;
export const ntfyTopic = id => 'otvsos' + id;

/** v|kind|id|ts|by|schoolId, UTF-8: what the signature covers. */
export function canonical(m, sid) {
    return [m.v, m.kind, m.id, m.ts, m.by, sid].join('|');
}

/** 1-40 characters, no '|', no control characters (the label is part of the signed text). */
export function validLabel(s) {
    // eslint-disable-next-line no-control-regex
    return typeof s === 'string' && s.length >= 1 && s.length <= 40 && !/[|\u0000-\u001f\u007f]/.test(s) && s.trim() === s;
}

export function randomId() {
    const a = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const r = randomBytes(16);
    let s = '';
    for (let i = 0; i < 16; i++) s += a[r[i] % 36];
    return s;
}

function privateKeyFrom(text) {
    const t = String(text).trim();
    if (t.startsWith('-----BEGIN')) return createPrivateKey(t);
    return createPrivateKey({ key: unb64u(t), format: 'der', type: 'pkcs8' });
}
function publicDerOf(priv) {
    return createPublicKey(priv).export({ format: 'der', type: 'spki' });
}

/** A signed message object (the JSON an admin phone publishes). */
export function signMessage({ kind, by, privateKey, ts = Date.now(), id = randomId() }) {
    if (!KINDS.includes(kind)) throw new Error('kind must be sos, clear or drill');
    if (!validLabel(by)) throw new Error('bad label');
    const priv = typeof privateKey === 'string' ? privateKeyFrom(privateKey) : privateKey;
    const sid = schoolId(publicDerOf(priv));
    const m = { v: 1, kind, id, ts, by };
    const sig = cSign('sha256', Buffer.from(canonical(m, sid), 'utf8'), { key: priv, dsaEncoding: 'der' });
    return Object.assign(m, { sig: b64u(sig) });
}

export function verifyMessage(m, publicB64) {
    const der = unb64u(publicB64);
    const pub = createPublicKey({ key: der, format: 'der', type: 'spki' });
    if (!m || m.v !== 1 || !KINDS.includes(m.kind) || !/^[a-z0-9]{16}$/.test(m.id || '')
        || !Number.isSafeInteger(m.ts) || m.ts <= 0 || !validLabel(m.by) || typeof m.sig !== 'string') return false;
    try {
        return cVerify('sha256', Buffer.from(canonical(m, schoolId(der)), 'utf8'), { key: pub, dsaEncoding: 'der' }, unb64u(m.sig));
    } catch (e) {
        return false;
    }
}

export function deriveKey(pin, salt) {
    return pbkdf2Sync(Buffer.from(String(pin), 'utf8'), Buffer.from(salt), KDF_ITERATIONS, 32, 'sha256');
}
const aad = label => Buffer.from('officetv/admin/v1:' + label, 'utf8');

/** {l, s, i, k} (base64url): plaintext encrypted with the PIN, bound to the label. */
export function encryptAdmin({ label, pin, plaintext, salt = randomBytes(16), iv = randomBytes(12) }) {
    if (!validLabel(label)) throw new Error('bad label');
    if (!/^\d{6,12}$/.test(String(pin))) throw new Error('the PIN must be 6 to 12 digits');
    const c = createCipheriv('aes-256-gcm', deriveKey(pin, salt), Buffer.from(iv));
    c.setAAD(aad(label));
    const ct = Buffer.concat([c.update(Buffer.from(plaintext)), c.final(), c.getAuthTag()]);
    return { l: b64u(Buffer.from(label, 'utf8')), s: b64u(salt), i: b64u(iv), k: b64u(ct) };
}

export function decryptAdmin({ l, s, i, k }, pin) {
    const label = unb64u(l).toString('utf8');
    const ct = unb64u(k);
    const d = createDecipheriv('aes-256-gcm', deriveKey(pin, unb64u(s)), unb64u(i));
    d.setAAD(aad(label));
    d.setAuthTag(ct.subarray(ct.length - 16));
    return { label, plaintext: Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]) };
}

export const adminQuery = b => `l=${b.l}&s=${b.s}&i=${b.i}&k=${b.k}`;
export const adminHttpsLink = b => `${ADMIN_PAGE}#v=1&${adminQuery(b)}`;
export const adminAppLink = b => `${ADMIN_APP}?${adminQuery(b)}`;

export function makeVectors() {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pubDer = publicKey.export({ format: 'der', type: 'spki' });
    const publicB64 = b64u(pubDer);
    const sid = schoolId(pubDer);
    const messages = [
        signMessage({ kind: 'sos', by: 'Principal', privateKey, ts: 1760000000000, id: 'k3j9x0a2m1p4q8r2' }),
        signMessage({ kind: 'drill', by: 'Vice Principal', privateKey, ts: 1760000060000, id: 'd0d0d0d0d0d0d0d0' }),
        signMessage({ kind: 'clear', by: 'Principal', privateKey, ts: 1760000600000, id: 'c1c1c1c1c1c1c1c1' }),
        signMessage({ kind: 'sos', by: 'प्रधानाचार्य', privateKey, ts: 1760000000001, id: 'u1u1u1u1u1u1u1u1' }),
    ];
    const tampered = [
        Object.assign({}, messages[0], { kind: 'clear' }),
        Object.assign({}, messages[0], { ts: messages[0].ts + 1 }),
        Object.assign({}, messages[0], { by: 'Someone' }),
        Object.assign({}, messages[0], { id: 'k3j9x0a2m1p4q8r3' }),
    ];
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const wrongKey = signMessage({ kind: 'sos', by: 'Principal', privateKey: other.privateKey, ts: 1760000000000, id: 'w0w0w0w0w0w0w0w0' });
    const salt = Buffer.from(Array.from({ length: 16 }, (_, n) => n + 1));
    const iv = Buffer.from(Array.from({ length: 12 }, (_, n) => 200 + n));
    // Not a key: arbitrary bytes, so no private key is ever written to the repository.
    const plaintext = Buffer.from('Office TV admin blob test vector, not a key', 'utf8');
    const blob = encryptAdmin({ label: 'Principal', pin: '123456', plaintext, salt, iv });
    return {
        note: 'Generated by tools/sos-keys.mjs vectors. The signing key is a throwaway whose private half was not kept; no build trusts it.',
        publicKey: publicB64,
        schoolId: sid,
        mqttTopic: mqttTopic(sid),
        ntfyTopic: ntfyTopic(sid),
        canonical: canonical(messages[0], sid),
        valid: messages,
        tampered,
        wrongKey,
        kdf: { pin: '123456', salt: b64u(salt), iterations: KDF_ITERATIONS, keyHex: deriveKey('123456', salt).toString('hex') },
        admin: {
            label: 'Principal', pin: '123456', wrongPin: '654321', plaintext: b64u(plaintext),
            blob, httpsLink: adminHttpsLink(blob), appLink: adminAppLink(blob),
        },
    };
}

// ---------------------------------------------------------------- CLI

function args(argv) {
    const o = { _: [] };
    for (let n = 0; n < argv.length; n++) {
        const a = argv[n];
        if (a.startsWith('--')) {
            const k = a.slice(2);
            const v = argv[n + 1];
            if (v === undefined || v.startsWith('--')) o[k] = true;
            else { o[k] = v; n++; }
        } else o._.push(a);
    }
    return o;
}

function need(o, k) {
    if (o[k] === undefined || o[k] === true) throw new Error('missing --' + k);
    return o[k];
}

export async function main(argv) {
    const o = args(argv);
    const cmd = o._[0];
    if (cmd === 'generate') {
        const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
        const pub = publicKey.export({ format: 'der', type: 'spki' });
        const priv = privateKey.export({ format: 'der', type: 'pkcs8' });
        const sid = schoolId(pub);
        console.log('PUBLIC  ' + b64u(pub));
        console.log('PRIVATE ' + b64u(priv));
        console.log('SCHOOL  ' + sid + '  (MQTT ' + mqttTopic(sid) + ', ntfy ' + ntfyTopic(sid) + ')');
        console.error('Put PUBLIC into SosKeys.java. Keep PRIVATE offline: never commit or e-mail it.');
        return 0;
    }
    if (cmd === 'admin-qr') {
        const label = need(o, 'label');
        const pin = String(need(o, 'pin'));
        const priv = privateKeyFrom(privateText(readFileSync(need(o, 'private'), 'utf8')));
        const der = priv.export({ format: 'der', type: 'pkcs8' });
        const blob = encryptAdmin({ label, pin, plaintext: der });
        console.log(o['app-link'] ? adminAppLink(blob) : adminHttpsLink(blob));
        return 0;
    }
    if (cmd === 'sign') {
        const priv = privateKeyFrom(privateText(readFileSync(need(o, 'private'), 'utf8')));
        const m = signMessage({
            kind: need(o, 'kind'), by: o.label && o.label !== true ? o.label : 'Test admin', privateKey: priv,
            ts: o.ts ? Number(o.ts) : Date.now(), id: o.id && o.id !== true ? o.id : randomId(),
        });
        console.log(JSON.stringify(m));
        return 0;
    }
    if (cmd === 'verify') {
        const text = readFileSync(0, 'utf8');
        const ok = verifyMessage(JSON.parse(text), need(o, 'public'));
        console.log(ok ? 'VALID' : 'INVALID');
        return ok ? 0 : 1;
    }
    if (cmd === 'topic') {
        const sid = schoolId(unb64u(need(o, 'public')));
        console.log(JSON.stringify({ schoolId: sid, mqtt: mqttTopic(sid), ntfy: ntfyTopic(sid) }));
        return 0;
    }
    if (cmd === 'vectors') {
        console.log(JSON.stringify(makeVectors(), null, 2));
        return 0;
    }
    console.error('usage: sos-keys.mjs generate | admin-qr --label L --pin P --private FILE [--app-link] | '
        + 'sign --kind sos|clear|drill [--label L] --private FILE [--ts MS] [--id ID] | verify --public B64 < msg.json | '
        + 'topic --public B64 | vectors');
    return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main(process.argv.slice(2)).then(rc => { process.exitCode = rc; }, e => { console.error(e.message); process.exitCode = 1; });
}
