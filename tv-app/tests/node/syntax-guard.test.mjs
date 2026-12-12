// The website files the TV app bundles (build.gradle copyReceiverAssets: every tv/*.js and receive.html) run in the
// TV's own WebView, which may be as old as version 72 (Android 5-9 TVs) or 83. This guard fails on syntax and built-ins
// those engines do not have: ?. ?? ||= &&= ??=, #private fields, numeric separators, static blocks, replaceAll,
// matchAll, Promise.allSettled / any, .at(), Object.hasOwn, structuredClone, findLast. It scans the code with comments,
// strings, template text and regular expressions removed, and, when the acorn parser is installed (NODE_PATH,
// /opt/node-tools), also parses every file as ES2020 and rejects ?. and ?? in the syntax tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(HERE, '../../../tv');

/** The files copyReceiverAssets bundles: *.js and receive.html (its inline scripts). */
export function bundledSources() {
    const out = [];
    for (const f of readdirSync(SITE).sort()) {
        if (f.endsWith('.js')) out.push({ name: f, code: readFileSync(join(SITE, f), 'utf8') });
    }
    const html = readFileSync(join(SITE, 'receive.html'), 'utf8');
    const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
    let m;
    let i = 0;
    while ((m = re.exec(html))) out.push({ name: 'receive.html#script' + (i++), code: m[1] });
    return out;
}

const REGEX_BEFORE = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
const REGEX_KEYWORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

