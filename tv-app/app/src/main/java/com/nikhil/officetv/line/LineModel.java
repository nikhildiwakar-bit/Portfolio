package com.nikhil.officetv.line;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;
import java.util.Random;

/**
 * The line of laptops in "Many laptops" mode (Office TV 4.9+, PROTOCOL.md section 11). Pure Java (no Android), with an
 * injected clock, so it is tested on a plain JVM (tests/jvm/line/LineModelTest.java). Not thread-safe: QueueManager
 * touches it under one lock.
 *
 * <p>The TV shows {@link #SIZE} personal codes at once: the TV code plus a 2-digit suffix that is unique on this TV
 * ("4821-37"). Each code is a slot. The first join on a free slot binds it to that laptop's ticket (another ticket on
 * that code is refused); codes are single-use: when the person leaves the line (turn over, removed, left, expired) the
 * slot gets a new suffix. People are ordered by when they join. The head of the line is the one presenting or called;
 * when a turn ends the next one is called automatically (unless the line is paused, the screen is off or the TV is busy)
 * and has {@link #turnMs} to start sharing. A first missed turn moves that person to the end of the line, a second one
 * removes them. Laptops that joined with MQTT send beats; without one for {@link #AWAY_MS} they show as away, and are
 * dropped {@link #DROP_MS} later. The whole line expires after {@link #IDLE_EXPIRE_MS} with nothing live and no
 * activity.
 *
 * <p>Changes that a laptop must hear about are queued as {@link Push}es ("pos", "turn", "removed"); the caller drains
 * them with {@link #drain} and sends them sealed with each person's key.
 */
public final class LineModel {
    /** Wall-clock milliseconds (System.currentTimeMillis in the app; a fake clock in tests). */
    public interface Clock {
        long now();
    }

    public static final int SIZE = 10;
    public static final long DEFAULT_TURN_MS = 60000;
    /** The turn windows the TV setting offers. */
    public static final long[] TURN_CHOICES = {30000, 60000, 120000};
    /** A called laptop hears "turn" again this often while its window is open. */
    public static final long TURN_REPEAT_MS = 10000;
    /** Beats: every 60 s, every 30 s for the first two places. */
    public static final long BEAT_MS = 60000;
    public static final long BEAT_NEAR_MS = 30000;
    public static final long AWAY_MS = 180000;
    public static final long DROP_MS = 15 * 60000L;
    public static final long IDLE_EXPIRE_MS = 30 * 60000L;
    /** A saved line is restored after a crash or power cut only if it is younger than this. */
    public static final long RESTORE_MAX_MS = 15 * 60000L;
    /** After the presenter's own laptop ended the share, the seat is kept this long ("Share again with sound"). */
    public static final long RESHARE_GRACE_MS = 3000;
    public static final int NAME_MAX = 40;
    /** Recently used suffixes are not handed out again for a while (single-use codes). */
    private static final int RETIRED_MAX = 40;

    public enum State { WAITING, CALLED, PRESENTING, ENDING }

    /** What admit() says about a "cast start". */
    public enum Admit { PRESENT, WAIT, BUSY }

    /** One person in the line. */
    public static final class Entry {
        public final String ticket;
        public final int number;
        public String name;
        public int slot;
        public String code;
        public State state = State.WAITING;
        public boolean mqtt;
        public long joinedAt, lastBeat, calledAt, endedAt, startedAt, lastTurnPush;
        public int misses;
        public String session = "";
        int lastPos = -1, lastOf = -1;

        Entry(String ticket, int number) {
            this.ticket = ticket;
            this.number = number;
        }

        /** The name the TV shows: the laptop's name, or "Laptop N". */
        public String label() {
            return name == null || name.isEmpty() ? "Laptop " + number : name;
        }
    }

    /** A message for one laptop: kind "pos", "turn" or "removed" (why). Sealed with code's key by the caller. */
    public static final class Push {
        public final String ticket, code, kind, why;
        public final int pos, of;
        public final long ms;
        /** "turn": the first one of this call (it may also go over ntfy). */
        public final boolean first;
        /** The laptop joined with MQTT (false: it can only hear ntfy). */
        public final boolean mqtt;

        Push(Entry e, String kind, String why, int pos, int of, long ms, boolean first) {
            this.ticket = e.ticket;
            this.code = e.code;
            this.kind = kind;
            this.why = why;
            this.pos = pos;
            this.of = of;
            this.ms = ms;
            this.first = first;
            this.mqtt = e.mqtt;
        }

