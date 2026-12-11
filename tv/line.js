// Office TV 4.9+ "Many laptops (line of up to 10)": the laptop's side of the line (tv-app/PROTOCOL.md section 11).
// Plain ES module for browsers and Node 22. It is bundled into the TV app with the other tv/*.js files, so it keeps to
// what WebView 72 understands (no ?., ??, ||=, replaceAll).
//
//   const lc = new LineClient({ link, ticket, name, onchange, onturn, onremoved });
//   const r = await lc.join();   // {mode: 'old' | 'single' | 'line', state: 'called' | 'presenting' | 'waiting', link}
//
// join() sends 'queue' {action: 'join'} first. A TV without the line (Office TV 4.8 and older answer "not available";
// older test TVs anything without data.queue) or no answer at all: mode 'old', and the page uses the old 'cast start'.
// A refusal (line full, code used by another laptop, TV busy in one-laptop mode) rejects with err.code 'tv' and the
// TV's message. Otherwise r.link is the link to share on: the personal code's (a TV-code join in line mode gets one
// from the TV, data.queue.code). While waiting, the page holds no WebRTC connection: it listens for the TV's pushes
// (dir 't2l', sealed with its personal code: 'pos', 'turn', 'removed') and sends beats over MQTT only; its link uses
// the MQTT brokers only, unless no broker connects within 3 s (then ntfy too). onturn() fires once per call: the page
// starts sharing with the stream it picked when it joined (CastSender.start(stream, {ticket})).
import { TvLink, isSlotCode, newId } from './otv.js?v=4';

export const JOIN_TIMEOUT_MS = 4000;
/** A waiting page uses ntfy too only if no MQTT broker connected within this time. */
export const WAIT_MQTT_MS = 3000;
export const BEAT_MS = 60000;
export const BEAT_NEAR_MS = 30000;
const FRESH_S = 300;

/** A new ticket: 16 random base-36 characters (the page keeps it for the tab). */
export function newTicket() {
    return newId(16);
}

/** Up to 40 characters, no control characters, single spaces (the TV cleans it again). */
export function cleanPersonName(name) {
    return String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, 40).trim();
}

export class LineClient {
    constructor({
        link, code, relay, ticket, name = '', linkOptions = {}, joinTimeoutMs = JOIN_TIMEOUT_MS, waitMqttMs = WAIT_MQTT_MS,
        beatMs = 0, onchange = null, onturn = null, onremoved = null,
    } = {}) {
        this.link = link || null;
        this.code = link ? link.code : code;
        this.relay = link ? link.relay : relay;
        this.ticket = /^[a-z0-9]{12,32}$/.test(String(ticket || '')) ? ticket : newTicket();
        this.name = cleanPersonName(name);
        this.state = 'idle';     // joining | waiting | called | presenting | left | removed | old
        this.mode = '';          // old | single | line
        this.queue = null;       // the TV's data.queue
        this.status = null;      // the TV's status object
        this.personal = '';      // the personal code this laptop holds (line mode)
        this.pos = 0;
        this.of = 0;
        this.turnMs = 0;
        this.turnAt = 0;         // Date.now() when the turn window closes (approximate)
        this.why = '';           // 'removed': skipped | removed | new-meeting | expired
        this.beats = 0;
        this.onchange = onchange;
        this.onturn = onturn;
        this.onremoved = onremoved;
        this._linkOptions = linkOptions || {};
        this._joinTimeoutMs = joinTimeoutMs;
        this._waitMqttMs = waitMqttMs;
        this._beatMs = beatMs;
        this._beatTimer = null;
        this._unlisten = null;
        this._seen = [];
        this._closed = false;
    }

    _emit() {
        if (typeof this.onchange === 'function') {
            try { this.onchange(this); } catch (e) { /* UI errors must not break the line */ }
        }
    }

    _newLink(code, transports) {
        return new TvLink(Object.assign({}, this._linkOptions, { code, relay: this.relay, transports }));
    }

    _args(action) {
        const a = { action, ticket: this.ticket };
        if (action === 'join') {
            a.mqtt = true;
            if (this.name) a.name = this.name;
        }
        return a;
    }

