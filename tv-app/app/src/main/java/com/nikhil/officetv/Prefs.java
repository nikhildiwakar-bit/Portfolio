package com.nikhil.officetv;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import com.nikhil.officetv.mirror.MirrorProtocol;
import com.nikhil.officetv.relay.Pairing;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Small settings store: pairing code (and when it is renewed), the TV's permanent id, TV name, relay URL, the
 * keep-screen-on switch, the phone mirroring secret (TV) and the last TV a phone shared to (phone).
 */
final class Prefs {
    static final String DEFAULT_RELAY = "https://ntfy.sh";
    static final int NAME_MAX = 40;

    private static final SecureRandom RNG = new SecureRandom();

    private Prefs() {}

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences("cfg", Context.MODE_PRIVATE);
    }

    /** Why the last screen share on this TV ended, and when (shown on the home screen). */
    static void lastCastEnd(Context c, String reason) {
        lastCastEnd(c, reason, System.currentTimeMillis(), "");
    }

    /** Office TV 5.1: the same with who shared (the presenter's name, "" if the website did not send one). */
    static void lastCastEnd(Context c, String reason, String who) {
        lastCastEnd(c, reason, System.currentTimeMillis(), who);
    }

    /** Office TV 4.9: the same with the time it ended (a share found at the next start ended earlier). */
    static void lastCastEnd(Context c, String reason, long at, String who) {
        String w = Presenter.cleanName(who);
        p(c).edit().putString("last_cast_end", reason == null ? "" : reason)
                .putLong("last_cast_end_at", at).putString("last_cast_by", w == null ? "" : w).apply();
    }

    /**
     * The home screen's line about the last share: "Last share: Nikhil Diwakar, ended 11:47 (the laptop stopped
     * sharing)" (5.1: who shared, when the website sent a name), else "Last share ended: <reason> at 11:47"; null if none.
     */
    static String lastShareLine(Context c) {
        return lastShareLine(p(c).getString("last_cast_end", null), p(c).getLong("last_cast_end_at", 0),
                p(c).getString("last_cast_by", ""));
    }

    static String lastShareLine(String r, long at, String who) {
        String text = lastCastEndText(r, at);
        if (text == null) return null;
        String w = Presenter.cleanName(who);
        if (w == null) return "Last share ended: " + text;
        String time = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(at));
        String why = text.substring(0, text.length() - (" at " + time).length());
        return "Last share: " + w + ", ended " + time + " (" + why + ")";
    }

    /** "<plain reason> at 14:32", or null if no share has ended yet. */
    static String lastCastEndText(Context c) {
        return lastCastEndText(p(c).getString("last_cast_end", null), p(c).getLong("last_cast_end_at", 0));
    }

    static String lastCastEndText(String r, long at) {
        if (r == null || at == 0) return null;
        String why;
        switch (r) {
            case "page-stopped": why = "the laptop stopped sharing"; break;
            case "page-disconnected": why = "the connection to the laptop was lost"; break;
            case "page-timeout": why = "the laptop did not connect in time"; break;
            case "page-error": why = "sharing could not start"; break;
            case "page-network": why = "the laptop was on another network"; break;
            case "page-denied": why = "nobody at the TV allowed it"; break;
            case "hidden": why = "the cast screen was hidden or the TV screen turned off"; break;
            case "back": why = "Back was pressed on the remote"; break;
            case "stopped": why = "the laptop stopped sharing"; break;
            case "message": why = "a problem was shown on the TV"; break;
            case "replaced": why = "another laptop started sharing"; break;
            case "page-conflict": why = "another TV has the same code (this TV got a new one)"; break;
            case "unexpected": why = "Office TV stopped unexpectedly during the share (see Problem report)"; break;
            case "tv-restarted": why = "the TV restarted or lost power during the share"; break;
            case "renderer-crashed": why = "the TV's web engine crashed"; break;
            case "renderer-killed": why = "Android closed the TV's web engine (low memory)"; break;
            default: why = r.startsWith("message: ") ? "the TV showed \"" + r.substring(9) + "\"" : r;
        }
        String time = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(at));
        return why + " at " + time;
    }

    /** A laptop was refused because this TV was showing another one (shown on the home screen, for support). */
    static void castRefused(Context c, String what) {
        p(c).edit().putString("last_cast_refused", what == null ? "" : what)
                .putLong("last_cast_refused_at", System.currentTimeMillis()).apply();
    }

    /** "<what> at 14:32", or null if no laptop was ever refused. */
    static String castRefusedText(Context c) {
        String r = p(c).getString("last_cast_refused", null);
        long at = p(c).getLong("last_cast_refused_at", 0);
        if (r == null || at == 0) return null;
        String time = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(at));
        return r + " at " + time;
    }

    /** Office TV 4.9: the newest Android exit reason already recorded (CrashLog, Android 11+). */
    static long exitSeenAt(Context c) {
        return p(c).getLong("exit_seen_at", 0);
    }

    static void setExitSeenAt(Context c, long at) {
        p(c).edit().putLong("exit_seen_at", at).apply();
    }

    /**
     * Minutes after which Android 10+ turns the screen off without remote or touch input, even while a picture is
     * shown (Settings > Energy saver, "attentive timeout"); 0 if never, or if the TV is set to stay awake.
     */
    static int sleepAfterMinutes(Context c) {
        try {
            android.content.ContentResolver cr = c.getContentResolver();
            if (android.provider.Settings.Global.getInt(cr, "stay_on_while_plugged_in", 0) != 0) return 0;
            int ms = android.provider.Settings.Secure.getInt(cr, "attentive_timeout", -1);
            return ms > 0 ? Math.max(1, ms / 60000) : 0;
        } catch (RuntimeException e) {
            return 0;
        }
    }

    /** True once Office TV has asked Android for the TV camera (after that, only the setup button asks). */
    static boolean cameraAsked(Context c) {
        return p(c).getBoolean("camera_asked", false);
    }

    static void setCameraAsked(Context c) {
        p(c).edit().putBoolean("camera_asked", true).apply();
    }

    // ---------- Office TV when the TV turns on (4.9, AutoOpen) ----------

    /** "When the TV turns on": true = Office TV comes to the front (default), false = the TV's own home screen. */
    static boolean autoOpen(Context c) {
        return p(c).getBoolean("auto_open", true);
    }

    static void setAutoOpen(Context c, boolean on) {
        p(c).edit().putBoolean("auto_open", on).apply();
    }

    /** The last automatic opening: why ("screen on", "boot", ...) and result (AutoOpenPolicy.OK, ...). */
    static void lastAutoOpen(Context c, String why, String result) {
        p(c).edit().putString("auto_open_why", why == null ? "" : why)
                .putString("auto_open_result", result == null ? "" : result)
                .putLong("auto_open_at", System.currentTimeMillis()).apply();
    }

    /** "ok", "blocked-setup", "lost-race", or "" before the first one. */
    static String lastAutoOpenResult(Context c) {
        return p(c).getString("auto_open_result", "");
    }

    /** E.g. "ok (screen on, 08:01)", or null before the first automatic opening. */
    static String lastAutoOpenText(Context c) {
        long at = p(c).getLong("auto_open_at", 0);
        String time = at == 0 ? null
                : new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(at));
        return AutoOpenPolicy.describe(lastAutoOpenResult(c), p(c).getString("auto_open_why", ""), time);
    }

    /** True once "Make Office TV the home app" was tried and the TV did not allow it (the row is not shown again). */
    static boolean homeAppAsked(Context c) {
        return p(c).getBoolean("home_app_asked", false);
    }

    static void setHomeAppAsked(Context c) {
        p(c).edit().putBoolean("home_app_asked", true).apply();
    }

    // ---------- Office TV 5.3: "Ask before showing a laptop" ----------

    /**
     * True (the default): someone at the TV must press Allow before any laptop share (or phone mirroring) is shown;
     * false: laptops on this network are shown at once, as before 5.3 (guests on other networks are still asked).
     */
    static boolean approveEvery(Context c) {
        return p(c).getBoolean("approve_every", true);
    }

    static void setApproveEvery(Context c, boolean on) {
        p(c).edit().putBoolean("approve_every", on).apply();
    }

    /** The last answer at the TV ("Allowed Nikhil Diwakar 11:42", "Not allowed: laptop 11:50"), for the Problem report. */
    static void lastApproval(Context c, String line) {
        p(c).edit().putString("last_approval", line == null ? "" : line).apply();
    }

    /** The last answer at the TV, or null if nobody was asked yet. */
    static String lastApproval(Context c) {
        String s = p(c).getString("last_approval", "");
        return s == null || s.isEmpty() ? null : s;
    }

    static boolean keepAwake(Context c) {
        return p(c).getBoolean("keep_awake", true);
    }

    static void setKeepAwake(Context c, boolean on) {
        p(c).edit().putBoolean("keep_awake", on).apply();
    }

    /**
     * The TV's 4-digit code (PROTOCOL.md section 1). Created on first use; a code from an older app version
     * (10 symbols) is replaced by a 4-digit one. Office TV 4.9+ keeps it across restarts; CodeLifetime says when it
     * is renewed.
     */
    static synchronized String pairCode(Context c) {
        String raw = p(c).getString("pair_code", null);
        String v = Pairing.normalize(raw);
        if (!Pairing.isShort(v)) return newPairCode(c);
        if (!v.equals(raw)) p(c).edit().putString("pair_code", v).apply();
        return v;
    }

    /** Makes a new 4-digit code (never the current one). Laptops have to enter the new one. */
    static synchronized String newPairCode(Context c) {
        String old = p(c).getString("pair_code", null);
        String v;
        do {
            v = Pairing.newShortCode(RNG);
        } while (v.equals(old));
        p(c).edit().putString("pair_code", v).apply();
        return v;
    }

    /** When the code is renewed (CodeLifetime), as saved. */
    static synchronized CodeLifetime codeLifetime(Context c) {
        SharedPreferences s = p(c);
        CodeLifetime l = new CodeLifetime();
        l.renewAt = s.getLong("code_renew_at", 0);
        l.conflict = s.getBoolean("code_conflict", false);
        String m = s.getString("code_meeting", "");
        l.meetingCode = m == null ? "" : m;
        return l;
    }

    static synchronized void saveCodeLifetime(Context c, CodeLifetime l) {
        p(c).edit().putLong("code_renew_at", l.renewAt).putBoolean("code_conflict", l.conflict)
                .putString("code_meeting", l.meetingCode).apply();
    }

    /**
     * This TV's permanent random id (16 base-36 characters), made once and never renewed (not even with a new code),
     * in the status object as "tvId": a website can tell two TVs that answer the same code apart.
     */
    static synchronized String tvId(Context c) {
        String v = p(c).getString("tv_id", null);
        if (v != null && v.matches("[a-z0-9]{16}")) return v;
        String abc = "0123456789abcdefghijklmnopqrstuvwxyz";
        StringBuilder b = new StringBuilder(16);
        for (int i = 0; i < 16; i++) b.append(abc.charAt(RNG.nextInt(abc.length())));
        v = b.toString();
        p(c).edit().putString("tv_id", v).apply();
        return v;
    }

    /** True once someone gave this TV a name (Rename TV); false while every TV says "Office TV". */
    static boolean hasCustomName(Context c) {
        String v = cleanName(p(c).getString("tv_name", null));
        return v != null && !v.equals(defaultTvName());
    }

    /** Name shown to controllers, e.g. "Conference Dahua". Defaults to the TV's maker and model. */
    static String tvName(Context c) {
        String v = cleanName(p(c).getString("tv_name", null));
        return v != null ? v : defaultTvName();
    }

    /** Saves a new TV name (empty resets to the default). Returns the name now in use. */
    static String setTvName(Context c, String name) {
        String v = cleanName(name);
        if (v == null) p(c).edit().remove("tv_name").apply();
        else p(c).edit().putString("tv_name", v).apply();
        return v != null ? v : defaultTvName();
    }

    /** Until someone renames it (Rename TV), e.g. to the room: "Board Room", "Class 5A". */
    static String defaultTvName() {
        return "Office TV";
    }

    /** Relay base URL (PROTOCOL.md section 6): ntfy.sh unless prefs key relay_url overrides it. */
    static String relayUrl(Context c) {
        String v = p(c).getString("relay_url", null);
        return v == null || v.trim().isEmpty() ? DEFAULT_RELAY : v.trim();
    }

    /** Trimmed, single-spaced, no control characters, at most 40 chars; null if nothing is left. */
    static String cleanName(String s) {
        if (s == null) return null;
        StringBuilder b = new StringBuilder(s.length());
        boolean space = false;
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (Character.isWhitespace(ch) || Character.isSpaceChar(ch) || Character.isISOControl(ch)) {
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

    // ---------- phone mirroring ----------

    /** The TV's 32-byte phone mirroring secret (in the QR code). Created on first use. */
    static synchronized byte[] phoneSecret(Context c) {
        byte[] k = MirrorProtocol.base64UrlDecode(p(c).getString("phone_secret", null));
        if (k != null && k.length == MirrorProtocol.SECRET_LEN) return k;
        return newPhoneSecret(c);
    }

    /** New secret: phones that scanned the old QR code must scan again. Made together with a new TV code. */
    static synchronized byte[] newPhoneSecret(Context c) {
        byte[] k = new byte[MirrorProtocol.SECRET_LEN];
        RNG.nextBytes(k);
        p(c).edit().putString("phone_secret", MirrorProtocol.base64UrlEncode(k)).apply();
        return k;
    }

    /** Phone: the TV it last shared to, or null. */
    static MirrorProtocol.Link lastTv(Context c) {
        String q = p(c).getString("last_tv", null);
        return q == null ? null : MirrorProtocol.Link.parse("officetvphone://connect?" + q);
    }

    static void setLastTv(Context c, MirrorProtocol.Link l) {
        if (l == null) p(c).edit().remove("last_tv").apply();
        else p(c).edit().putString("last_tv", l.query()).apply();
    }

    /** "tv", "phone" or null (detect). Lets tests and odd devices override the automatic choice. */
    static String deviceMode(Context c) {
        return p(c).getString("device_mode", null);
    }

    static void setDeviceMode(Context c, String mode) {
        if (mode == null) p(c).edit().remove("device_mode").apply();
        else p(c).edit().putString("device_mode", mode).apply();
    }

    // ---------- "Many laptops" line mode (Office TV 4.9+, QueueManager) ----------

    /** True in "Many laptops (line of up to 10)" mode; false (default) for "One laptop at a time". */
    static boolean lineMode(Context c) {
        return "line".equals(p(c).getString("share_mode", "single"));
    }

    static void setLineMode(Context c, boolean line) {
        p(c).edit().putString("share_mode", line ? "line" : "single").apply();
    }

    /** The called person's turn window in seconds: 30, 60 (default) or 120. */
    static int turnWindowS(Context c) {
        int v = p(c).getInt("turn_window_s", 60);
        return v == 30 || v == 120 ? v : 60;
    }

    static void setTurnWindowS(Context c, int s) {
        p(c).edit().putInt("turn_window_s", s == 30 || s == 120 ? s : 60).apply();
    }

    /** The saved line (LineModel.toJson), "" if none. */
    static String queueState(Context c) {
        String v = p(c).getString("queue_state", "");
        return v == null ? "" : v;
    }

    /** Written with commit() (call it off the main thread): it must survive a crash or power cut right after. */
    static void saveQueueState(Context c, String json) {
        p(c).edit().putString("queue_state", json == null ? "" : json).commit();
    }

    /** True once a website that knows the line ("queue" command) has contacted this TV: personal codes work. */
    static boolean queueSiteSeen(Context c) {
        return p(c).getBoolean("queue_site_seen", false);
    }

    static void setQueueSiteSeen(Context c, boolean seen) {
        p(c).edit().putBoolean("queue_site_seen", seen).apply();
    }

    /** Office TV 4.9: an Office TV screen is started (visible); kept across a process death (OfficeTvApp.afterProblem). */
    static void setInFront(Context c, boolean on) {
        p(c).edit().putBoolean("in_front", on).apply();
    }

    static boolean wasInFront(Context c) {
        return p(c).getBoolean("in_front", false);
    }

    // ---------- Office TV 5.0: earthquake SOS ----------

    /** TV: SosPolicy.save() (the running alarm, the newest clear, recent ids), written with commit(). */
    static String sosState(Context c) {
        return p(c).getString("sos_state", null);
    }

    static void saveSosState(Context c, String json) {
        p(c).edit().putString("sos_state", json).commit();
    }

    /** TV: "alarm,music" volumes from before the siren raised them (null when nothing is to be put back). */
    static String sosSavedVolumes(Context c) {
        return p(c).getString("sos_volumes", null);
    }

    static void setSosSavedVolumes(Context c, String v) {
        if (v == null) p(c).edit().remove("sos_volumes").commit();
        else p(c).edit().putString("sos_volumes", v).commit();
    }

    /** Phone: this phone's admin key (the admin QR's l=&s=&i=&k=, still encrypted with the admin's PIN), or null. */
    static com.nikhil.officetv.sos.SosCrypto.AdminBlob admin(Context c) {
        return com.nikhil.officetv.sos.SosCrypto.AdminBlob.parse(p(c).getString("sos_admin", null));
    }

    static void setAdmin(Context c, com.nikhil.officetv.sos.SosCrypto.AdminBlob b) {
        if (b == null) p(c).edit().remove("sos_admin").remove("sos_sent").apply();
        else p(c).edit().putString("sos_admin", b.query()).apply();
    }

    /** Phone: what this admin phone last sent, "kind,ts,result" (shown on the admin card), or null. */
    static String sosSent(Context c) {
        return p(c).getString("sos_sent", null);
    }

    static void setSosSent(Context c, String kind, long ts, String result) {
        p(c).edit().putString("sos_sent", kind + "," + ts + "," + (result == null ? "" : result.replace(',', ';'))).apply();
    }

    /** Phone: wrong PINs in a row and when the last one was typed (a short wait after 5). */
    static int pinFailures(Context c) {
        return p(c).getInt("sos_pin_fail", 0);
    }

    static long pinFailedAt(Context c) {
        return p(c).getLong("sos_pin_fail_at", 0);
    }

    static void setPinFailures(Context c, int n) {
        p(c).edit().putInt("sos_pin_fail", n).putLong("sos_pin_fail_at", System.currentTimeMillis()).apply();
    }
}
