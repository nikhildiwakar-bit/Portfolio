package com.nikhil.officetv.sos;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;

/**
 * What a TV shows for the SOS messages it has received (PROTOCOL.md section 12): the rules only, pure Java, with the
 * clock passed in (tests use a fake one). Messages must already be signature-checked. Not thread safe: the caller
 * (SosManager) holds one lock.
 * <ul>
 * <li>Every id once (the last {@link #SEEN_MAX}, kept across restarts).</li>
 * <li>A live message more than {@link #FRESH_MS} away from now is refused (a replay); a retained one (an MQTT broker's
 * stored copy, or ntfy's cache) may be older: SOS up to {@link #SOS_MAX_MS}, drill up to {@link #DRILL_MAX_MS}.</li>
 * <li>'clear' ends the alarm when it is newer than it, however old the clear is (the admin's phone may be slow);
 * otherwise it is only remembered: no SOS or drill at or before the newest clear ever starts again (so a replayed or
 * retained old SOS cannot bring an alarm back).</li>
 * <li>SOS: siren until its time + {@link #SIREN_MS} (fail-safe), red screen until 'clear' (at most {@link #SOS_MAX_MS}).
 * A retained SOS already older than {@link #SIREN_MS} shows "SOS was raised at HH:MM" without the siren.</li>
 * <li>Drill: siren for {@link #DRILL_SIREN_MS}, screen until 'clear' (at most {@link #DRILL_MAX_MS}); an SOS replaces a
 * drill, a drill never replaces an SOS.</li>
 * <li>'clear' that ends an alarm: green "All clear" for {@link #CLEAR_MS}.</li>
 * </ul>
 */
public final class SosPolicy {
    public static final long MINUTE = 60000L;
    public static final long FRESH_MS = 10 * MINUTE;
    public static final long SIREN_MS = 60 * MINUTE;
    public static final long DRILL_SIREN_MS = MINUTE;
    public static final long DRILL_MAX_MS = 60 * MINUTE;
    public static final long SOS_MAX_MS = 12 * 60 * MINUTE;
    public static final long CLEAR_MS = 30000L;
    public static final int SEEN_MAX = 256;

    public enum Screen { NONE, SOS, SOS_OLD, DRILL, CLEAR }

    public enum Result {
        /** An alarm started (or a newer one replaced the running one). */
        STARTED, REPLACED,
        /** The running alarm ended: All clear. */
        CLEARED,
        /** A clear with no alarm running: remembered only. */
        RECORDED,
        DUPLICATE, TOO_OLD, FUTURE, ALREADY_CLEARED, OLDER, LOWER_PRIORITY;

        public boolean changed() {
            return this == STARTED || this == REPLACED || this == CLEARED;
        }
    }

    // The running alarm (kind == null: none).
    private String kind, id, by;
    private long ts, sirenUntil, screenUntil;
    private boolean old;
    // The green screen.
    private long clearUntil, clearTs;
    private String clearBy;
    private long lastClearTs;
    private final LinkedHashSet<String> seen = new LinkedHashSet<>();

    /** Handles one signature-checked message. retained: a stored copy (MQTT retain flag, ntfy cache). */
    public Result onMessage(SosMessage m, boolean retained, long now) {
        if (seen.contains(m.id)) return Result.DUPLICATE;
        seen.add(m.id);
        while (seen.size() > SEEN_MAX) {
            Iterator<String> it = seen.iterator();
            it.next();
            it.remove();
        }
        tick(now);
        if (m.ts - now > FRESH_MS) return Result.FUTURE;
        long age = now - m.ts;
        if (SosMessage.CLEAR.equals(m.kind)) {
            if (kind != null) {
                if (m.ts <= ts) return Result.OLDER;
                kind = null;
                clearUntil = now + CLEAR_MS;
                clearTs = m.ts;
                clearBy = m.by;
                lastClearTs = Math.max(lastClearTs, m.ts);
                return Result.CLEARED;
            }
            if (m.ts <= lastClearTs) return Result.OLDER;
            lastClearTs = m.ts;
            return Result.RECORDED;
        }
        boolean sos = SosMessage.SOS.equals(m.kind);
        if (m.ts <= lastClearTs) return Result.ALREADY_CLEARED;
        long max = !retained ? FRESH_MS : sos ? SOS_MAX_MS : DRILL_MAX_MS;
        if (age > max) return Result.TOO_OLD;
        if (kind != null) {
            if (m.ts <= ts) return Result.OLDER;
            if (SosMessage.SOS.equals(kind) && !sos) return Result.LOWER_PRIORITY;
        }
        boolean replaced = kind != null;
        kind = m.kind;
        id = m.id;
        ts = m.ts;
        by = m.by;
        clearUntil = 0;
        if (sos) {
            old = age > SIREN_MS;
            sirenUntil = old ? 0 : Math.min(m.ts, now) + SIREN_MS;
            screenUntil = m.ts + SOS_MAX_MS;
        } else {
            old = false;
            sirenUntil = age <= FRESH_MS ? now + DRILL_SIREN_MS : 0;
            screenUntil = m.ts + DRILL_MAX_MS;
        }
        return replaced ? Result.REPLACED : Result.STARTED;
    }