        /** The plaintext of the t2l message (without v, dir, id and ts, which the sender adds). */
        public JSONObject body() {
            JSONObject o = new JSONObject();
            try {
                o.put("ticket", ticket);
                o.put("q", kind);
                if ("pos".equals(kind)) {
                    o.put("pos", pos);
                    o.put("of", of);
                } else if ("turn".equals(kind)) {
                    o.put("ms", ms);
                } else {
                    o.put("why", why);
                }
            } catch (JSONException ignored) {
            }
            return o;
        }
    }

    /** Result of {@link #join}. */
    public static final class Join {
        public final String status; // "ok", "full", "taken"
        public final Entry entry;

        Join(String status, Entry entry) {
            this.status = status;
            this.entry = entry;
        }
    }

    private final Clock clock;
    private final Random rng;
    private String tvCode = "";
    private final String[] suffix = new String[SIZE];
    private final Entry[] bound = new Entry[SIZE];
    private final List<Entry> line = new ArrayList<>();
    private final LinkedList<String> retired = new LinkedList<>();
    private final List<Push> out = new ArrayList<>();
    private boolean paused;
    private long turnMs = DEFAULT_TURN_MS;
    private int counter;
    /** A laptop without a ticket (an older website on the TV code) presenting: its session, or "". */
    private String walkIn = "";
    /** Something not in the line is live (a walk-in or a phone): it counts as place 1. */
    private boolean external;
    private long lastActivity;
    /** "Call now": this ticket is called next, even while paused. */
    private String callNext = "";

    public LineModel(Clock clock, Random rng) {
        this.clock = clock;
        this.rng = rng;
        lastActivity = clock.now();
    }

    // ---------------------------------------------------------------- codes

    /** A new TV code: every slot gets a new suffix and the line is emptied (without pushes; see {@link #clear}). */
    public void reset(String tvCode) {
        this.tvCode = tvCode == null ? "" : tvCode;
        line.clear();
        retired.clear();
        out.clear();
        walkIn = "";
        callNext = "";
        counter = 0;
        for (int i = 0; i < SIZE; i++) {
            bound[i] = null;
            suffix[i] = null;
        }
        for (int i = 0; i < SIZE; i++) suffix[i] = freshSuffix();
        lastActivity = clock.now();
    }

    public String tvCode() {
        return tvCode;
    }

    /** The personal code of a slot ("482137"). */
    public String code(int slot) {
        return tvCode + suffix[slot];
    }

    /** All personal codes, by slot. */
    public String[] codes() {
        String[] c = new String[SIZE];
        for (int i = 0; i < SIZE; i++) c[i] = suffix[i] == null ? null : code(i);
        return c;
    }

    /** The slot of a personal code of this TV, or -1. */
    public int slotOf(String code) {
        for (int i = 0; i < SIZE; i++) if (suffix[i] != null && code(i).equals(code)) return i;
        return -1;
    }

    /** True while the slot is bound to a person in the line. */
    public boolean used(int slot) {
        return bound[slot] != null;
    }

    /** The slot gets a new code ("OK on a free code gives it a new code"); only for a free slot. */
    public boolean renewSlot(int slot) {
        if (slot < 0 || slot >= SIZE || bound[slot] != null) return false;
        retire(suffix[slot]);
        suffix[slot] = freshSuffix();
        return true;
    }

    private String freshSuffix() {
        for (int tries = 0; tries < 1000; tries++) {
            int n = rng.nextInt(100);
            String s = (n < 10 ? "0" : "") + n;
            if (inUse(s) || retired.contains(s)) continue;
            return s;
        }
        for (int n = 0; n < 100; n++) { // every suffix was used lately: the oldest retired one
            String s = (n < 10 ? "0" : "") + n;
            if (!inUse(s)) return s;
        }
        throw new IllegalStateException("no suffix");
    }

    private boolean inUse(String s) {
        for (String x : suffix) if (s.equals(x)) return true;
        return false;
    }

    private void retire(String s) {
        if (s == null) return;
        retired.add(s);
        while (retired.size() > RETIRED_MAX) retired.removeFirst();
    }

    // ---------------------------------------------------------------- settings and state

    public long turnMs() {
        return turnMs;
    }

