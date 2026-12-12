package com.nikhil.officetv;

import android.annotation.TargetApi;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import com.nikhil.officetv.mirror.MirrorProtocol;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;
import java.util.zip.DataFormatException;
import java.util.zip.Deflater;
import java.util.zip.Inflater;

/**
 * Small on-device problem log, so a TV without adb can still tell us what went wrong (Office TV 4.9: the
 * "Problem report" screen shows all of it, with a QR code of a compact copy). Files in filesDir:
 * <ul>
 * <li>last_crash.txt: the last Java crash (written synchronously by the uncaught-exception handler), or the
 * main-thread stack of the last ANR (Android 11+).</li>
 * <li>notes.txt: the last 20 non-fatal notes (one line each; a repeat is counted, not repeated).</li>
 * <li>problems.txt: the last 20 problems (crash, ANR, the web engine stopping, Office TV stopping during a
 * meeting, Android closing it); "Last problem" on the home screen and the status fields come from it.</li>
 * <li>exits.txt: Android's own record of why Office TV's processes ended (Android 11+).</li>
 * <li>meeting.txt: the meeting breadcrumb, there only while a laptop or phone is shown. It is rewritten every
 * 30 s; if it is still there when the app starts, the last process died during a meeting.</li>
 * <li>meetings.txt: one line for each of the last 5 meetings.</li>
 * </ul>
 * All file work runs on one background thread ("otv-diag"), never on the caller's thread; only the crash handler
 * writes synchronously. Nothing here ever contains the TV code, the phone secret or session ids: the report
 * removes them ({@link #scrub}).
 */
final class CrashLog {
    private static final String TAG = "OfficeTV";
    static final String CRASH = "last_crash.txt";
    static final String NOTES = "notes.txt";
    static final String PROBLEMS = "problems.txt";
    static final String EXITS = "exits.txt";
    static final String MEETING = "meeting.txt";
    static final String MEETINGS = "meetings.txt";
    private static final int MAX_NOTES = 20;
    private static final int MAX_PROBLEMS = 20;
    private static final int MAX_EXITS = 10;
    private static final int MAX_MEETINGS = 5;
    private static final int MAX_LINE = 200;
    private static final int MAX_REPORT = 1500;
    private static final int FRAMES = 12;
    static final int ANR_FRAMES = 25;
    private static final int ANR_TRACE_BYTES = 64 * 1024;
    private static final long RECENT_MS = 3L * 24 * 60 * 60 * 1000;
    /** "Last problem" on the home screen and problems7d in the status cover this long. */
    static final long WEEK_MS = 7L * 24 * 60 * 60 * 1000;
    /** The QR code on the Problem report holds at most this many characters. */
    static final int QR_MAX = 1200;
    static final String QR_PREFIX = "OTVR1:";
    /** The meeting breadcrumb's "last alive" is rewritten this often. */
    static final long HEARTBEAT_MS = 30000;
    /** A probe is posted to the main thread this often during a meeting ... */
    private static final long PROBE_MS = 2000;
    /** ... and a delay longer than this is noted as a frozen screen. */
    static final long STALL_MS = 1000;
    /** The main thread blocked this long: written into the breadcrumb at once (the process may not survive it). */
    private static final long STUCK_WRITE_MS = 5000;
    /** "Office TV restarted after a problem" stays on the home screen this long (or until the next meeting). */
    private static final long BANNER_MS = 30 * 60 * 1000L;
    /** onTrimMemory: one note per level this often at most. */
    private static final long TRIM_EVERY_MS = 10 * 60 * 1000L;

    private static volatile boolean installed;
    /** Guards every read-modify-write of the files (the IO thread and the crash handler). */
    private static final Object FILES = new Object();

    private static volatile Thread ioThread;
    private static final ScheduledThreadPoolExecutor IO = new ScheduledThreadPoolExecutor(1, r -> {
        Thread t = new Thread(r, "otv-diag");
        t.setDaemon(true);
        ioThread = t;
        return t;
    });

    private CrashLog() {}

    // ---------- the background thread ----------

    /** Runs r on the diagnostics thread (in order with every other write); never throws. */
    static void inBackground(Runnable r) {
        final Runnable safe = () -> {
            try {
                r.run();
            } catch (Throwable ignored) {
                // Logging must never break anything.
            }
        };
        try {
            IO.execute(safe);
        } catch (RejectedExecutionException e) {
            safe.run();
        }
    }

    /** Waits up to ms for the writes queued so far. False on timeout (or when called on the diagnostics thread). */
    static boolean flush(long ms) {
        if (Thread.currentThread() == ioThread) return false;
        try {
            IO.submit(() -> {}).get(ms, TimeUnit.MILLISECONDS);
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } catch (ExecutionException | TimeoutException | RuntimeException e) {
            return false;
        }
    }

    // ---------- Java crashes (synchronous) ----------