    async join() {
        this.state = 'joining';
        this._emit();
        const link0 = this.link || this._newLink(this.code, 'auto');
        this.link = link0;
        let a;
        try {
            a = await link0.send('queue', this._args('join'), { timeoutMs: this._joinTimeoutMs });
        } catch (e) {
            if (e && e.code === 'timeout') {
                // No answer in time: the old 'cast start' tells (an older TV, or no TV with this code).
                this.state = 'old';
                this.mode = 'old';
                return { mode: 'old', state: 'called', link: link0, timeout: true };
            }
            throw e;
        }
        const data = a && a.data && typeof a.data === 'object' ? a.data : {};
        const q = data.queue && typeof data.queue === 'object' ? data.queue : null;
        if (!q) {
            this.state = 'old';
            this.mode = 'old';
            return { mode: 'old', state: 'called', link: link0 };
        }
        this.status = data.status && typeof data.status === 'object' ? data.status : null;
        if (!a.ok) {
            this.state = 'left';
            const err = new Error(a.msg || 'The TV refused.');
            err.code = 'tv';
            err.queue = q;
            throw err;
        }
        this.mode = q.mode === 'single' ? 'single' : 'line';
        this._takeQueue(q);
        this.personal = this.mode === 'line' && isSlotCode(String(q.code || '')) ? q.code : '';
        if (this.mode === 'single' || q.state !== 'waiting') {
            if (this.personal && this.personal !== link0.code) {
                this.link = this._newLink(this.personal, 'auto');
                this.link.ready(8000).catch(() => {}); // opens it (its pushes; the share uses it next)
                retire(link0);
            }
            this.state = q.state === 'presenting' ? 'presenting' : 'called';
            if (this.mode === 'line') this._listen();
            this._emit();
            return { mode: this.mode, state: this.state, link: this.link };
        }
        this.link = await this._waitingLink(link0);
        if (this.state !== 'joining') return { mode: this.mode, state: this.state, link: this.link };
        this.state = 'waiting';
        this._listen();
        this._armBeat();
        this._emit();
        return { mode: this.mode, state: 'waiting', link: this.link };
    }

    /** MQTT only while waiting (no ntfy stream per waiting laptop), unless no broker connects in time. */
    async _waitingLink(link0) {
        const code = this.personal || link0.code;
        const l = this._newLink(code, 'mqtt');
        let ok = false;
        try { ok = await l.ready(this._waitMqttMs); } catch (e) { ok = false; }
        if (ok && l.transport && l.transport.mqttCount > 0) {
            retire(link0);
            return l;
        }
        l.close();
        if (code === link0.code) return link0;
        retire(link0);
        const auto = this._newLink(code, 'auto');
        try { await auto.ready(5000); } catch (e) { /* it keeps trying */ }
        return auto;
    }

    _takeQueue(q) {
        this.queue = q;
        if (typeof q.pos === 'number') this.pos = q.pos;
        if (typeof q.of === 'number') this.of = q.of;
        if (typeof q.turnMs === 'number') this.turnMs = q.turnMs;
        if (q.state === 'called' && typeof q.left === 'number') this.turnAt = Date.now() + q.left;
    }

    _listen() {
        if (this._unlisten) this._unlisten();
        this._unlisten = this.link.listen((m, meta) => this._onPush(m, meta));
    }

    _onPush(m, meta) {
        if (this._closed || !m || m.dir !== 't2l' || m.ticket !== this.ticket || typeof m.ts !== 'number') return;
        const now = meta && typeof meta.time === 'number' ? meta.time : Date.now() / 1000;
        if (Math.abs(m.ts / 1000 - now) > FRESH_S) return;
        if (typeof m.id === 'string') {
            if (this._seen.indexOf(m.id) >= 0) return;
            this._seen.push(m.id);
            if (this._seen.length > 256) this._seen.shift();
        }
        if (m.q === 'pos') {
            if (typeof m.pos === 'number') this.pos = m.pos;
            if (typeof m.of === 'number') this.of = m.of;
            // Called but the turn went by (missed): back to waiting at the new place.
            if (this.state === 'called') this.state = 'waiting';
            if (this.state === 'waiting') this._armBeat();
            this._emit();
        } else if (m.q === 'turn') {
            if (typeof m.ms === 'number') this.turnAt = Date.now() + m.ms;
            if (this.state === 'waiting') this._turn();
            else this._emit();
        } else if (m.q === 'removed') {
            this._removed(typeof m.why === 'string' ? m.why : 'removed');
        }
    }