    /** 30, 60 or 120 s; anything else becomes 60 s. */
    public void setTurnMs(long ms) {
        boolean ok = false;
        for (long c : TURN_CHOICES) ok |= c == ms;
        turnMs = ok ? ms : DEFAULT_TURN_MS;
    }

    public boolean paused() {
        return paused;
    }

    public List<Entry> entries() {
        return new ArrayList<>(line);
    }

    public int size() {
        return line.size();
    }

    public boolean isEmpty() {
        return line.isEmpty();
    }

    public Entry find(String ticket) {
        if (ticket == null || ticket.isEmpty()) return null;
        for (Entry e : line) if (e.ticket.equals(ticket)) return e;
        return null;
    }

    /** The one being called (turn window open), or null. */
    public Entry called() {
        for (Entry e : line) if (e.state == State.CALLED) return e;
        return null;
    }

    /** The one presenting (or whose share just ended, within the re-share grace), or null. */
    public Entry presenter() {
        for (Entry e : line) if (e.state == State.PRESENTING || e.state == State.ENDING) return e;
        return null;
    }

    public String walkIn() {
        return walkIn;
    }

    public long lastActivity() {
        return lastActivity;
    }

    /** Place in the line (1 = presenting or called), counting a walk-in or phone that is live as place 1. */
    public int pos(Entry e) {
        int i = line.indexOf(e);
        return i < 0 ? 0 : i + 1 + (external ? 1 : 0);
    }

    public int of() {
        return line.size() + (external ? 1 : 0);
    }

    /** Waiting this long without a beat (only laptops with MQTT beat). */
    public boolean away(Entry e) {
        return e.mqtt && e.state == State.WAITING && clock.now() - e.lastBeat > AWAY_MS;
    }

    /** Milliseconds left of a called person's turn window (0 if not called). */
    public long turnLeft(Entry e) {
        if (e == null || e.state != State.CALLED) return 0;
        return Math.max(0, e.calledAt + turnMs - clock.now());
    }

    // ---------------------------------------------------------------- laptops

    /**
     * A laptop joins. slot: the personal code it used (-1 = the TV code: it gets the first free one). The same ticket
     * again only updates the name and the beat. Call {@link #tick} next: a free TV calls the first person at once.
     */
    public Join join(int slot, String ticket, String name, boolean mqtt) {
        long now = clock.now();
        Entry e = find(ticket);
        if (e != null) {
            if (slot >= 0 && slot != e.slot) return new Join("taken", null);
            String n = cleanName(name);
            if (n != null) e.name = n;
            e.lastBeat = now;
            e.mqtt = mqtt;
            lastActivity = now;
            return new Join("ok", e);
        }
        if (slot >= SIZE) return new Join("taken", null);
        if (slot < 0) {
            for (int i = 0; i < SIZE && slot < 0; i++) if (bound[i] == null) slot = i;
            if (slot < 0) return new Join("full", null);
        } else if (bound[slot] != null) {
            return new Join(line.size() >= SIZE ? "full" : "taken", null);
        }
        e = new Entry(ticket, ++counter);
        String n = cleanName(name);
        e.name = n == null ? "" : n;
        e.slot = slot;
        e.code = code(slot);
        e.mqtt = mqtt;
        e.joinedAt = now;
        e.lastBeat = now;
        bound[slot] = e;
        line.add(e);
        lastActivity = now;
        positions();
        return new Join("ok", e);
    }

    /** A beat: the laptop is still waiting. Returns its entry, or null if it is no longer in the line. */
    public Entry beat(String ticket) {
        Entry e = find(ticket);
        if (e == null) return null;
        e.lastBeat = clock.now();
        lastActivity = e.lastBeat;
        return e;
    }

    /** The laptop left (Leave line, page closed). True if it was in the line. */
    public boolean leave(String ticket) {
        Entry e = find(ticket);
        if (e == null) return false;
        drop(e, null);
        lastActivity = clock.now();
        positions();
        return true;
    }

    // ---------------------------------------------------------------- cast start / end

    /**
     * May a "cast start" present now? ticket: the laptop's ticket ("" for older websites on the TV code). tvLive: a
     * meeting is live on the TV (the live protection decides about replacing it; this only applies the line's order).
     */
    public Admit admit(String session, String ticket, boolean tvLive) {
        Entry e = find(ticket);
        if (e != null) {
            switch (e.state) {
                case CALLED:
                case ENDING:
                    return Admit.PRESENT;
                case PRESENTING:
                    return Admit.PRESENT; // its own session again, or "Share again with sound"
                case WAITING:
                default:
                    return Admit.WAIT;
            }
        }
        if (session != null && !session.isEmpty() && session.equals(walkIn)) return Admit.PRESENT;
        // Without a ticket (or one that is no longer in the line): only when the TV is idle.
        return !tvLive && line.isEmpty() && walkIn.isEmpty() ? Admit.PRESENT : Admit.BUSY;
    }

