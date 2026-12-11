// A scripted fake Office TV for tests. It speaks the real protocol (tv/otv.js): it decrypts c2t
// commands, checks freshness like the TV does, and publishes encrypted t2c acks. The website uses only
// 'ping' and 'cast'. Transport is injected: publish(topic, envelope, via) where via is the transport the
// command came over ('ntfy' or 'mqtt'; the real TV acks on that transport). Feed it with handle(ntfyEvent)
// for ntfy and handle({event: 'message', message: envelope}, 'mqtt', <broker>) for an MQTT broker. The same
// command over another connection (a second broker, or the website's ntfy copy) is counted in duplicates and
// not answered again; the same id twice over one connection is an error.
//
// Office TV 4.9+ line mode: tv.enableLine({mode}) makes it answer 'queue' (join, beat, leave) like the app, with 10
// personal codes (tv.personalCodes; commands sealed with them are opened with their keys and acked with the same key),
// the line's rules for 'cast start' (ticket), pushes to laptops (dir 't2l', tv.pushes) and tv.endTurn() / missTurn().
// Without enableLine, 'queue' gets the answer an older TV gives.
import * as otv from '../../../tv/otv.js';

export async function createFakeTv({
    code,
    name = 'Fake TV',
    publish,
    silent = false,
    delayMs = 15,
    status = {},
} = {}) {
    const topic = await otv.deriveTopic(code);
    const key = await otv.deriveKey(code);
    const initialStatus = Object.assign({ name, model: 'Fake LPH65', android: '11', appVersion: '2.5', flavor: 'full' }, status);
    const tv = {
        code, topic, key, silent,
        commands: [],      // decrypted c2t messages that passed the checks
        errors: [],        // protocol problems noticed by the fake TV
        acks: [],          // plaintext acks sent
        vias: [],          // transport of each accepted command, in order
        duplicates: 0,     // copies of an accepted command that came over another transport
        seen: new Map(),   // id -> Set of transports it came over
        status: Object.assign({}, initialStatus),
        castAck: null,     // optional override: (args) => {ok, msg, data}
        oncast: null,      // (session) => void, like CastActivity opening the receiver
        oncaststop: null,  // (session) => void
        line: null,        // enableLine(): {mode, entries, presenting, turnMs, counter}
        pushes: [],        // t2l plaintexts sent
        pushVia: 'mqtt',   // the transport pushes go over
        keys: [{ code, key }],
    };
    const NOT_IN_LINE = 'You are no longer in the line. Join again with a code shown on the TV.';
    tv.personalCodes = [];
    if (otv.isShortCode(code)) for (let i = 0; i < 10; i++) tv.personalCodes.push(code + String(10 + i * 7).padStart(2, '0').slice(-2));
    for (const c of tv.personalCodes) tv.keys.push({ code: c, key: await otv.deriveKey(c) });

    /** Line mode like Office TV 4.9 (mode 'line' or 'single'). */
    tv.enableLine = ({ mode = 'line', turnMs = 60000 } = {}) => {
        tv.line = { mode, entries: [], presenting: null, turnMs, counter: 0, walkIn: '' };
        return tv.line;
    };
    const keyOf = c => (tv.keys.find(k => k.code === c) || tv.keys[0]).key;
    /** A push to one laptop, sealed with its personal code (dir t2l). */
    tv.push = async (e, body) => {
        const m = Object.assign({ v: 1, dir: 't2l', id: otv.newId(), ts: Date.now(), ticket: e.ticket }, body);
        const env = await otv.seal(keyOf(e.code), topic, m);
        if (env.length >= otv.MAX_ENVELOPE_BYTES) tv.errors.push('push envelope too big: ' + env.length);
        tv.pushes.push(m);
        await publish(topic, env, tv.pushVia);
    };
    const L = () => tv.line;
    const pos = e => L().entries.indexOf(e) + 1 + (L().walkIn ? 1 : 0);
    const of = () => L().entries.length + (L().walkIn ? 1 : 0);
    const qdata = e => ({ v: 1, mode: 'line', state: e.state, pos: pos(e), of: of(), code: e.code, turnMs: L().turnMs, beatMs: 60000, paused: false });
    const positions = () => {
        for (const e of L().entries) {
            if (e.state === 'waiting' && (e.lastPos !== pos(e) || e.lastOf !== of())) tv.push(e, { q: 'pos', pos: pos(e), of: of() });
            e.lastPos = pos(e);
            e.lastOf = of();
        }
    };
    /** Calls the next person if nobody presents or is called. */
    tv.advance = () => {
        const l = L();
        if (!l || l.presenting || l.walkIn || l.entries.some(e => e.state === 'called' || e.state === 'presenting')) return;
        const next = l.entries.find(e => e.state === 'waiting');
        if (!next) return;
        next.state = 'called';
        tv.push(next, { q: 'turn', ms: l.turnMs });
        positions();
    };
    /** The presenter's turn ended on the TV (Back): the next one is called. */
    tv.endTurn = () => {
        const l = L();
        l.walkIn = '';
        const p = l.entries.find(e => e.state === 'presenting');
        if (p) l.entries.splice(l.entries.indexOf(p), 1);
        l.presenting = null;
        positions();
        tv.advance();
    };
    /** The called person did not come in time: moved to the end of the line (a first miss). */
    tv.missTurn = () => {
        const l = L();
        const c = l.entries.find(e => e.state === 'called');
        if (!c) return;
        c.state = 'waiting';
        l.entries.splice(l.entries.indexOf(c), 1);
        l.entries.push(c);
        positions();
        tv.advance();
    };
    tv.removeFromLine = (ticket, why = 'removed') => {
        const l = L();
        const e = l.entries.find(x => x.ticket === ticket);
        if (!e) return;
        l.entries.splice(l.entries.indexOf(e), 1);
        tv.push(e, { q: 'removed', why });
        positions();
    };

    function queue(a, viaCode) {
        const l = L();
        if (!l) return result(false, 'This TV app does not support that command. Please update Office TV on the TV.');
        if (!/^[a-z0-9]{12,32}$/.test(String(a.ticket || ''))) return result(false, 'Invalid line ticket.');
        if (l.mode === 'single') {
            if (a.action !== 'join') return result(true, 'You were not in the line.');
            if (l.walkIn) return result(false, 'This TV is already showing another laptop.', { queue: { v: 1, mode: 'single', state: 'busy', code: viaCode } });
            return result(true, 'It is your turn.', { queue: { v: 1, mode: 'single', state: 'called', pos: 1, of: 1, code: viaCode }, status: Object.assign({}, tv.status) });
        }
        let e = l.entries.find(x => x.ticket === a.ticket);
        if (a.action === 'leave') {
            if (e) { l.entries.splice(l.entries.indexOf(e), 1); positions(); tv.advance(); }
            return result(true, e ? 'You left the line.' : 'You were not in the line.');
        }
        if (a.action === 'beat') {
            if (!e) return result(false, NOT_IN_LINE);
            e.beats = (e.beats || 0) + 1;
            return result(true, 'You are number ' + pos(e) + ' in line.', { queue: qdata(e) });
        }
        if (a.action !== 'join') return result(false, 'This feature is not available on this TV app version.');
        if (!e) {
            let slot = viaCode === code ? tv.personalCodes.find(c => !l.entries.some(x => x.code === c)) : viaCode;
            const refused = { queue: { v: 1, mode: 'line', state: 'refused' } };
            if (!slot) return result(false, 'The line for ' + tv.status.name + ' is full (10 laptops). Please try again when someone has finished.', refused);
            if (l.entries.some(x => x.code === slot)) return result(false, 'This personal code is already used by another laptop. Use a free code shown on the TV.', refused);
            e = { ticket: a.ticket, code: slot, name: a.name || '', number: ++l.counter, state: 'waiting', mqtt: a.mqtt !== false };
            l.entries.push(e);
            const idle = !l.presenting && !l.walkIn && l.entries.length === 1;
            if (idle) e.state = 'called';
            e.lastPos = pos(e);
            e.lastOf = of();
            positions();
        } else if (a.name) {
            e.name = a.name;
        }
        const msg = e.state === 'called' ? 'It is your turn.' : 'You are number ' + pos(e) + ' in line for ' + tv.status.name + '.';
        return result(true, msg, { queue: qdata(e), status: Object.assign({}, tv.status) });
    }

    /** Line mode: may this 'cast start' present? null = yes, else the refusal. */
    function lineCast(a) {
        const l = L();
        if (!l || l.mode !== 'line') return null;
        const e = l.entries.find(x => x.ticket === a.ticket);
        if (e && e.state === 'called') {
            e.state = 'presenting';
            l.presenting = e;
            return null;
        }
        if (e && e.state === 'presenting') return null;
        if (e) return result(false, 'You are number ' + pos(e) + ' in line for ' + tv.status.name + '. Please wait for your turn.', { queue: qdata(e) });
        if (!l.presenting && !l.walkIn && !l.entries.length) {
            l.walkIn = a.session;
            return null;
        }
        return result(false, 'Someone is presenting on ' + tv.status.name + '. Please wait until the TV is free, then share again.');
    }

    /** Forget everything received and restore the initial status (between tests). */
    tv.reset = () => {
        tv.commands.length = 0;
        tv.errors.length = 0;
        tv.acks.length = 0;
        tv.vias.length = 0;
        tv.duplicates = 0;
        tv.silent = silent;
        tv.castAck = null;
        tv.oncast = null;
        tv.oncaststop = null;
        tv.line = null;
        tv.pushes.length = 0;
        tv.pushVia = 'mqtt';
        tv.status = Object.assign({}, initialStatus);
    };

    const result = (ok, msg, data) => ({ ok, msg, data: data || {} });

    function run(m, viaCode) {
        const a = m.args && typeof m.args === 'object' ? m.args : {};
        switch (m.cmd) {
            case 'queue': return queue(a, viaCode);
            case 'ping': return result(true, 'The TV is online.', Object.assign({}, tv.status));
            case 'cast':
                if (a.action === 'stop') {
                    if (typeof tv.oncaststop === 'function') tv.oncaststop(a.session);
                    return result(true, 'Screen sharing stopped on the TV.');
                }
                if (!/^[a-z0-9]{12,32}$/.test(String(a.session || ''))) return result(false, 'Invalid screen sharing session.');
                { const refused = lineCast(a); if (refused) return refused; }
                if (typeof tv.castAck === 'function') return tv.castAck(a);
                if (typeof tv.oncast === 'function') tv.oncast(a.session);
                return result(true, 'The TV is ready to show your screen.');
            default: return result(false, 'This TV app does not support that command. Please update Office TV on the TV.');
        }
    }

    /**
     * Feed every relay event of the topic here (ntfy JSON event objects); via = the transport it came over,
     * source = the connection (e.g. which broker; like the real TV, one copy per broker is normal).
     */
    tv.handle = async (ev, via = 'ntfy', source = via) => {
        if (!ev || ev.event !== 'message' || typeof ev.message !== 'string') return;
        if (!ev.message.startsWith('otv1.')) return;
        let m = null;
        let viaCode = code;
        for (const k of tv.keys) {
            m = await otv.open(k.key, topic, ev.message);
            if (m) { viaCode = k.code; break; }
        }
        if (!m || m.dir !== 'c2t') return;
        const t = typeof ev.time === 'number' ? ev.time : Date.now() / 1000;
        if (Math.abs(m.ts / 1000 - t) > 300) {
            tv.errors.push('stale command ' + m.id);
            return;
        }
        if (m.v !== 1 || typeof m.id !== 'string' || m.id.length < 10) {
            tv.errors.push('bad id ' + m.id);
            return;
        }
        const seen = tv.seen.get(m.id);
        if (seen) {
            if (seen.has(source)) tv.errors.push('repeated id ' + m.id + ' over ' + source);
            else tv.duplicates++;
            seen.add(source);
            return;
        }
        tv.seen.set(m.id, new Set([source]));
        tv.commands.push(m);
        tv.vias.push(via);
        if (tv.silent) return;
        m.viaCode = viaCode;
        const reply = run(m, viaCode);
        await new Promise(r => setTimeout(r, delayMs));
        const ack = Object.assign({ v: 1, dir: 't2c', id: otv.newId(), re: m.id, ts: Date.now() }, reply, { part: 0, parts: 1 });
        const env = await otv.seal(keyOf(viaCode), topic, ack);
        if (env.length >= otv.MAX_ENVELOPE_BYTES) tv.errors.push('ack envelope too big: ' + env.length);
        tv.acks.push(ack);
        await publish(topic, env, via);
    };

    /** Commands received so far with a given cmd. */
    tv.received = cmd => tv.commands.filter(c => c.cmd === cmd);
    return tv;
}
