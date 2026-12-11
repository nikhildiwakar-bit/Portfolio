package com.nikhil.officetv;

/**
 * When the TV code changes (Office TV 4.9+). Pure logic (no Android), kept in Prefs by RelayManager so that it is the
 * same after a restart. The code stays the same when Office TV opens, the screen turns on, Home is pressed or the app
 * restarts. It changes only:
 * <ul>
 * <li>with "New TV code" on the home screen (RelayManager.newCode);</li>
 * <li>when another TV uses the same code (a check, a receiver page or another TV's answer showed it): at once, or
 * right after the meeting that is live on this TV (a live meeting is never cut off by a new code);</li>
 * <li>{@link #AFTER_MEETING_MS} after a laptop or phone meeting ended, unless another one started meanwhile. The next
 * meeting gets a fresh code, so a laptop that shared here cannot "Share again" onto this TV later from another room;
 * the 2 minutes keep the website's "Share again with sound" and a quick re-share working.</li>
 * </ul>
 */
final class CodeLifetime {
    /** A meeting ended this long ago and no other started: the code is renewed. */
    static final long AFTER_MEETING_MS = 2 * 60 * 1000L;

    /** Wall-clock time (ms) of the planned renewal; 0 = none planned. */
    long renewAt;
    /** Another TV answers on this code: renew as soon as no meeting is live. */
    boolean conflict;
    /** The code the live meeting started with; "" = no meeting since the last one ended. */
    String meetingCode = "";

    /** A laptop or phone meeting started (also a laptop replacing its own one): a planned renewal waits again. */
    void meetingStarted(String code) {
        renewAt = 0;
        meetingCode = code == null ? "" : code;
    }

    /**
     * The meeting ended (or the app started while one was recorded: it ended with the app). codeNow: the TV code now.
     * A code that changed during the meeting (New TV code, another TV) is new already: nothing more is planned.
     */
    void meetingEnded(String codeNow, long now) {
        if (meetingCode.isEmpty()) return;
        if (meetingCode.equals(codeNow)) renewAt = now + AFTER_MEETING_MS;
        meetingCode = "";
    }

    /** Another TV uses this code. True: renew now. False: a meeting is live, renew right after it ({@link #due}). */
    boolean conflict(boolean live) {
        if (!live) return true;
        conflict = true;
        return false;
    }

    /**
     * True when the code should be renewed now: never while a meeting is live; after a conflict, or once the planned
     * time has come (a plan further away than {@link #AFTER_MEETING_MS} means the clock jumped: due now).
     */
    boolean due(boolean live, long now) {
        return due(live, false, now);
    }

    /**
     * lineHolds (line mode, Office TV 4.9+): laptops are waiting in the line, or it can still be restored. The
     * after-meeting renewal waits until the line is empty or has expired (the personal codes depend on the TV code). A
     * conflict still renews (after the live meeting): the line is then told "new meeting" and cleared.
     */
    boolean due(boolean live, boolean lineHolds, long now) {
        if (live) return false;
        if (conflict) return true;
        if (lineHolds) return false;
        return renewAt != 0 && (now >= renewAt || renewAt - now > AFTER_MEETING_MS);
    }

    /** Milliseconds until the planned renewal, or -1 if none is planned. */
    long waitMs(long now) {
        if (renewAt == 0) return -1;
        return Math.max(0, Math.min(renewAt - now, AFTER_MEETING_MS));
    }

    /** A new code was made (for any reason): nothing is pending any more. */
    void renewed() {
        renewAt = 0;
        conflict = false;
    }

    /** "why" for the log line of a renewal that {@link #due} asked for. */
    String reason() {
        return conflict ? "taken" : "after-meeting";
    }
}