    /** The share of an admitted "cast start" is opening: that person presents (their turn window closes). */
    public void started(String session, String ticket) {
        long now = clock.now();
        lastActivity = now;
        Entry e = find(ticket);
        if (e == null) {
            walkIn = session == null ? "" : session;
            positions();
            return;
        }
        Entry other = presenter();
        if (other != null && other != e) drop(other, null);
        walkIn = ""; // a walk-in's share that was not live any more was replaced
        Entry c = called();
        if (c != null && c != e) {
            c.state = State.WAITING;
        }
        e.state = State.PRESENTING;
        e.session = session == null ? "" : session;
        e.startedAt = now;
        if (callNext.equals(e.ticket)) callNext = "";
        line.remove(e);
        line.add(0, e);
        positions();
    }

    /** The admitted share did not open after all: a called person keeps the rest of the window. */
    public void startFailed(String session) {
        if (session == null || session.isEmpty()) return;
        if (session.equals(walkIn)) walkIn = "";
        for (Entry e : line) {
            if (e.state == State.PRESENTING && session.equals(e.session)) {
                e.state = State.CALLED;
                e.session = "";
            }
        }
    }

    /**
     * A share ended on the TV. byTv: the TV ended it (Back, Call now, another app...): that turn is over at once.
     * Otherwise the laptop ended it: the seat is kept {@link #RESHARE_GRACE_MS} for "Share again with sound".
     */
    public void ended(String session, boolean byTv) {
        if (session == null || session.isEmpty()) return;
        long now = clock.now();
        lastActivity = now;
        if (session.equals(walkIn)) walkIn = "";
        for (Entry e : new ArrayList<>(line)) {
            if ((e.state == State.PRESENTING || e.state == State.ENDING) && session.equals(e.session)) {
                if (byTv) {
                    drop(e, null);
                } else {
                    e.state = State.ENDING;
                    e.endedAt = now;
                }
            }
        }
        positions();
    }

    // ---------------------------------------------------------------- the person at the TV

    /** Pause: nobody new is called; a person being called goes back to the head of the line. */
    public void pause() {
        paused = true;
        Entry c = called();
        if (c != null) {
            c.state = State.WAITING;
            c.calledAt = 0;
        }
        positions();
    }

    public void resume() {
        paused = false;
        lastActivity = clock.now();
    }

    /**
     * Call this person now. Returns true if someone is presenting: the caller ends that share (the person is called
     * right after it). A person being called goes back to waiting (right behind them).
     */
    public boolean callNow(String ticket) {
        Entry e = find(ticket);
        if (e == null || e.state != State.WAITING) return false;
        Entry c = called();
        if (c != null) c.state = State.WAITING;
        line.remove(e);
        Entry p = presenter();
        line.add(p != null ? 1 : 0, e);
        callNext = e.ticket;
        lastActivity = clock.now();
        positions();
        return p != null || !walkIn.isEmpty();
    }

    public boolean moveUp(String ticket) {
        Entry e = find(ticket);
        int i = line.indexOf(e);
        if (e == null || e.state != State.WAITING || i <= 0 || line.get(i - 1).state != State.WAITING) return false;
        line.remove(i);
        line.add(i - 1, e);
        positions();
        return true;
    }

    public boolean moveDown(String ticket) {
        Entry e = find(ticket);
        int i = line.indexOf(e);
        if (e == null || e.state != State.WAITING || i < 0 || i >= line.size() - 1) return false;
        line.remove(i);
        line.add(i + 1, e);
        positions();
        return true;
    }

    /** Removed by the person at the TV. */
    public boolean remove(String ticket) {
        Entry e = find(ticket);
        if (e == null) return false;
        drop(e, "removed");
        positions();
        return true;
    }

    /** Skip the person being called: a missed turn (end of the line; removed on the second). */
    public boolean skip() {
        Entry c = called();
        if (c == null) return false;
        miss(c);
        positions();
        return true;
    }