    /** Ends what has run out. True if the screen changed. */
    public boolean tick(long now) {
        boolean changed = false;
        if (kind != null && now >= screenUntil) {
            kind = null;
            changed = true;
        }
        if (clearUntil != 0 && now >= clearUntil) {
            clearUntil = 0;
            changed = true;
        }
        return changed;
    }

    public Screen screen(long now) {
        if (kind != null && now < screenUntil) {
            if (SosMessage.DRILL.equals(kind)) return Screen.DRILL;
            return old ? Screen.SOS_OLD : Screen.SOS;
        }
        if (clearUntil != 0 && now < clearUntil) return Screen.CLEAR;
        return Screen.NONE;
    }

    public boolean siren(long now) {
        return kind != null && now < sirenUntil && now < screenUntil;
    }

    /** An SOS or drill is on screen (the status field "sos":"active"). */
    public boolean active(long now) {
        return kind != null && now < screenUntil;
    }

    /** The earliest time something changes by itself (siren off, screen end), or 0. */
    public long nextChange(long now) {
        long n = Long.MAX_VALUE;
        if (kind != null) {
            if (sirenUntil > now) n = Math.min(n, sirenUntil);
            if (screenUntil > now) n = Math.min(n, screenUntil);
        }
        if (clearUntil > now) n = Math.min(n, clearUntil);
        return n == Long.MAX_VALUE ? 0 : n;
    }

    public String kind() {
        return kind;
    }

    public String id() {
        return id;
    }

    public String by() {
        return kind != null ? by : clearBy;
    }

    /** The running alarm's time, or the clear's while "All clear" shows. */
    public long ts() {
        return kind != null ? ts : clearTs;
    }

    public long sirenUntil() {
        return sirenUntil;
    }

    public long lastClearTs() {
        return lastClearTs;
    }

    // ---------------------------------------------------------------- saved across restarts

    public String save() {
        try {
            JSONObject o = new JSONObject();
            if (kind != null) {
                o.put("kind", kind).put("id", id).put("by", by).put("ts", ts).put("sirenUntil", sirenUntil)
                        .put("screenUntil", screenUntil).put("old", old);
            }
            o.put("lastClearTs", lastClearTs);
            List<String> ids = new ArrayList<>(seen);
            JSONArray a = new JSONArray();
            for (int i = Math.max(0, ids.size() - 64); i < ids.size(); i++) a.put(ids.get(i));
            o.put("seen", a);
            return o.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    /** A policy from {@link #save}; an empty one for null or broken text. */
    public static SosPolicy restore(String text) {
        SosPolicy p = new SosPolicy();
        if (text == null || text.isEmpty()) return p;
        try {
            JSONObject o = new JSONObject(text);
            p.lastClearTs = o.optLong("lastClearTs", 0);
            JSONArray a = o.optJSONArray("seen");
            if (a != null) for (int i = 0; i < a.length(); i++) p.seen.add(a.optString(i, ""));
            String k = o.optString("kind", "");
            if (SosMessage.SOS.equals(k) || SosMessage.DRILL.equals(k)) {
                p.kind = k;
                p.id = o.optString("id", "");
                p.by = o.optString("by", "");
                p.ts = o.optLong("ts", 0);
                p.sirenUntil = o.optLong("sirenUntil", 0);
                p.screenUntil = o.optLong("screenUntil", 0);
                p.old = o.optBoolean("old", false);
            }
        } catch (JSONException e) {
            return new SosPolicy();
        }
        return p;
    }
}