    _turn() {
        this.state = 'called';
        this._stopBeat();
        this._emit();
        if (typeof this.onturn === 'function') {
            try { this.onturn(this); } catch (e) { /* UI errors must not break the line */ }
        }
    }

    _removed(why) {
        if (this.state === 'removed' || this.state === 'left') return;
        this.state = 'removed';
        this.why = why;
        this._stop();
        this._emit();
        if (typeof this.onremoved === 'function') {
            try { this.onremoved(why); } catch (e) { /* ignore */ }
        }
    }

    // --- beats: MQTT only (no ntfy quota), every 60 s, every 30 s for the first two places ---

    _beatEvery() {
        if (this._beatMs > 0) return this._beatMs;
        return this.pos > 0 && this.pos <= 2 ? BEAT_NEAR_MS : BEAT_MS;
    }

    _armBeat() {
        clearTimeout(this._beatTimer);
        if (this._closed || this.state !== 'waiting') return;
        this._beatTimer = setTimeout(() => this._beat(), this._beatEvery());
    }

    _stopBeat() {
        clearTimeout(this._beatTimer);
        this._beatTimer = null;
    }

    _beat() {
        if (this._closed || this.state !== 'waiting') return;
        this.beats++;
        this.link.send('queue', this._args('beat'), { via: 'mqtt-only', timeoutMs: 10000 }).then(a => {
            if (this._closed || this.state !== 'waiting') return;
            const q = a && a.data && a.data.queue;
            if (!a.ok) {
                this._removed('removed');
                return;
            }
            if (q && typeof q === 'object') {
                this._takeQueue(q);
                if (q.state === 'called') { this._turn(); return; } // the turn push was lost
                this._emit();
            }
        }, () => { /* no broker right now, or no answer: the next beat */ });
        this._armBeat();
    }

    // --- the page ---

    /** A new name (the TV shows it instead of "Laptop N"): the same join again, which only updates it. */
    rename(name) {
        this.name = cleanPersonName(name);
        if (this.state !== 'waiting' && this.state !== 'called') return Promise.resolve(false);
        return this.link.send('queue', this._args('join'), { timeoutMs: 8000 }).then(a => !!(a && a.ok), () => false);
    }

    /** The page started sharing (its turn): no beats any more; pushes still reach it ('removed'). */
    presenting() {
        this.state = 'presenting';
        this._stopBeat();
        this._emit();
    }

    /** Leave the line (the Leave line button, the page closing). The TV gives the code to someone else. */
    leave() {
        const was = this.state;
        this._stop();
        if (was === 'left' || was === 'removed' || was === 'old' || was === 'idle' || !this.link) return Promise.resolve(false);
        this.state = 'left';
        return this.link.send('queue', this._args('leave'), { timeoutMs: 5000 }).then(() => true, () => false);
    }

    _stop() {
        this._closed = true;
        this._stopBeat();
        if (this._unlisten) this._unlisten();
        this._unlisten = null;
    }

    /** Stops listening (the page ends the session); the link is the caller's. */
    close() {
        this._stop();
    }
}

/** Closes a link once nothing waits on it (TvLink.suspend refuses while a command is pending). */
function retire(link) {
    let tries = 0;
    const attempt = () => {
        let idle = false;
        try { idle = link.suspend(); } catch (e) { idle = true; }
        if (idle || ++tries > 40) {
            try { link.close(); } catch (e) { /* ignore */ }
            return;
        }
        setTimeout(attempt, 250);
    };
    setTimeout(attempt, 0);
}