    /** Everyone leaves the line with this reason ("new-meeting", "expired", "removed"). */
    public void clear(String why) {
        for (Entry e : new ArrayList<>(line)) drop(e, why);
        callNext = "";
        counter = 0;
    }

    // ---------------------------------------------------------------- time

    /**
     * Moves the line on. tvFree: nothing is live on the TV (no laptop share on screen or opening, no phone); screenOn:
     * the TV's screen is on (nobody is called while it is dark); phone: a phone is mirroring (counts as place 1).
     */
    public void tick(boolean tvFree, boolean screenOn, boolean phone) {
        long now = clock.now();
        boolean ext = phone || !walkIn.isEmpty();
        if (ext != external) external = ext;
        for (Entry e : new ArrayList<>(line)) {
            if (e.state == State.ENDING && now - e.endedAt >= RESHARE_GRACE_MS) drop(e, null);
            else if (e.state == State.CALLED && now - e.calledAt >= turnMs) miss(e);
            else if (e.state == State.WAITING && e.mqtt && now - e.lastBeat > AWAY_MS + DROP_MS) drop(e, "expired");
        }
        boolean nothingLive = tvFree && presenter() == null && walkIn.isEmpty();
        if (!line.isEmpty() && nothingLive && now - lastActivity > IDLE_EXPIRE_MS) clear("expired");
        if (nothingLive && called() == null && screenOn && !line.isEmpty()) {
            Entry next = null;
            if (!callNext.isEmpty()) next = find(callNext);
            if (next == null && !paused) next = line.get(0);
            if (next != null && next.state == State.WAITING) {
                callNext = "";
                line.remove(next);
                line.add(0, next);
                next.state = State.CALLED;
                next.calledAt = now;
                next.lastTurnPush = now;
                lastActivity = now;
                out.add(new Push(next, "turn", null, 1, of(), turnMs, true));
            }
        }
        Entry c = called();
        if (c != null && now - c.lastTurnPush >= TURN_REPEAT_MS) {
            c.lastTurnPush = now;
            out.add(new Push(c, "turn", null, 1, of(), turnLeft(c), false));
        }
        if (line.isEmpty()) counter = 0;
        positions();
    }

    /** The pushes queued since the last call. */
    public List<Push> drain() {
        List<Push> p = new ArrayList<>(out);
        out.clear();
        return p;
    }

    // ---------------------------------------------------------------- inner workings

    private void miss(Entry e) {
        e.misses++;
        e.calledAt = 0;
        if (e.misses >= 2) {
            drop(e, "skipped");
            return;
        }
        e.state = State.WAITING;
        line.remove(e);
        line.add(e);
    }

    /** Takes a person out of the line; why != null: they are told ("removed"). The slot gets a new code. */
    private void drop(Entry e, String why) {
        if (!line.remove(e)) return;
        if (why != null) out.add(new Push(e, "removed", why, 0, 0, 0, false));
        if (callNext.equals(e.ticket)) callNext = "";
        if (e.slot >= 0 && e.slot < SIZE && bound[e.slot] == e) {
            bound[e.slot] = null;
            retire(suffix[e.slot]);
            suffix[e.slot] = freshSuffix();
        }
    }

    /** A "pos" push for every waiting person whose place or line length changed. */
    private void positions() {
        int of = of();
        for (Entry e : line) {
            int p = pos(e);
            if (e.state == State.WAITING && (p != e.lastPos || of != e.lastOf)) {
                out.add(new Push(e, "pos", null, p, of, 0, false));
            }
            e.lastPos = p;
            e.lastOf = of;
        }
    }