/** The code with comments, string and template text and regex literals blanked out (lengths kept). */
export function stripCode(src) {
    let out = '';
    let i = 0;
    let last = '';      // last significant character
    let lastWord = '';  // last identifier
    const stack = [];   // template literal nesting: brace depth per open ${
    let depth = 0;
    const n = src.length;
    const blank = s => s.replace(/[^\n]/g, ' ');
    while (i < n) {
        const c = src[i];
        const d = src[i + 1];
        if (c === '/' && d === '/') {
            const e = src.indexOf('\n', i);
            const end = e < 0 ? n : e;
            out += blank(src.slice(i, end));
            i = end;
            continue;
        }
        if (c === '/' && d === '*') {
            const e = src.indexOf('*/', i + 2);
            const end = e < 0 ? n : e + 2;
            out += blank(src.slice(i, end));
            i = end;
            continue;
        }
        if (c === '"' || c === "'") {
            let j = i + 1;
            while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
            out += c + blank(src.slice(i + 1, j)) + c;
            i = j + 1;
            last = 'a';
            lastWord = '';
            continue;
        }
        if (c === '`' || (c === '}' && stack.length && stack[stack.length - 1] === depth)) {
            // Template text up to the closing ` or the next ${.
            if (c === '}') stack.pop();
            let j = i + 1;
            while (j < n && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
            out += c + blank(src.slice(i + 1, j));
            if (src[j] === '$') {
                out += '${';
                stack.push(depth);
                i = j + 2;
                last = '{';
            } else {
                out += '`';
                i = j + 1;
                last = 'a';
            }
            lastWord = '';
            continue;
        }
        if (c === '/' && (REGEX_BEFORE.has(last) || REGEX_KEYWORDS.has(lastWord))) {
            let j = i + 1;
            let cls = false;
            while (j < n && src[j] !== '\n') {
                if (src[j] === '\\') { j += 2; continue; }
                if (src[j] === '[') cls = true;
                else if (src[j] === ']') cls = false;
                else if (src[j] === '/' && !cls) break;
                j++;
            }
            j++;
            while (j < n && /[a-z]/.test(src[j])) j++;
            out += '/' + blank(src.slice(i + 1, j - 1)) + ' ';
            i = j;
            last = 'a';
            lastWord = '';
            continue;
        }
        if (c === '{') depth++;
        if (c === '}') depth--;
        if (/[A-Za-z0-9_$]/.test(c)) {
            let j = i;
            while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
            lastWord = src.slice(i, j);
            out += lastWord;
            last = 'a';
            i = j;
            continue;
        }
        if (!/\s/.test(c)) {
            last = c;
            lastWord = '';
        }
        out += c;
        i++;
    }
    return out;
}

const FORBIDDEN = [
    [/\?\.(?!\d)/, 'optional chaining ?. (Chrome 80)'],
    [/\?\?/, 'nullish coalescing ?? (Chrome 80)'],
    [/\|\|=|&&=/, 'logical assignment (Chrome 85)'],
    [/(^|[^A-Za-z0-9_$.])#[A-Za-z_$]/, 'private class members # (Chrome 74/84)'],
    [/\b\d+_\d/, 'numeric separators (Chrome 75)'],
    [/\bstatic\s*\{/, 'class static blocks (Chrome 94)'],
    [/\.replaceAll\s*\(/, 'String.replaceAll (Chrome 85)'],
    [/\.matchAll\s*\(/, 'String.matchAll (Chrome 73)'],
    [/Promise\.(allSettled|any)\b/, 'Promise.allSettled / any (Chrome 76 / 85)'],
    [/\.at\s*\(/, '.at() (Chrome 92)'],
    [/Object\.hasOwn\b/, 'Object.hasOwn (Chrome 93)'],
    [/\bstructuredClone\b/, 'structuredClone (Chrome 98)'],
    [/\.findLast(Index)?\s*\(/, 'findLast (Chrome 97)'],
    [/\bWeakRef\b|\bFinalizationRegistry\b/, 'WeakRef (Chrome 84)'],
];

/** Problems of one source: [{line, what, text}]. */
export function oldEngineProblems(src) {
    const code = stripCode(src);
    const lines = code.split('\n');
    const raw = src.split('\n');
    const out = [];
    lines.forEach((l, k) => {
        for (const [re, what] of FORBIDDEN) if (re.test(l)) out.push({ line: k + 1, what, text: (raw[k] || '').trim().slice(0, 120) });
    });
    return out;
}

function findAcorn() {
    const req = createRequire(import.meta.url);
    const paths = (process.env.NODE_PATH || '').split(':').filter(Boolean).concat(['/opt/node-tools/node_modules']);
    for (const p of paths) {
        try {
            if (existsSync(join(p, 'acorn'))) return req(req.resolve('acorn', { paths: [p] }));
        } catch (e) { /* not there */ }
    }
    return null;
}

test('the guard itself: finds what old WebViews cannot run, ignores it in comments, strings and regexes', () => {
    const bad = ['a?.b', 'a ?? b', 'x ||= 1', 'y &&= 2', 'class A { #x = 1 }', 'n = 1_000', "s.replaceAll('a', 'b')",
        'list.at(-1)', 'Promise.allSettled([])', 'Object.hasOwn(o, k)', 'structuredClone(o)', 'l.findLast(f)', 's.matchAll(/a/g)'];
    for (const b of bad) assert.ok(oldEngineProblems(b).length > 0, b);
    const fine = ['// a?.b ?? c', "const s = 'a?.b ?? c ||= d';", 'const r = /a??b|#x/g;', 'const t = `x?.y ${a + 1} ??`;',
        'x = a ? .5 : 1', 'const c = a ? b : c;', "location.hash.indexOf('#pair=')", 'y = a / b / c ?.5:1', 'const n = 1e3;'];
    for (const f of fine) assert.deepEqual(oldEngineProblems(f), [], f);
});

test('every bundled website file (tv/*.js, receive.html) runs on WebView 72', () => {
    const files = bundledSources();
    assert.ok(files.some(f => f.name === 'receive.js') && files.some(f => f.name === 'cast.js') && files.some(f => f.name === 'line.js')
        && files.some(f => f.name === 'otv.js') && files.some(f => f.name === 'relay.js') && files.some(f => f.name === 'mqtt.js'));
    const problems = [];
    for (const f of files) for (const p of oldEngineProblems(f.code)) problems.push(f.name + ':' + p.line + ' ' + p.what + ': ' + p.text);
    assert.deepEqual(problems, []);
});

/** ES2020 syntax nodes WebView 72 lacks (import.meta, Chrome 64, is fine): ?. and ??. */
function newerNodes(node, out) {
    if (!node || typeof node.type !== 'string') return out;
    if (node.type === 'ChainExpression') out.push('?. at ' + node.start);
    if (node.type === 'LogicalExpression' && node.operator === '??') out.push('?? at ' + node.start);
    for (const k of Object.keys(node)) {
        const v = node[k];
        if (Array.isArray(v)) v.forEach(x => newerNodes(x, out));
        else if (v && typeof v === 'object' && typeof v.type === 'string') newerNodes(v, out);
    }
    return out;
}

test('every bundled file parses as ES2020 without ?. and ?? (acorn, when installed)', t => {
    const acorn = findAcorn();
    if (!acorn) {
        t.skip('acorn not installed (set NODE_PATH); the token scan above still ran');
        return;
    }
    const errors = [];
    for (const f of bundledSources()) {
        try {
            // ES2020 for import.meta (Chrome 64); ES2021+ (||=, numeric separators, class fields) is rejected by the parser.
            const ast = acorn.parse(f.code, { ecmaVersion: 2020, sourceType: f.name.endsWith('.js') ? 'module' : 'script' });
            for (const p of newerNodes(ast, [])) errors.push(f.name + ': ' + p);
        } catch (e) {
            errors.push(f.name + ': ' + e.message);
        }
    }
    assert.deepEqual(errors, []);
});