    /** Writes a short report for every uncaught exception, then lets the previous handler run. */
    static synchronized void install(Context c) {
        if (installed || c == null) return;
        installed = true;
        final Context ctx = app(c);
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                crashed(ctx, t, e);
            } catch (Throwable ignored) {
                // Never fail inside the crash handler.
            }
            if (prev != null) {
                prev.uncaughtException(t, e);
            } else {
                android.os.Process.killProcess(android.os.Process.myPid());
                System.exit(10);
            }
        });
    }

    /** The crash handler's work, on the crashing thread: last_crash.txt and a "crash" problem. */
    static void crashed(Context c, Thread t, Throwable e) {
        flush(300); // notes queued just before the crash
        File dir = dir(c);
        if (dir == null) return;
        long now = System.currentTimeMillis();
        try {
            write(new File(dir, CRASH), report(t, e));
        } catch (Throwable ignored) {
        }
        appendProblem(dir, now, "crash", "Office TV crashed: " + (e == null ? "unknown error" : oneLine(String.valueOf(e)))
                + " (thread " + (t == null ? "?" : t.getName()) + ")");
    }

    // ---------- notes and problems (asynchronous) ----------

    /** Remembers a non-fatal problem (one line; the same message twice in a row is counted, not repeated). */
    static void note(Context c, String msg) {
        final String line = oneLine(msg);
        logW(line);
        final Context a = app(c);
        if (a == null) return;
        final String at = stamp(System.currentTimeMillis());
        inBackground(() -> {
            File d = dir(a);
            if (d != null) appendNote(d, at, line);
        });
    }

    static void appendNote(File dir, String at, String line) {
        synchronized (FILES) {
            File f = new File(dir, NOTES);
            List<String> lines = lines(f);
            String entry = at + "  " + line;
            int last = lines.size() - 1;
            if (last >= 0) {
                String prevMsg = messageOf(lines.get(last));
                if (stripCount(prevMsg).equals(line)) {
                    entry = entry + " (x" + (countOf(prevMsg) + 1) + ")";
                    lines.remove(last);
                }
            }
            lines.add(entry);
            while (lines.size() > MAX_NOTES) lines.remove(0);
            writeLines(f, lines);
        }
    }

    /** A problem the TV owner should know about (shown as "Last problem", counted in problems7d). */
    static void problem(Context c, final String kind, final String text) {
        final Context a = app(c);
        logW("Problem " + kind + ": " + text);
        if (a == null) return;
        final long at = System.currentTimeMillis();
        inBackground(() -> {
            File d = dir(a);
            if (d != null) appendProblem(d, at, kind, text);
        });
    }

    static final class Problem {
        final long at;
        final String kind, text;

        Problem(long at, String kind, String text) {
            this.at = at;
            this.kind = kind;
            this.text = text;
        }

        String line() {
            return minute(at) + "  " + kind + "  " + text;
        }
    }

    static void appendProblem(File dir, long at, String kind, String text) {
        synchronized (FILES) {
            File f = new File(dir, PROBLEMS);
            List<String> lines = lines(f);
            lines.add(at + "\t" + word(kind) + "\t" + oneLine(text));
            while (lines.size() > MAX_PROBLEMS) lines.remove(0);
            writeLines(f, lines);
            summary = summarize(dir, parseProblems(lines));
        }
    }

    /** The problems on file, oldest first. */
    static List<Problem> problems(File dir) {
        synchronized (FILES) {
            return parseProblems(lines(new File(dir, PROBLEMS)));
        }
    }

    private static List<Problem> parseProblems(List<String> lines) {
        List<Problem> out = new ArrayList<>();
        for (String l : lines) {
            String[] p = l.split("\t", 3);
            if (p.length < 3) continue;
            try {
                out.add(new Problem(Long.parseLong(p[0]), p[1], p[2]));
            } catch (NumberFormatException ignored) {
            }
        }
        Collections.sort(out, (x, y) -> Long.compare(x.at, y.at));
        return out;
    }

    // ---------- what the home screen and the status show (from memory, no disk work) ----------

    private static final class Summary {
        final String dir;
        final Problem last;
        final long[] times;

        Summary(String dir, Problem last, long[] times) {
            this.dir = dir;
            this.last = last;
            this.times = times;
        }
    }

    private static volatile Summary summary;

    private static Summary summarize(File dir, List<Problem> ps) {
        long[] times = new long[ps.size()];
        for (int i = 0; i < times.length; i++) times[i] = ps.get(i).at;
        return new Summary(dir.getPath(), ps.isEmpty() ? null : ps.get(ps.size() - 1), times);
    }

    /** mayRead false: only what is already in memory (the first time it is loaded in the background instead). */
    private static Summary summary(Context c, boolean mayRead) {
        final File d = dir(c);
        if (d == null) return null;
        Summary s = summary;
        if (s != null && s.dir.equals(d.getPath())) return s;
        if (!mayRead) {
            inBackground(() -> summary(d));
            return null;
        }
        return summary(d);
    }

    private static Summary summary(File d) {
        synchronized (FILES) {
            Summary s = summarize(d, problems(d));
            summary = s;
            return s;
        }
    }

    /** Problems in the last 7 days (status field problems7d). Reads a small file the first time. */
    static int problems7d(Context c) {
        Summary s = summary(c, true);
        return s == null ? 0 : count(s.times, System.currentTimeMillis() - WEEK_MS);
    }

    static int problems7d(File dir, long now) {
        return count(summary(dir).times, now - WEEK_MS);
    }

    private static int count(long[] times, long since) {
        int n = 0;
        for (long t : times) if (t >= since) n++;
        return n;
    }

    /** Status field lastProblem: "2026-12-11 11:47 renderer-killed" (at most 160 chars), or "" if none. */
    static String lastProblemStatus(Context c) {
        Summary s = summary(c, true);
        return s == null ? "" : statusText(s.last);
    }

    static String statusText(Problem p) {
        if (p == null) return "";
        String s = minute(p.at) + " " + p.kind;
        return s.length() > 160 ? s.substring(0, 160) : s;
    }

    /** "Thu 11 Dec 11:47 · what happened" for a problem in the last 7 days, or null. Never reads a file. */
    static String lastProblemLine(Context c) {
        Summary s = summary(c, false);
        if (s == null || s.last == null || System.currentTimeMillis() - s.last.at > WEEK_MS) return null;
        String t = new SimpleDateFormat("EEE d MMM HH:mm", Locale.ENGLISH).format(new Date(s.last.at)) + " · " + s.last.text;
        return t.length() > 180 ? t.substring(0, 180) + "…" : t;
    }

    // ---------- the meeting breadcrumb (all Android versions) ----------

    /** One laptop or phone on the screen. */
    static final class Meeting {
        final long id;
        final String kind;
        final long started;
        volatile String path, decoder, webview = "";
        /** Office TV 5.1: who is sharing (the presenter's name, or the phone's name), "" if not known. */
        volatile String who = "";
        volatile long ramMb;
        volatile boolean lowRam;
        volatile int stalls;
        volatile long longestStallMs;

        Meeting(long id, String kind, long started, String path, String decoder) {
            this.id = id;
            this.kind = word(kind);
            this.started = started;
            this.path = word(path);
            this.decoder = field(decoder);
        }

        String line() {
            return "m=" + id + "|" + kind + "|" + started + "|" + path + "|" + decoder + "|" + field(webview) + "|" + ramMb
                    + "|" + (lowRam ? 1 : 0) + "|" + stalls + "|" + longestStallMs + "|" + field(who);
        }

        static Meeting parse(String line) {
            if (!line.startsWith("m=")) return null;
            String[] p = line.substring(2).split("\\|", -1);
            if (p.length < 10) return null;
            try {
                Meeting m = new Meeting(Long.parseLong(p[0]), p[1], Long.parseLong(p[2]), p[3], p[4]);
                m.webview = p[5];
                m.ramMb = Long.parseLong(p[6]);
                m.lowRam = "1".equals(p[7]);
                m.stalls = Integer.parseInt(p[8]);
                m.longestStallMs = Long.parseLong(p[9]);
                if (p.length > 10) m.who = p[10]; // 5.1+ (older breadcrumbs have 10 fields)
                return m;
            } catch (NumberFormatException e) {
                return null;
            }
        }

        String what() {
            return kind + ", " + path + (decoder.isEmpty() ? "" : " " + decoder) + (who.isEmpty() ? "" : ", by " + who);
        }
    }

    private static final Object MEET = new Object();
    private static final Map<Long, Meeting> ACTIVE = new LinkedHashMap<>();
    private static long nextMeeting = 1;
    private static volatile Context diagApp;
    private static ScheduledFuture<?> beat, probe;
    private static Handler main;
    /** Uptime when the pending main-thread probe was posted, 0 if none is pending. */
    private static volatile long probePostedAt;
    /** How long the main thread has been blocked (written into the breadcrumb), 0 if not. */
    private static volatile long stuckMs;

    /**
     * A laptop ("laptop") or phone ("phone") is now shown; path "webrtc" or "native", decoder its name if known.
     * Returns the id for {@link #meetingEnded}.
     */
    static long meetingStarted(Context c, String kind, String path, String decoder) {
        final Context a = app(c);
        final long now = System.currentTimeMillis();
        final Meeting m;
        synchronized (MEET) {
            m = new Meeting(nextMeeting++, kind, now, path, decoder);
            ACTIVE.put(m.id, m);
            diagApp = a;
            restartedAt = 0; // sharing again: the "restarted after a problem" banner has done its job
            startTimers();
        }
        inBackground(() -> {
            m.webview = field(webViewVersion(a));
            long[] mem = memory(a);
            if (mem != null) {
                m.ramMb = mem[0];
                m.lowRam = mem[2] != 0;
            }
            File d = dir(a);
            if (d != null) beatNow(d, now);
        });
        return m.id;
    }

    /** The picture of the newest meeting of this kind now comes this way ("webrtc" or "native" + decoder). */
    static void meetingPath(String kind, String path, String decoder) {
        Meeting m = null;
        synchronized (MEET) {
            for (Meeting x : ACTIVE.values()) if (x.kind.equals(kind)) m = x;
        }
        if (m == null) return;
        m.path = word(path);
        if (decoder != null && !decoder.isEmpty()) m.decoder = field(decoder);
        final Context a = diagApp;
        inBackground(() -> {
            File d = dir(a);
            if (d != null) beatNow(d, System.currentTimeMillis());
        });
    }

    /**
     * Office TV 5.1: who is sharing in this meeting (the presenter's name from the laptop, or the phone's name; never
     * an e-mail address), for the breadcrumb, the meeting summary and the Problem report.
     */
    static void meetingPresenter(long id, String who) {
        Meeting m;
        synchronized (MEET) {
            m = ACTIVE.get(id);
        }
        if (m == null) return;
        m.who = field(who);
        final Context a = diagApp;
        inBackground(() -> {
            File d = dir(a);
            if (d != null) beatNow(d, System.currentTimeMillis());
        });
    }

    /** The meeting ended normally (reason as in Prefs.lastCastEnd): no breadcrumb left, one summary line kept. */
    static void meetingEnded(Context c, long id, final String reason) {
        final Context a = app(c);
        final Meeting m;
        synchronized (MEET) {
            m = ACTIVE.remove(id);
            if (m == null) return;
            if (ACTIVE.isEmpty()) stopTimers();
        }
        final long now = System.currentTimeMillis();
        inBackground(() -> {
            File d = dir(a);
            if (d == null) return;
            beatNow(d, now);
            if (!"invalid".equals(reason) && !"cancelled".equals(reason)) appendMeeting(d, meetingLine(m, now, "ended: " + reason));
        });
    }

    static boolean meetingActive() {
        synchronized (MEET) {
            return !ACTIVE.isEmpty();
        }
    }

    /** Writes the breadcrumb for the meetings active now (deletes it when there are none). Diagnostics thread. */
    private static void beatNow(File d, long now) {
        List<Meeting> ms;
        synchronized (MEET) {
            ms = new ArrayList<>(ACTIVE.values());
        }
        writeBreadcrumb(d, ms, now, stuckMs);
    }

    static void writeBreadcrumb(File dir, List<Meeting> active, long alive, long stuck) {
        synchronized (FILES) {
            File f = new File(dir, MEETING);
            if (active.isEmpty()) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                return;
            }
            StringBuilder b = new StringBuilder();
            b.append("alive=").append(alive).append('\n').append("stuck=").append(stuck).append('\n');
            for (Meeting m : active) b.append(m.line()).append('\n');
            try {
                write(f, b.toString());
            } catch (IOException ignored) {
            }
        }
    }

    private static void startTimers() {
        if (beat == null) {
            beat = IO.scheduleWithFixedDelay(CrashLog::heartbeat, HEARTBEAT_MS, HEARTBEAT_MS, TimeUnit.MILLISECONDS);
        }
        if (probe == null && mainHandler() != null) {
            probe = IO.scheduleWithFixedDelay(CrashLog::probe, PROBE_MS, PROBE_MS, TimeUnit.MILLISECONDS);
        }
    }

    private static void stopTimers() {
        if (beat != null) beat.cancel(false);
        if (probe != null) probe.cancel(false);
        beat = null;
        probe = null;
        probePostedAt = 0;
        stuckMs = 0;
    }

    private static void heartbeat() {
        try {
            File d = dir(diagApp);
            if (d != null) beatNow(d, System.currentTimeMillis());
        } catch (Throwable ignored) {
            // A failing scheduled task would never run again.
        }
    }

    /** Diagnostics thread: is the main thread answering? (A frozen main thread freezes the TV picture too.) */
    private static void probe() {
        try {
            Handler h = mainHandler();
            if (h == null) return;
            final long now = SystemClock.uptimeMillis();
            long posted = probePostedAt;
            if (posted != 0) {
                long stuck = now - posted;
                if (stuck >= STUCK_WRITE_MS && stuckMs == 0) {
                    stuckMs = stuck;
                    heartbeat(); // written now: Android may end the process for it (ANR)
                }
                return;
            }
            probePostedAt = now;
            h.post(() -> {
                long delay = SystemClock.uptimeMillis() - now;
                probePostedAt = 0;
                boolean wasStuck = stuckMs != 0;
                stuckMs = 0;
                if (delay > STALL_MS) uiStalled(delay);
                if (wasStuck) inBackground(CrashLog::heartbeat);
            });
        } catch (Throwable ignored) {
        }
    }

    private static void uiStalled(long ms) {
        synchronized (MEET) {
            for (Meeting m : ACTIVE.values()) {
                m.stalls++;
                if (ms > m.longestStallMs) m.longestStallMs = ms;
            }
        }
        // Rounded, so a stall that keeps coming back is one counted line, not 20.
        note(diagApp, "Screen froze for about " + Math.max(1, Math.round(ms / 1000.0)) + " s (the app's main thread was busy).");
    }

    private static Handler mainHandler() {
        synchronized (MEET) {
            if (main == null) {
                try {
                    Looper l = Looper.getMainLooper();
                    if (l != null) main = new Handler(l);
                } catch (Throwable ignored) {
                }
            }
            return main;
        }
    }

    /** The summary line kept in meetings.txt. */
    static String meetingLine(Meeting m, long end, String how) {
        StringBuilder b = new StringBuilder();
        b.append(minute(m.started)).append(" to ").append(clock(end)).append(" (").append(duration(end - m.started)).append(")  ")
                .append(m.what());
        if (!m.webview.isEmpty()) b.append("  WebView ").append(m.webview);
        if (m.ramMb > 0) b.append("  RAM ").append(m.ramMb).append(" MB").append(m.lowRam ? " (low-RAM device)" : "");
        b.append("  ").append(how);
        if (m.stalls > 0) {
            b.append("  screen froze ").append(m.stalls).append("x, longest ").append(round1(m.longestStallMs / 1000.0)).append(" s");
        }
        return oneLine(b.toString());
    }

    static void appendMeeting(File dir, String line) {
        synchronized (FILES) {
            File f = new File(dir, MEETINGS);
            List<String> lines = lines(f);
            lines.add(line);
            while (lines.size() > MAX_MEETINGS) lines.remove(0);
            writeLines(f, lines);
        }
    }

    // ---------- process start: Android's exit reasons and the breadcrumb of a meeting that did not end ----------

    /** Wall-clock time of the problem behind the last restart (for the home screen banner), 0 if none. */
    private static volatile long restartedAt;
    private static volatile long restartSeenAt;
    private static volatile String restartKind = "laptop";

    /** "Office TV restarted after a problem at HH:MM": the time, or 0 when there is nothing to say (any more). */
    static long restartedAfterProblemAt() {
        long at = restartedAt;
        return at != 0 && System.currentTimeMillis() - restartSeenAt < BANNER_MS ? at : 0;
    }

    /** "laptop" or "phone": what was shown when Office TV stopped. */
    static String restartedKind() {
        return restartKind;
    }

    /**
     * At process start (OfficeTvApp.onCreate), in the background: records Android's exit reasons (Android 11+) and
     * checks for a meeting that never ended. If one is found, afterUncleanEnd runs on the main thread.
     */
    static void startupChecks(Context c, final Runnable afterUncleanEnd) {
        final Context a = app(c);
        if (a == null) return;
        inBackground(() -> {
            File d = dir(a);
            if (d == null) return;
            List<Exit> exits = recordExitReasons(a, d);
            long now = System.currentTimeMillis();
            Unclean u = uncleanEnd(d, now, webViewVersion(a), bootWallTime(), exits);
            problemsFromExits(d, exits);
            summary(d);
            if (u == null) return;
            if (u.laptop) {
                try {
                    Prefs.lastCastEnd(a, u.rebooted ? "tv-restarted" : "unexpected", u.lastAlive, u.who);
                } catch (RuntimeException ignored) {
                }
            }
            if (meetingActive()) return; // already sharing again: nothing to bring back or to say
            restartKind = u.laptop ? "laptop" : "phone";
            restartSeenAt = now;
            restartedAt = u.lastAlive;
            Handler h = mainHandler();
            if (h != null && afterUncleanEnd != null) h.post(afterUncleanEnd);
        });
    }

    /** What checkUncleanEnd found. */
    static final class Unclean {
        final long started, lastAlive;
        final boolean laptop, rebooted;
        final String text;
        /** 5.1: who shared from the laptop ("" if not known). */
        String who = "";

        Unclean(long started, long lastAlive, boolean laptop, boolean rebooted, String text) {
            this.started = started;
            this.lastAlive = lastAlive;
            this.laptop = laptop;
            this.rebooted = rebooted;
            this.text = text;
        }
    }

    /**
     * The breadcrumb of the last process, if it died during a meeting: a problem entry ("unexpected", or
     * "tv-restarted" if the whole TV restarted since), a meeting summary, and the breadcrumb is removed.
     * webviewNow: the web engine version now (a change means it was updated); bootWall: when the TV booted (wall
     * clock); exits: Android's exit reasons recorded at this start (the matching one is named and marked).
     */
    static Unclean uncleanEnd(File dir, long now, String webviewNow, long bootWall, List<Exit> exits) {
        long alive = 0, stuck = 0;
        List<Meeting> ms = new ArrayList<>();
        synchronized (FILES) {
            File f = new File(dir, MEETING);
            List<String> lines = lines(f);
            if (!f.exists()) return null;
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            for (String l : lines) {
                try {
                    if (l.startsWith("alive=")) alive = Long.parseLong(l.substring(6));
                    else if (l.startsWith("stuck=")) stuck = Long.parseLong(l.substring(6));
                } catch (NumberFormatException ignored) {
                }
                Meeting m = Meeting.parse(l);
                if (m != null) ms.add(m);
            }
        }
        if (ms.isEmpty()) return null;
        Meeting first = ms.get(0);
        boolean laptop = false;
        for (Meeting m : ms) if ("laptop".equals(m.kind)) laptop = true;
        if (alive <= 0) alive = first.started;
        boolean rebooted = bootWall > 0 && bootWall > alive;
        // Android's own reason (Android 11+): the main process ended between the last heartbeat and now.
        Exit why = null;
        if (exits != null) {
            for (Exit e : exits) {
                if (e.main && e.at >= alive - 5000 && e.at <= Math.max(now, alive + HEARTBEAT_MS * 2)) {
                    why = e;
                    break;
                }
            }
        }
        // A Java crash during the meeting was recorded by the crash handler already: same event, not a second problem.
        Problem crash = null;
        for (Problem p : problems(dir)) {
            if ("crash".equals(p.kind) && p.at >= first.started && p.at <= alive + HEARTBEAT_MS * 2) crash = p;
        }
        StringBuilder b = new StringBuilder();
        if (rebooted) b.append("Office TV stopped during a meeting because the TV restarted or lost power (");
        else if (crash != null) b.append("Office TV stopped during a meeting because it crashed (");
        else b.append("Stopped unexpectedly during a meeting (");
        b.append("started ").append(clock(first.started)).append(", last alive ").append(clock(alive));
        for (Meeting m : ms) b.append(", ").append(m.what());
        int before = WebViewInfo.major(first.webview), after = WebViewInfo.major(webviewNow);
        if (before > 0 && after > 0 && before != after) b.append(", WebView ").append(before).append('→').append(after);
        b.append(')');
        if (stuck > 0) b.append(". The screen had been frozen for ").append(Math.round(stuck / 1000.0)).append(" s");
        if (why != null) {
            why.matched = true;
            b.append(". Android: ").append(why.summary);
        }
        String text = oneLine(b.toString());
        if (crash == null) appendProblem(dir, alive, rebooted ? "tv-restarted" : "unexpected", text);
        for (Meeting m : ms) appendMeeting(dir, meetingLine(m, alive, rebooted ? "stopped: the TV restarted" : "stopped unexpectedly"));
        Unclean u = new Unclean(first.started, alive, laptop, rebooted, text);
        for (Meeting m : ms) if ("laptop".equals(m.kind) && !m.who.isEmpty()) u.who = m.who;
        return u;
    }

    /** Wall-clock time of the TV's last boot, 0 if unknown. */
    private static long bootWallTime() {
        try {
            return System.currentTimeMillis() - SystemClock.elapsedRealtime();
        } catch (Throwable t) {
            return 0;
        }
    }

    // ---------- Android's exit reasons (Android 11+) ----------

    /** One ApplicationExitInfo record. */
    static final class Exit {
        final long at;
        final int reason;
        /** The app's main process (not a web engine helper process). */
        final boolean main;
        /** One line for exits.txt / the report. */
        final String line;
        /** Short, for the problem text: "LOW_MEMORY, foreground service, pss 812 MB". */
        final String summary;
        String trace;
        boolean matched;

        Exit(long at, int reason, boolean main, String line, String summary) {
            this.at = at;
            this.reason = reason;
            this.main = main;
            this.line = line;
            this.summary = summary;
        }
    }

    static String reasonName(int r) {
        switch (r) {
            case 1: return "EXIT_SELF";
            case 2: return "SIGNALED";
            case 3: return "LOW_MEMORY";
            case 4: return "CRASH";
            case 5: return "CRASH_NATIVE";
            case 6: return "ANR";
            case 7: return "INITIALIZATION_FAILURE";
            case 8: return "PERMISSION_CHANGE";
            case 9: return "EXCESSIVE_RESOURCE_USAGE";
            case 10: return "USER_REQUESTED";
            case 11: return "USER_STOPPED";
            case 12: return "DEPENDENCY_DIED";
            case 13: return "OTHER";
            case 14: return "FREEZER";
            case 15: return "PACKAGE_STATE_CHANGE";
            case 16: return "PACKAGE_UPDATED";
            default: return "UNKNOWN(" + r + ")";
        }
    }

    static String importanceName(int i) {
        if (i <= 100) return "foreground";
        if (i <= 125) return "foreground service";
        if (i <= 200) return "visible";
        if (i <= 230) return "perceptible";
        if (i <= 300) return "service";
        if (i <= 325) return "top sleeping";
        if (i <= 350) return "heavy weight";
        if (i <= 400) return "cached";
        return "gone";
    }

    /** A problem kind for exit reasons the TV owner should hear about; null for normal ends (stop, update, ...). */
    static String problemKind(int reason) {
        switch (reason) {
            case 3: return "low-memory";
            case 4: return "crash";
            case 5: return "native-crash";
            case 6: return "anr";
            case 7:
            case 9: return "killed";
            case 12: return "webview-update";
            default: return null;
        }
    }

    static Exit exit(long at, int reason, int status, int importance, long pssKb, long rssKb, String process, boolean main,
            String description) {
        String name = reasonName(reason) + (reason == 2 ? " (signal " + status + ")" : "");
        StringBuilder s = new StringBuilder(name).append(", ").append(importanceName(importance));
        if (pssKb > 0) s.append(", pss ").append(pssKb / 1024).append(" MB");
        if (rssKb > 0) s.append(", rss ").append(rssKb / 1024).append(" MB");
        String line = stamp(at) + "  " + s + (main ? "" : "  [" + field(process) + "]")
                + (description == null || description.isEmpty() ? "" : "  " + description);
        return new Exit(at, reason, main, oneLine(line), s.toString());
    }

    /** Reads the exit reasons newer than the last start, keeps them in exits.txt and returns them (oldest first). */
    private static List<Exit> recordExitReasons(Context a, File d) {
        List<Exit> none = new ArrayList<>();
        if (sdk() < 30) return none;
        long seen = 0;
        try {
            seen = Prefs.exitSeenAt(a);
        } catch (RuntimeException ignored) {
        }
        long now = System.currentTimeMillis();
        List<Exit> exits;
        try {
            exits = Exits30.read(a, Math.max(seen, now - WEEK_MS));
        } catch (Throwable t) {
            note(a, "Exit reasons: " + t);
            return none;
        }
        long max = seen;
        for (Exit e : exits) {
            appendExit(d, e.line);
            if (e.trace != null) writeAnr(d, e);
            max = Math.max(max, e.at);
        }
        if (max > seen) {
            try {
                Prefs.setExitSeenAt(a, max);
            } catch (RuntimeException ignored) {
            }
        }
        return exits;
    }

    @TargetApi(30)
    private static final class Exits30 {
        static List<Exit> read(Context c, long after) {
            List<Exit> out = new ArrayList<>();
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return out;
            String pkg = c.getPackageName();
            List<ApplicationExitInfo> list = am.getHistoricalProcessExitReasons(pkg, 0, 10);
            if (list == null) return out;
            for (ApplicationExitInfo i : list) {
                if (i.getTimestamp() <= after) continue;
                String proc = i.getProcessName();
                Exit e = exit(i.getTimestamp(), i.getReason(), i.getStatus(), i.getImportance(), i.getPss(), i.getRss(), proc,
                        pkg.equals(proc), i.getDescription());
                if (i.getReason() == ApplicationExitInfo.REASON_ANR) e.trace = trace(i);
                out.add(e);
            }
            Collections.sort(out, (x, y) -> Long.compare(x.at, y.at));
            return out;
        }

        private static String trace(ApplicationExitInfo i) {
            try (InputStream in = i.getTraceInputStream()) {
                if (in == null) return null;
                return anrMainFrames(readAtMost(in, ANR_TRACE_BYTES), ANR_FRAMES);
            } catch (IOException | RuntimeException e) {
                return null;
            }
        }
    }

    /** From an ANR trace: the "main" thread's header line and its first frames, or null. */
    static String anrMainFrames(String trace, int frames) {
        if (trace == null) return null;
        String[] lines = trace.split("\n");
        StringBuilder b = null;
        int n = 0;
        for (String raw : lines) {
            String l = raw.replace("\r", "");
            if (b == null) {
                if (l.startsWith("\"main\"")) b = new StringBuilder(l.trim()).append('\n');
                continue;
            }
            if (l.trim().isEmpty()) break;
            String t = l.trim();
            if (t.startsWith("at ") || t.startsWith("native:") || t.startsWith("- ")) {
                b.append("  ").append(t).append('\n');
                if (++n >= frames) break;
            }
        }
        return b == null ? null : b.toString();
    }

    private static void writeAnr(File d, Exit e) {
        synchronized (FILES) {
            File f = new File(d, CRASH);
            // A Java crash written after this ANR is more useful: keep it.
            if (f.isFile() && f.lastModified() > e.at) return;
            String r = "Office TV not responding (ANR)\nTime: " + stamp(e.at) + "\n" + header() + "ANR: " + e.summary + "\n"
                    + e.trace;
            try {
                write(f, r);
            } catch (IOException ignored) {
            }
        }
    }

    static void appendExit(File dir, String line) {
        synchronized (FILES) {
            File f = new File(dir, EXITS);
            List<String> lines = lines(f);
            lines.add(line);
            while (lines.size() > MAX_EXITS) lines.remove(0);
            writeLines(f, lines);
        }
    }

    /** Exit reasons that were not a meeting ending: a problem each, unless the crash handler already has it. */
    private static void problemsFromExits(File d, List<Exit> exits) {
        for (Exit e : exits) {
            String kind = problemKind(e.reason);
            if (e.matched || !e.main || kind == null) continue;
            boolean known = false;
            if ("crash".equals(kind)) {
                for (Problem p : problems(d)) if ("crash".equals(p.kind) && Math.abs(p.at - e.at) < 60000) known = true;
            }
            if (!known) appendProblem(d, e.at, kind, "Android closed Office TV: " + e.summary);
        }
    }

    // ---------- memory ----------

    private static final Map<Integer, Long> TRIM_NOTED = new HashMap<>();

    /** OfficeTvApp.onTrimMemory: Android is short of memory. One note per level every 10 minutes at most. */
    static void trimMemory(Context c, final int level) {
        // 20 (UI_HIDDEN) only means our screens were left, not that memory is short.
        if (level < 10 || level == 20) return;
        long now = System.currentTimeMillis();
        synchronized (TRIM_NOTED) {
            Long last = TRIM_NOTED.get(level);
            if (last != null && now - last < TRIM_EVERY_MS) return;
            TRIM_NOTED.put(level, now);
        }
        final Context a = app(c);
        inBackground(() -> {
            long[] m = memory(a);
            String mem = m == null ? "free memory unknown" : m[1] + " MB of " + m[0] + " MB free"
                    + (m[3] != 0 ? ", Android is short of memory" : "");
            note(a, "Memory low (" + trimName(level) + "): " + mem + (meetingActive() ? ", during a meeting" : "") + ".");
        });
    }

    static String trimName(int level) {
        switch (level) {
            case 5: return "RUNNING_MODERATE";
            case 10: return "RUNNING_LOW";
            case 15: return "RUNNING_CRITICAL";
            case 20: return "UI_HIDDEN";
            case 40: return "BACKGROUND";
            case 60: return "MODERATE";
            case 80: return "COMPLETE";
            default: return "level " + level;
        }
    }

    /** {total MB, available MB, low-RAM device 0/1, short of memory now 0/1}, or null. */
    private static long[] memory(Context c) {
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return null;
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            return new long[] {mi.totalMem >> 20, mi.availMem >> 20, am.isLowRamDevice() ? 1 : 0, mi.lowMemory ? 1 : 0};
        } catch (Throwable t) {
            return null;
        }
    }

    // ---------- the Problem report ----------

    /**
     * The whole report as text, without the TV code, the phone secret or session ids. Reads files: call it on a
     * background thread ({@link #inBackground}).
     */
    static String report(Context c) {
        Context a = app(c);
        File d = dir(a);
        StringBuilder h = new StringBuilder(header());
        String wv = webViewVersion(a);
        h.append("WebView: ").append(wv == null ? "unknown" : wv).append('\n');
        long[] m = memory(a);
        if (m != null) {
            h.append("RAM: ").append(m[0]).append(" MB, ").append(m[1]).append(" MB free now")
                    .append(m[2] != 0 ? ", low-RAM device" : "").append('\n');
        }
        try {
            h.append("TV name: ").append(Prefs.tvName(a)).append('\n');
            // 5.1: who put the last screen on this TV ("Last share: Nikhil Diwakar, ended 11:47 (...)").
            String last = Prefs.lastShareLine(a);
            if (last != null) h.append(last).append('\n');
            // 5.3: the TV asks before it shows a laptop or phone; the last answer ("Allowed Nikhil Diwakar 11:42").
            h.append("Ask before showing: ").append(Prefs.approveEvery(a) ? "on" : "off").append('\n');
            String ans = Prefs.lastApproval(a);
            if (ans != null) h.append("Last answer at the TV: ").append(ans).append('\n');
        } catch (RuntimeException ignored) {
        }
        String r = d == null ? h.toString() : buildReport(h.toString(), d, System.currentTimeMillis());
        return scrub(r, secrets(a));
    }

    /** The report from the files in dir (header: the device lines, each ending in a newline). */
    static String buildReport(String header, File dir, long now) {
        StringBuilder b = new StringBuilder(4096);
        b.append("Office TV problem report ").append(minute(now)).append('\n').append(header);
        List<Problem> ps = problems(dir);
        b.append("== Problems (").append(count(summarize(dir, ps).times, now - WEEK_MS)).append(" in the last 7 days)\n");
        if (ps.isEmpty()) b.append("none\n");
        for (int i = ps.size() - 1; i >= 0; i--) b.append(ps.get(i).line()).append('\n');
        section(b, "Last meetings", newestFirst(lines(new File(dir, MEETINGS))));
        List<String> exits = newestFirst(lines(new File(dir, EXITS)));
        if (exits.isEmpty() && sdk() > 0 && sdk() < 30) exits.add("(Android 10 and older do not keep them)");
        section(b, "Android exit reasons", exits);
        String crash = read(new File(dir, CRASH));
        List<String> crashLines = new ArrayList<>();
        if (crash != null) for (String l : crash.trim().split("\n")) if (!l.trim().isEmpty()) crashLines.add(l);
        section(b, "Last crash", crashLines);
        section(b, "Notes (newest first)", newestFirst(lines(new File(dir, NOTES))));
        return b.toString();
    }

    private static void section(StringBuilder b, String title, List<String> lines) {
        b.append("== ").append(title).append('\n');
        if (lines.isEmpty()) b.append("none\n");
        for (String l : lines) b.append(l).append('\n');
    }

    private static List<String> newestFirst(List<String> l) {
        Collections.reverse(l);
        return l;
    }

    /** Strings that must never be shown: the TV code, the phone secret and the session on screen. */
    private static List<String> secrets(Context a) {
        List<String> s = new ArrayList<>();
        try {
            s.add(Prefs.pairCode(a));
        } catch (RuntimeException ignored) {
        }
        try {
            s.add(MirrorProtocol.base64UrlEncode(Prefs.phoneSecret(a)));
        } catch (RuntimeException ignored) {
        }
        try {
            String cur = CastActivity.currentSession();
            if (!cur.isEmpty()) s.add(cur);
        } catch (RuntimeException ignored) {
        }
        return s;
    }

    private static final Pattern URL_FRAGMENT = Pattern.compile("(https?://[^\\s#]*)#\\S*");
    private static final Pattern KEY_VALUE = Pattern.compile("(?i)\\b(code|session|secret|token|key|[sck])=([^&\\s\"',;)]+)");
    private static final Pattern CODE_WORD = Pattern.compile("(?i)\\b(code)\\b(\\s*[:=#]?\\s*)([A-Za-z0-9-]*[0-9][A-Za-z0-9-]*)");
    private static final Pattern LONG_TOKEN = Pattern.compile("[A-Za-z0-9_-]{40,}");
    /** Session ids: 12-32 of [a-z0-9] with a digit and a letter, or 16 letters (the website's ids are 16 chars). */
    private static final Pattern SESSION_LIKE =
            Pattern.compile("\\b(?=[a-z0-9]*[0-9])(?=[a-z0-9]*[a-z])[a-z0-9]{12,32}\\b|\\b[a-z]{16}\\b");

    /** Removes the TV code, secrets and session ids (known ones exactly, and anything that looks like one). */
    static String scrub(String s, List<String> secrets) {
        if (s == null) return null;
        List<String> shortOnes = new ArrayList<>();
        for (String k : secrets) {
            if (k == null || k.isEmpty()) continue;
            if (k.length() >= 8) s = s.replace(k, "[secret]");
            else shortOnes.add(k);
        }
        s = URL_FRAGMENT.matcher(s).replaceAll("$1#…");
        s = KEY_VALUE.matcher(s).replaceAll("$1=…");
        s = CODE_WORD.matcher(s).replaceAll("$1$2####");
        s = LONG_TOKEN.matcher(s).replaceAll("[secret]");
        s = SESSION_LIKE.matcher(s).replaceAll("[id]");
        // The 4-digit TV code as a word of its own (not inside a date, a time or a version number).
        for (String k : shortOnes) {
            s = s.replaceAll("(?<![0-9A-Za-z.:-])" + Pattern.quote(k) + "(?![0-9A-Za-z:-]|\\.[0-9])", "####");
        }
        return s;
    }

    /**
     * A compact copy of the report for the QR code: "OTVR1:" + base64url(zlib(text)), at most 1200 chars. When the
     * report is too long, the oldest notes go first, then the end of the crash, exit reasons, meetings, problems.
     */
    static String compact(String report) {
        List<String> head = new ArrayList<>();
        List<List<String>> secs = new ArrayList<>();
        List<String> cur = head;
        for (String raw : report.split("\n")) {
            String l = raw.replaceAll("\\s{2,}", " ").trim();
            if (l.isEmpty()) continue;
            if (l.startsWith("== ")) {
                cur = new ArrayList<>();
                secs.add(cur);
            }
            cur.add(l);
        }
        // Which section loses lines first, and how many lines (title included) each keeps at least.
        String[] order = {"== Notes", "== Last crash", "== Android exit", "== Last meetings", "== Problems"};
        int[] keep = {1, 4, 1, 2, 2};
        String text = join(head, secs);
        String enc = encode(text);
        while (enc.length() > QR_MAX) {
            boolean dropped = false;
            for (int i = 0; i < order.length && !dropped; i++) {
                for (List<String> s : secs) {
                    if (!s.isEmpty() && s.get(0).startsWith(order[i]) && s.size() > keep[i]) {
                        s.remove(s.size() - 1);
                        dropped = true;
                        break;
                    }
                }
            }
            if (dropped) {
                text = join(head, secs);
            } else {
                text = text.substring(0, Math.max(0, text.length() * 9 / 10)) + "…";
            }
            enc = encode(text);
        }
        return enc;
    }

    private static String join(List<String> head, List<List<String>> secs) {
        StringBuilder b = new StringBuilder();
        for (String l : head) b.append(l).append('\n');
        for (List<String> s : secs) for (String l : s) b.append(l).append('\n');
        return b.toString();
    }

    static String encode(String text) {
        byte[] in;
        try {
            in = text.getBytes("UTF-8");
        } catch (IOException e) {
            in = text.getBytes();
        }
        Deflater d = new Deflater(Deflater.BEST_COMPRESSION);
        try {
            d.setInput(in);
            d.finish();
            ByteArrayOutputStream out = new ByteArrayOutputStream(in.length / 2 + 64);
            byte[] buf = new byte[4096];
            while (!d.finished()) {
                int n = d.deflate(buf);
                out.write(buf, 0, n);
            }
            return QR_PREFIX + MirrorProtocol.base64UrlEncode(out.toByteArray());
        } finally {
            d.end();
        }
    }

    /** The report text back from a QR code ("OTVR1:..."), or null. (Developers: see README, Problem report.) */
    static String decode(String qr) {
        if (qr == null || !qr.startsWith(QR_PREFIX)) return null;
        byte[] z = MirrorProtocol.base64UrlDecode(qr.substring(QR_PREFIX.length()));
        if (z == null) return null;
        Inflater inf = new Inflater();
        try {
            inf.setInput(z);
            ByteArrayOutputStream out = new ByteArrayOutputStream(z.length * 4);
            byte[] buf = new byte[4096];
            while (!inf.finished()) {
                int n = inf.inflate(buf);
                if (n == 0 && (inf.needsInput() || inf.needsDictionary())) break;
                out.write(buf, 0, n);
            }
            return out.toString("UTF-8");
        } catch (DataFormatException | IOException e) {
            return null;
        } finally {
            inf.end();
        }
    }

    /** Forgets the problem log (Clear on the Problem report). The breadcrumb of a running meeting stays. */
    static void clear(Context c) {
        final Context a = app(c);
        inBackground(() -> {
            File d = dir(a);
            if (d == null) return;
            synchronized (FILES) {
                for (String n : new String[] {CRASH, NOTES, PROBLEMS, EXITS, MEETINGS}) {
                    //noinspection ResultOfMethodCallIgnored
                    new File(d, n).delete();
                }
                summary = summarize(d, new ArrayList<Problem>());
            }
            restartedAt = 0;
        });
    }

    // ---------- the older read helpers ----------

    /** The last crash report (short), or null if there is none. */
    static String last(Context c) {
        File d = dir(c);
        if (d == null) return null;
        String s = read(new File(d, CRASH));
        if (s == null || s.trim().isEmpty()) return null;
        s = s.trim();
        return s.length() > MAX_REPORT ? s.substring(0, MAX_REPORT) + "…" : s;
    }

    /** One line about a crash from the last 3 days ("time  Exception: message"), or null. */
    static String lastLine(Context c) {
        File d = dir(c);
        if (d == null) return null;
        File f = new File(d, CRASH);
        if (!f.isFile() || System.currentTimeMillis() - f.lastModified() > RECENT_MS) return null;
        String s = read(f);
        if (s == null) return null;
        String time = "", error = null;
        boolean header = true;
        for (String l : s.split("\n")) {
            if (l.startsWith("Time: ")) time = l.substring(6).trim();
            if (!header && !l.trim().isEmpty()) {
                error = l.trim();
                break;
            }
            // The exception line comes right after the "Model: " header line (see report()).
            if (l.startsWith("Model: ")) header = false;
        }
        if (error == null) return null;
        String out = (time + "  " + error).trim();
        return out.length() > 160 ? out.substring(0, 160) + "…" : out;
    }

    /** The recent notes, oldest first, or null if there are none. */
    static String notes(Context c) {
        File d = dir(c);
        if (d == null) return null;
        String s = read(new File(d, NOTES));
        return s == null || s.trim().isEmpty() ? null : s.trim();
    }

    static String report(Thread t, Throwable e) {
        StringBuilder b = new StringBuilder(1024);
        b.append("Office TV crash\n");
        b.append("Time: ").append(now()).append('\n');
        b.append("Thread: ").append(t == null ? "?" : t.getName()).append('\n');
        b.append(header());
        appendTrace(b, e, FRAMES);
        Throwable root = e;
        for (int i = 0; i < 10 && root != null && root.getCause() != null && root.getCause() != root; i++) {
            root = root.getCause();
        }
        if (root != null && root != e) {
            b.append("Caused by: ");
            appendTrace(b, root, 6);
        }
        return b.toString();
    }

    /** "App: ...\nAndroid: ...\nModel: ...\n" (works where android.os.Build is not available, e.g. JVM tests). */
    private static String header() {
        StringBuilder b = new StringBuilder();
        b.append("App: ").append(BuildConfig.VERSION_NAME).append(" (").append(BuildConfig.VERSION_CODE).append(")\n");
        try {
            b.append("Android: ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append(")\n");
        } catch (Throwable t) {
            b.append("Android: ?\n");
        }
        try {
            b.append("Model: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append('\n');
        } catch (Throwable t) {
            b.append("Model: ?\n");
        }
        return b.toString();
    }

    private static void appendTrace(StringBuilder b, Throwable e, int frames) {
        if (e == null) {
            b.append("(unknown error)\n");
            return;
        }
        b.append(oneLine(String.valueOf(e))).append('\n');
        StackTraceElement[] st = e.getStackTrace();
        for (int i = 0; st != null && i < st.length && i < frames; i++) b.append("  at ").append(st[i]).append('\n');
    }

    // ---------- small helpers ----------

    static int sdk() {
        try {
            return Build.VERSION.SDK_INT;
        } catch (Throwable t) {
            return 0;
        }
    }

    private static String webViewVersion(Context c) {
        try {
            return c == null ? null : WebViewInfo.version(c);
        } catch (Throwable t) {
            return null;
        }
    }

    private static void logW(String s) {
        try {
            Log.w(TAG, s);
        } catch (Throwable ignored) {
            // No Android log (JVM tests).
        }
    }

    private static Context app(Context c) {
        if (c == null) return null;
        try {
            Context a = c.getApplicationContext();
            return a != null ? a : c;
        } catch (RuntimeException e) {
            return c;
        }
    }

    private static File dir(Context c) {
        try {
            return c == null ? null : c.getFilesDir();
        } catch (RuntimeException e) {
            return null;
        }
    }

    static String oneLine(String s) {
        if (s == null) s = "null";
        s = s.replace('\r', ' ').replace('\n', ' ').replace('\t', ' ').trim();
        return s.length() > MAX_LINE ? s.substring(0, MAX_LINE) + "…" : s;
    }

    /** A breadcrumb field: one line, no separators. */
    private static String field(String s) {
        return s == null ? "" : oneLine(s).replace('|', '/');
    }

    private static String word(String s) {
        String v = field(s).replace(' ', '-');
        return v.isEmpty() ? "?" : v;
    }

    /** "2026-09-26 10:20:30  msg (x3)" -> "msg (x3)". */
    private static String messageOf(String line) {
        int i = line.indexOf("  ");
        return i < 0 ? line : line.substring(i + 2);
    }

    private static int countOf(String msg) {
        if (msg.endsWith(")")) {
            int i = msg.lastIndexOf(" (x");
            if (i >= 0) {
                try {
                    return Integer.parseInt(msg.substring(i + 3, msg.length() - 1));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return 1;
    }

    private static String stripCount(String msg) {
        if (msg.endsWith(")")) {
            int i = msg.lastIndexOf(" (x");
            if (i >= 0 && countOf(msg) > 1) return msg.substring(0, i);
        }
        return msg;
    }

    private static String now() {
        return stamp(System.currentTimeMillis());
    }

    static String stamp(long at) {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date(at));
    }

    static String minute(long at) {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(new Date(at));
    }

    static String clock(long at) {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date(at));
    }

    static String duration(long ms) {
        long s = Math.max(0, ms / 1000);
        if (s < 60) return s + " s";
        long min = s / 60;
        if (min < 60) return min + " min";
        return (min / 60) + " h " + (min % 60) + " min";
    }

    private static String round1(double v) {
        return String.valueOf(Math.round(v * 10) / 10.0);
    }

    private static List<String> lines(File f) {
        List<String> out = new ArrayList<>();
        String s = read(f);
        if (s != null) for (String l : s.split("\n")) if (!l.isEmpty()) out.add(l);
        return out;
    }

    private static void writeLines(File f, List<String> lines) {
        StringBuilder b = new StringBuilder();
        for (String l : lines) b.append(l).append('\n');
        try {
            write(f, b.toString());
        } catch (IOException ignored) {
        }
    }

    private static String read(File f) {
        if (f == null || !f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) {
            return readAtMost(in, 64 * 1024);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private static String readAtMost(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while (out.size() < max && (n = in.read(buf, 0, Math.min(buf.length, max - out.size()))) > 0) out.write(buf, 0, n);
        return out.toString("UTF-8");
    }

    /** Writes via a temp file + rename so a crash mid-write never leaves half a file. */
    private static void write(File f, String s) throws IOException {
        File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
        try (OutputStream out = new FileOutputStream(tmp)) {
            out.write(s.getBytes("UTF-8"));
        }
        if (!tmp.renameTo(f)) {
            try (OutputStream out = new FileOutputStream(f)) {
                out.write(s.getBytes("UTF-8"));
            }
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
        }
    }
}