    /** Trimmed, single-spaced, no control characters, at most 40 chars; null if nothing is left (like Prefs.cleanName). */
    public static String cleanName(String s) {
        if (s == null) return null;
        StringBuilder b = new StringBuilder(s.length());
        boolean space = false;
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (Character.isWhitespace(ch) || Character.isSpaceChar(ch) || Character.isISOControl(ch)
                    || Character.getType(ch) == Character.FORMAT) {
                space = b.length() > 0;
                continue;
            }
            if (space) b.append(' ');
            space = false;
            b.append(ch);
        }
        String v = b.toString();
        if (v.length() > NAME_MAX) {
            int end = NAME_MAX;
            if (Character.isHighSurrogate(v.charAt(end - 1))) end--;
            v = v.substring(0, end).trim();
        }
        return v.isEmpty() ? null : v;
    }

    // ---------------------------------------------------------------- saved across a crash or power cut

    public JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("v", 1);
            o.put("savedAt", clock.now());
            o.put("tv", tvCode);
            JSONArray sx = new JSONArray();
            for (String s : suffix) sx.put(s == null ? "" : s);
            o.put("suffix", sx);
            JSONArray rt = new JSONArray();
            for (String s : retired) rt.put(s);
            o.put("retired", rt);
            o.put("paused", paused);
            o.put("turnMs", turnMs);
            o.put("counter", counter);
            o.put("activity", lastActivity);
            JSONArray es = new JSONArray();
            for (Entry e : line) {
                JSONObject j = new JSONObject();
                j.put("t", e.ticket);
                j.put("n", e.number);
                j.put("name", e.name == null ? "" : e.name);
                j.put("slot", e.slot);
                j.put("state", e.state.name());
                j.put("mqtt", e.mqtt);
                j.put("joined", e.joinedAt);
                j.put("misses", e.misses);
                es.put(j);
            }
            o.put("line", es);
        } catch (JSONException ignored) {
        }
        return o;
    }

    /**
     * Restores a saved line for this TV code. Older than {@link #RESTORE_MAX_MS}, for another TV code, corrupt or
     * partial: an empty line with new codes (returns false). The person presenting or called when it was saved is
     * called first (a new turn window); everyone else waits in the same order.
     */
    public boolean restore(String json, String tvCodeNow) {
        reset(tvCodeNow);
        if (json == null || json.isEmpty()) return false;
        long now = clock.now();
        try {
            JSONObject o = new JSONObject(json);
            if (o.optInt("v", 0) != 1 || !tvCode.equals(o.optString("tv", ""))) return false;
            long saved = o.optLong("savedAt", 0);
            if (saved <= 0 || now - saved > RESTORE_MAX_MS || saved - now > RESTORE_MAX_MS) return false;
            JSONArray sx = o.getJSONArray("suffix");
            if (sx.length() != SIZE) return false;
            String[] s = new String[SIZE];
            for (int i = 0; i < SIZE; i++) {
                s[i] = sx.getString(i);
                if (!s[i].matches("[0-9]{2}")) return false;
                for (int k = 0; k < i; k++) if (s[k].equals(s[i])) return false;
            }
            List<Entry> es = new ArrayList<>();
            JSONArray arr = o.getJSONArray("line");
            boolean[] taken = new boolean[SIZE];
            for (int i = 0; i < arr.length() && es.size() < SIZE; i++) {
                JSONObject j = arr.getJSONObject(i);
                String t = j.getString("t");
                int slot = j.getInt("slot");
                if (!t.matches("[a-z0-9]{12,32}") || slot < 0 || slot >= SIZE || taken[slot]) return false;
                taken[slot] = true;
                Entry e = new Entry(t, j.optInt("n", i + 1));
                String n = cleanName(j.optString("name", ""));
                e.name = n == null ? "" : n;
                e.slot = slot;
                e.mqtt = j.optBoolean("mqtt", true);
                e.joinedAt = j.optLong("joined", now);
                e.misses = Math.max(0, Math.min(1, j.optInt("misses", 0)));
                e.lastBeat = now;
                String st = j.optString("state", "WAITING");
                e.state = "WAITING".equals(st) ? State.WAITING : State.CALLED;
                es.add(e);
            }
            // Commit only now: nothing above changed the model.
            for (int i = 0; i < SIZE; i++) suffix[i] = s[i];
            retired.clear();
            JSONArray rt = o.optJSONArray("retired");
            if (rt != null) for (int i = 0; i < rt.length(); i++) retire(rt.optString(i, null));
            paused = o.optBoolean("paused", false);
            setTurnMs(o.optLong("turnMs", DEFAULT_TURN_MS));
            Entry head = null;
            for (Entry e : es) {
                if (e.state != State.WAITING && head == null) head = e;
                e.state = State.WAITING;
            }
            if (head != null) {
                es.remove(head);
                es.add(0, head);
                callNext = head.ticket; // the last presenter is called first, even if the line was paused
            }
            int maxN = 0;
            for (Entry e : es) {
                e.code = code(e.slot);
                bound[e.slot] = e;
                line.add(e);
                maxN = Math.max(maxN, e.number);
            }
            counter = Math.max(o.optInt("counter", 0), maxN);
            lastActivity = now;
            return !line.isEmpty();
        } catch (Exception e) {
            reset(tvCodeNow);
            return false;
        }
    }
}
