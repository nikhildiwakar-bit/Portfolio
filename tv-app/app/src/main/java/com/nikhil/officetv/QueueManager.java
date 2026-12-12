package com.nikhil.officetv;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import com.nikhil.officetv.line.LineModel;
import com.nikhil.officetv.relay.Pairing;
import com.nikhil.officetv.relay.RelayClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * "Many laptops (line of up to 10)" (Office TV 4.9+, PROTOCOL.md section 11): the Android side of {@link LineModel}.
 * Runs the "queue" command (join, beat, leave), decides with CastActivity's live protection whether a "cast start" may
 * present ({@link #admit}), learns when a share ends, moves the line on every second, sends the pushes to the laptops
 * (t2l, sealed with each person's key, on its own thread), keeps the line in Prefs (restored after a crash or power cut
 * if under 15 minutes old) and holds the TV code while a line exists. The model is touched only under {@link #LOCK};
 * RelayManager and CastActivity are only called outside it.
 */
final class QueueManager {
    private QueueManager() {}

    static final String BUSY_WALK_IN = "Someone is presenting on %s. Please wait until the TV is free, then share again.";
    static final String NOT_IN_LINE = "You are no longer in the line. Join again with a code shown on the TV.";
    static final String CODE_TAKEN = "This personal code is already used by another laptop. Use a free code shown on the TV.";
    static final String LINE_FULL = "The line for %s is full (10 laptops). Please try again when someone has finished.";
    static final String BUSY_PHONE_LINE = "Laptops are waiting in line for this TV. Try again when the line is empty.";
    private static final long TICK_MS = 1000;

    private static final Object LOCK = new Object();
    private static Handler main;
    private static final ExecutorService PUSH = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "otv-line-push");
        t.setDaemon(true);
        return t;
    });
    private static final ExecutorService SAVE = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "otv-line-save");
        t.setDaemon(true);
        return t;
    });
    private static final List<Runnable> listeners = new CopyOnWriteArrayList<>();

    private static Context app;
    private static LineModel model;
    private static String[] codesShown = new String[0];
    private static boolean ticking;
    /** The last "someone joined" line for the chip on the cast screen, and a counter that changes with it. */
    private static String joinedText = "";
    private static int joinedSeq;
    private static String lastSaved = "";

    private static final Runnable tick = new Runnable() {
        @Override
        public void run() {
            ticking = false;
            step();
        }
    };

    // ---------------------------------------------------------------- setup

    // ---------------------------------------------------------------- settings (Prefs; a memory store in JVM tests)

    /** Where the line's settings live: Prefs on a TV, memory in tests/jvm/app/CommandsTest. */
    interface Store {
        boolean lineMode();
        void setLineMode(boolean on);
        String tvCode();
        String tvName();
        int turnS();
        void setTurnS(int s);
        String saved();
        void save(String json);
        boolean siteSeen();
        void setSiteSeen();
    }

    private static volatile Store store;

    /** Tests only: settings in memory, and a fresh line. */
    static void useStore(Store s) {
        synchronized (LOCK) {
            store = s;
            model = null;
            lastSaved = "";
        }
    }

    private static Store store() {
        Store s = store;
        if (s != null) return s;
        final Context c = app;
        return new Store() {
            public boolean lineMode() { return Prefs.lineMode(c); }
            public void setLineMode(boolean on) { Prefs.setLineMode(c, on); }
            public String tvCode() { return Prefs.pairCode(c); }
            public String tvName() { return Prefs.tvName(c); }
            public int turnS() { return Prefs.turnWindowS(c); }
            public void setTurnS(int v) { Prefs.setTurnWindowS(c, v); }
            public String saved() { return Prefs.queueState(c); }
            public void save(String json) { Prefs.saveQueueState(c, json); }
            public boolean siteSeen() { return Prefs.queueSiteSeen(c); }
            public void setSiteSeen() { Prefs.setQueueSiteSeen(c, true); }
        };
    }

    /** False on a plain JVM (tests): no main looper, no relay manager. */
    private static boolean android() {
        return Looper.getMainLooper() != null;
    }

    /** On the main thread (at once where there is no main looper: JVM tests). */
    private static void post(Runnable r) {
        Looper ml = Looper.getMainLooper();
        if (ml == null) {
            r.run();
            return;
        }
        synchronized (LOCK) {
            if (main == null) main = new Handler(ml);
        }
        main.post(r);
    }

    private static void postDelayed(Runnable r, long ms) {
        Looper ml = Looper.getMainLooper();
        if (ml == null) return; // JVM tests move the line on by themselves
        synchronized (LOCK) {
            if (main == null) main = new Handler(ml);
        }
        main.postDelayed(r, ms);
    }

    private static void setApp(Context c) {
        if (app == null && c != null) app = c.getApplicationContext() != null ? c.getApplicationContext() : c;
    }

    /** The model, created (and the saved line restored) on first use. Caller holds LOCK. */
    private static LineModel model() {
        if (model == null) {
            model = new LineModel(System::currentTimeMillis, new SecureRandom());
            Store st = store();
            String tv = st.tvCode();
            boolean restored = st.lineMode() && model.restore(st.saved(), tv);
            model.setTurnMs(st.turnS() * 1000L);
            if (restored) {
                CrashLog.note(app, "Line restored: " + model.size() + " laptops.");
                DebugHooks.event("queue=restored n=" + model.size());
            }
        }
        return model;
    }

    /** Office TV's process started: restores the line (before the TV code's renewal is looked at) and starts ticking. */
    static void appStarted(Context c) {
        setApp(c);
        synchronized (LOCK) {
            model();
        }
        changed();
    }

    static boolean lineMode(Context c) {
        setApp(c);
        try {
            return store().lineMode();
        } catch (RuntimeException e) {
            return false; // no settings store (JVM tests)
        }
    }

    /** The personal codes the relay answers besides the TV code: all 10 in line mode, none otherwise. */
    static String[] slotCodes(Context c) {
        setApp(c);
        if (!lineMode(app)) return new String[0];
        synchronized (LOCK) {
            LineModel m = model();
            String tv = store().tvCode();
            if (!tv.equals(m.tvCode())) m.reset(tv);
            return m.codes();
        }
    }

    /** True while the line holds the TV code (people in it, or someone presenting through it): no after-meeting renewal. */
    static boolean holdsCode(Context c) {
        setApp(c);
        if (!lineMode(app)) return false;
        synchronized (LOCK) {
            return !model().isEmpty();
        }
    }

    /** True in line mode while people are in the line: a phone is refused (it would jump the line). */
    static boolean phoneBlocked() {
        if (!lineMode(app)) return false;
        synchronized (LOCK) {
            return !model().isEmpty();
        }
    }

    // ---------------------------------------------------------------- the "queue" command

    /** "queue" {action: join | beat | leave, ticket, name?, mqtt?} (PROTOCOL.md section 11). */
    static JSONObject command(Context c, JSONObject args, RelayClient.Origin from) throws JSONException {
        setApp(c);
        String action = args.optString("action", "");
        String ticket = args.optString("ticket", "");
        if (!validTicket(ticket)) return Actions.result(false, "Invalid line ticket. Please reload the page and try again.");
        try {
            if (!store().siteSeen()) {
                store().setSiteSeen();
                CrashLog.note(app, "A website that knows the line contacted this TV: personal codes work.");
                changed();
            }
        } catch (RuntimeException ignored) {
            // No settings store (JVM tests).
        }
        String tvName = store().tvName();
        String fromCode = from == null || from.code == null ? store().tvCode() : from.code;
        if (!lineMode(app)) return single(action, fromCode);
        int slot = from != null && from.personal() ? slotOf(fromCode) : -1;
        if (from != null && from.personal() && slot < 0) return refusedJoin(NOT_IN_LINE, "gone");
        JSONObject r;
        boolean tvFree = tvFree();
        boolean screen = screenOn();
        boolean phone = PhoneServer.current() != null;
        synchronized (LOCK) {
            LineModel m = model();
            switch (action) {
                case "join": {
                    int before = m.size();
                    LineModel.Join j = m.join(slot, ticket, args.optString("name", ""), args.optBoolean("mqtt", true));
                    if ("full".equals(j.status)) {
                        r = refusedJoin(String.format(LINE_FULL, tvName), "full");
                        break;
                    }
                    if ("taken".equals(j.status)) {
                        r = refusedJoin(CODE_TAKEN, "taken");
                        break;
                    }
                    m.tick(tvFree, screen, phone);
                    LineModel.Entry e = m.find(ticket);
                    if (e == null) {
                        r = refusedJoin(NOT_IN_LINE, "gone");
                        break;
                    }
                    if (m.size() > before && e.state == LineModel.State.WAITING) {
                        joinedSeq++;
                        joinedText = e.label() + " joined · " + waiting(m) + " waiting";
                    }
                    DebugHooks.event("queue=join code=" + e.code + " state=" + e.state + " pos=" + m.pos(e) + " of=" + m.of());
                    r = entryResult(m, e, tvName);
                    break;
                }
                case "beat": {
                    LineModel.Entry e = m.beat(ticket);
                    r = e == null ? Actions.result(false, NOT_IN_LINE) : entryResult(m, e, tvName);
                    break;
                }
                case "leave": {
                    boolean was = m.leave(ticket);
                    if (was) DebugHooks.event("queue=leave");
                    r = Actions.result(true, was ? "You left the line." : "You were not in the line.");
                    break;
                }
                default:
                    r = Actions.result(false, Commands.NOT_AVAILABLE);
            }
        }
        changed();
        return r;
    }

    /** A refused join still has data.queue, so the page knows this TV has the line (no fallback to the old start). */
    private static JSONObject refusedJoin(String msg, String why) throws JSONException {
        JSONObject q = new JSONObject();
        q.put("v", 1);
        q.put("mode", "line");
        q.put("state", "refused");
        q.put("why", why);
        return withQueue(Actions.result(false, msg), q);
    }

    /** One laptop at a time: "join" says whether the TV is free (the website then starts sharing), nothing waits. */
    private static JSONObject single(String action, String code) throws JSONException {
        if (!"join".equals(action)) {
            return "leave".equals(action) ? Actions.result(true, "You were not in the line.") : Actions.result(false, NOT_IN_LINE);
        }
        boolean phone = PhoneServer.current() != null;
        JSONObject q = new JSONObject();
        q.put("v", 1);
        q.put("mode", "single");
        q.put("code", code);
        if (phone || CastActivity.liveBlocking()) {
            q.put("state", "busy");
            JSONObject r = Actions.result(false, phone ? CastActivity.BUSY_PHONE : CastActivity.BUSY_LAPTOP);
            return withQueue(r, q);
        }
        q.put("state", "called");
        q.put("pos", 1);
        q.put("of", 1);
        return withQueue(Actions.result(true, "It is your turn."), q);
    }

    private static JSONObject withQueue(JSONObject r, JSONObject q) throws JSONException {
        JSONObject data = new JSONObject();
        data.put("queue", q);
        JSONObject st = Commands.statusOrNull(app);
        if (st != null) data.put("status", st);
        r.put("data", data);
        return r;
    }

    /** The ack of join / beat for a person in the line. Caller holds LOCK. */
    private static JSONObject entryResult(LineModel m, LineModel.Entry e, String tvName) throws JSONException {
        String msg;
        switch (e.state) {
            case CALLED: msg = "It is your turn."; break;
            case PRESENTING:
            case ENDING: msg = "You are presenting on " + tvName + "."; break;
            default: msg = "You are number " + m.pos(e) + " in line for " + tvName + ".";
        }
        return withQueue(Actions.result(true, msg), queueData(m, e));
    }

    /** data.queue (PROTOCOL.md section 11). Caller holds LOCK. */
    private static JSONObject queueData(LineModel m, LineModel.Entry e) throws JSONException {
        JSONObject q = new JSONObject();
        q.put("v", 1);
        q.put("mode", "line");
        String st = e.state == LineModel.State.CALLED ? "called"
                : e.state == LineModel.State.WAITING ? "waiting" : "presenting";
        q.put("state", st);
        q.put("pos", m.pos(e));
        q.put("of", m.of());
        q.put("code", e.code);
        q.put("turnMs", m.turnMs());
        if (e.state == LineModel.State.CALLED) q.put("left", m.turnLeft(e));
        q.put("beatMs", m.pos(e) <= 2 ? LineModel.BEAT_NEAR_MS : LineModel.BEAT_MS);
        q.put("paused", m.paused());
        return q;
    }

    private static int waiting(LineModel m) {
        int n = 0;
        for (LineModel.Entry e : m.entries()) if (e.state == LineModel.State.WAITING) n++;
        return n;
    }

    private static int slotOf(String code) {
        synchronized (LOCK) {
            return model().slotOf(code);
        }
    }

    static boolean validTicket(String t) {
        return t != null && t.matches("[a-z0-9]{12,32}");
    }

    // ---------------------------------------------------------------- "cast start" in line mode

    /**
     * THE decision for a "cast start" (Commands.cast, CastActivity.load): the live protection
     * ({@link CastActivity#startDecision(String, String)}: a live presenter is never replaced) and, in line mode, the
     * line's order: a ticket whose person is called presents; a waiting one gets QUEUED (its place); without a ticket
     * (older websites on the TV code) only when nothing is live, nobody is called and the line is empty.
     */
    static CastActivity.StartDecision admit(String session, String owner, String ticket) {
        CastActivity.StartDecision live = CastActivity.startDecision(session, owner);
        if (!lineMode(app)) return live;
        boolean tvLive = !tvFree();
        String tvName = store().tvName();
        synchronized (LOCK) {
            LineModel m = model();
            LineModel.Admit a = m.admit(session, ticket == null ? "" : ticket, tvLive);
            switch (a) {
                case PRESENT:
                    return live;
                case WAIT: {
                    LineModel.Entry e = m.find(ticket);
                    JSONObject q = null;
                    try {
                        q = queueData(m, e);
                    } catch (JSONException ignored) {
                    }
                    return CastActivity.StartDecision.queued("line: place " + m.pos(e),
                            "You are number " + m.pos(e) + " in line for " + tvName + ". Please wait for your turn.", q);
                }
                case BUSY:
                default:
                    return CastActivity.StartDecision.busy("line: " + (m.isEmpty() ? "TV busy" : m.size() + " in line"),
                            String.format(BUSY_WALK_IN, tvName));
            }
        }
    }

    /** An admitted "cast start" is opening its screen: that person presents now. */
    static void started(String session, String ticket) {
        started(session, ticket, "");
    }

    /**
     * The same, with the presenter's name from "cast start" (5.1+): a laptop that joined the line without a name shows
     * it on the line panel and dashboard instead of "Laptop N".
     */
    static void started(String session, String ticket, String presenter) {
        if (!lineMode(app)) return;
        synchronized (LOCK) {
            LineModel m = model();
            m.started(session, ticket);
            String n = LineModel.cleanName(presenter);
            LineModel.Entry e = ticket == null || ticket.isEmpty() ? null : m.find(ticket);
            if (n != null && e != null && (e.name == null || e.name.isEmpty())) e.name = n;
        }
        DebugHooks.event("queue=present session=" + session);
        changed();
    }

    /** The admitted share did not open (setup needed, refused while opening...). */
    static void startFailed(String session) {
        if (!lineMode(app)) return;
        synchronized (LOCK) {
            model().startFailed(session);
        }
        changed();
    }

    /**
     * A share ended on the TV (CastActivity.end). byTv: the TV ended it (Back, Call now, the screen hidden...): the next
     * person is called at once. Otherwise the laptop ended it: its seat is kept 3 s for "Share again with sound".
     */
    static void presenterEnded(Context c, String session, boolean byTv) {
        setApp(c);
        if (!lineMode(app)) return;
        synchronized (LOCK) {
            model().ended(session, byTv);
        }
        DebugHooks.event("queue=ended session=" + session + " byTv=" + byTv);
        post(QueueManager::step);
    }

    /** A phone stopped mirroring: the next person may be called. */
    static void tvFreed() {
        post(QueueManager::step);
    }

    // ---------------------------------------------------------------- the person at the TV

    static void setLineMode(Context c, boolean on) {
        setApp(c);
        store().setLineMode(on);
        List<LineModel.Push> p;
        synchronized (LOCK) {
            LineModel m = model();
            if (!on) m.clear("removed");
            p = m.drain();
            m.reset(store().tvCode());
        }
        send(p);
        CrashLog.note(app, on ? "Line mode on (many laptops)." : "Line mode off (one laptop at a time).");
        if (android()) RelayManager.slotsChanged(app);
        changed();
    }

    static void setTurnWindow(Context c, int seconds) {
        setApp(c);
        store().setTurnS(seconds);
        synchronized (LOCK) {
            model().setTurnMs(store().turnS() * 1000L);
        }
        changed();
    }

    static void setPaused(boolean paused) {
        synchronized (LOCK) {
            if (paused) model().pause();
            else model().resume();
        }
        DebugHooks.event("queue=" + (paused ? "paused" : "resumed"));
        changed();
    }

    /** "Call now": true if the presenter's turn must end first (the caller ends it; this person is called next). */
    static void callNow(String ticket) {
        boolean endCurrent;
        synchronized (LOCK) {
            endCurrent = model().callNow(ticket);
        }
        if (endCurrent && android()) CastActivity.endTurn();
        changed();
    }

    static void moveUp(String ticket) {
        act(m -> m.moveUp(ticket));
    }

    static void moveDown(String ticket) {
        act(m -> m.moveDown(ticket));
    }

    static void remove(String ticket) {
        act(m -> m.remove(ticket));
    }

    static void skip() {
        act(LineModel::skip);
    }

    /** OK on a free personal code: it gets a new one. */
    static void renewSlot(int slot) {
        act(m -> m.renewSlot(slot));
    }

    private interface Action {
        boolean run(LineModel m);
    }

    private static void act(Action a) {
        synchronized (LOCK) {
            a.run(model());
        }
        changed();
    }

    /**
     * The TV code is about to change (New TV code, another TV has it): everyone in the line is told "new-meeting". Returns
     * those pushes sealed with each person's (old) code, for RelayClient.stopAfter. Called by RelayManager.newCode.
     */
    static List<String> newMeeting(Context c, RelayClient client) {
        setApp(c);
        List<LineModel.Push> p;
        synchronized (LOCK) {
            if (model == null && !lineMode(app)) return Collections.emptyList();
            LineModel m = model();
            if (m.isEmpty()) return Collections.emptyList();
            m.clear("new-meeting");
            p = m.drain();
        }
        DebugHooks.event("queue=new-meeting n=" + p.size());
        List<String> out = new ArrayList<>();
        if (client != null) {
            for (LineModel.Push x : p) {
                String env = client.sealPush(x.code, x.body());
                if (env != null) out.add(env);
            }
        }
        return out;
    }

    /** The TV code changed: new personal codes. Called by RelayManager.newCode (holding its lock). */
    static void codeChanged(Context c, String tvCode) {
        setApp(c);
        synchronized (LOCK) {
            if (model == null && !lineMode(app)) return;
            model().reset(tvCode);
        }
        save();
        post(QueueManager::changed);
    }

    // ---------------------------------------------------------------- the line moves on

    /** Moves the line on (every second while it has people), sends pushes, saves, updates the screens. */
    /** The line was empty after the last step (see step()). */
    private static boolean lastStepEmpty = true;

    private static void step() {
        if (!lineMode(app)) {
            notifyListeners();
            return;
        }
        boolean tvFree = tvFree();
        boolean screen = screenOn();
        boolean phone = PhoneServer.current() != null;
        List<LineModel.Push> p;
        boolean empty;
        String calledCode = "";
        synchronized (LOCK) {
            LineModel m = model();
            // Compared with the last step, not only this one: a leave, Remove, Skip or the TV ending the last turn
            // empties the line before this step runs, and the after-meeting code renewal must still follow.
            m.tick(tvFree, screen, phone);
            p = m.drain();
            boolean nowEmpty = m.isEmpty();
            empty = nowEmpty && !lastStepEmpty;
            lastStepEmpty = nowEmpty;
            LineModel.Entry c = m.called();
            if (c != null) calledCode = c.code;
        }
        for (LineModel.Push x : p) {
            if ("turn".equals(x.kind) && x.first) DebugHooks.event("queue=call code=" + x.code + " ms=" + x.ms);
            if ("removed".equals(x.kind)) DebugHooks.event("queue=removed code=" + x.code + " why=" + x.why);
        }
        send(p);
        if (empty && app != null && android()) RelayManager.lineEmptied(app);
        if (!calledCode.isEmpty() || !p.isEmpty()) save();
        afterChange();
    }

    /** After a change from a command or the remote: move on at once (on the main thread). */
    private static void changed() {
        if (Looper.myLooper() == Looper.getMainLooper()) step();
        else post(QueueManager::step);
    }

    private static void afterChange() {
        String[] codes = slotCodesNow();
        boolean slots = !java.util.Arrays.equals(codes, codesShown);
        codesShown = codes;
        if (slots && app != null && android()) RelayManager.slotsChanged(app);
        save();
        boolean more;
        synchronized (LOCK) {
            more = model != null && (!model.isEmpty() || !model.walkIn().isEmpty());
        }
        if (more && !ticking) {
            ticking = true;
            postDelayed(tick, TICK_MS);
        }
        notifyListeners();
    }

    private static String[] slotCodesNow() {
        synchronized (LOCK) {
            return model == null ? new String[0] : model.codes();
        }
    }


    private static void save() {
        final String json;
        synchronized (LOCK) {
            if (model == null) return;
            JSONObject o = model.toJson();
            o.remove("savedAt");
            String key = o.toString();
            if (key.equals(lastSaved)) return;
            lastSaved = key;
            json = model.toJson().toString();
        }
        try {
            SAVE.execute(() -> {
                try {
                    store().save(json);
                } catch (RuntimeException e) {
                    CrashLog.note(app, "Line not saved: " + e);
                }
            });
        } catch (RejectedExecutionException ignored) {
        }
    }

    /** Sends pushes on the push thread, through the running relay client, sealed with each person's code. */
    private static void send(final List<LineModel.Push> pushes) {
        if (pushes.isEmpty() || !android()) return;
        try {
            PUSH.execute(() -> {
                RelayClient c = RelayManager.client();
                if (c == null) return;
                for (LineModel.Push p : pushes) {
                    int ntfy;
                    if ("turn".equals(p.kind)) ntfy = !p.first ? RelayClient.NTFY_NEVER : p.mqtt ? RelayClient.NTFY_IF_NO_BROKER : RelayClient.NTFY_ALSO;
                    else if ("removed".equals(p.kind)) ntfy = p.mqtt ? RelayClient.NTFY_IF_NO_BROKER : RelayClient.NTFY_ALSO;
                    else ntfy = RelayClient.NTFY_NEVER;
                    try {
                        c.push(p.code, p.body(), ntfy);
                    } catch (RuntimeException e) {
                        CrashLog.note(app, "Line push failed: " + e);
                    }
                }
            });
        } catch (RejectedExecutionException ignored) {
        }
    }

    private static boolean tvFree() {
        return !CastActivity.liveBlocking() && PhoneServer.current() == null;
    }

    private static boolean screenOn() {
        if (app == null) return true;
        try {
            android.os.PowerManager pm = (android.os.PowerManager) app.getSystemService(Context.POWER_SERVICE);
            return pm == null || pm.isInteractive();
        } catch (RuntimeException e) {
            return true;
        }
    }

    // ---------------------------------------------------------------- for the screens

    static void addListener(Runnable r) {
        if (r != null && !listeners.contains(r)) listeners.add(r);
    }

    static void removeListener(Runnable r) {
        listeners.remove(r);
    }

    private static void notifyListeners() {
        for (Runnable r : listeners) {
            try {
                r.run();
            } catch (RuntimeException e) {
                CrashLog.note(app, "Line view: " + e);
            }
        }
    }

    /** One person in the line as the screens show it. */
    static final class Row {
        String ticket, label, code, state;
        boolean away;
        int pos;
        long leftMs, sinceMs;
    }

    /** What the screens show (taken under the lock, used on the main thread). */
    static final class Snapshot {
        boolean line, paused, siteSeen;
        String tvCode = "";
        long turnMs;
        final List<Row> rows = new ArrayList<>();
        /** All 10 personal codes, by slot, and whether each is in use. */
        String[] codes = new String[0];
        boolean[] used = new boolean[0];
        Row called, presenter;
        int joinedSeq;
        String joinedText = "";
    }

    static Snapshot snapshot(Context c) {
        setApp(c);
        Snapshot s = new Snapshot();
        s.line = lineMode(app);
        s.siteSeen = store().siteSeen();
        s.tvCode = store().tvCode();
        if (!s.line) return s;
        long now = System.currentTimeMillis();
        synchronized (LOCK) {
            LineModel m = model();
            if (!s.tvCode.equals(m.tvCode())) m.reset(s.tvCode);
            s.paused = m.paused();
            s.turnMs = m.turnMs();
            s.codes = m.codes();
            s.used = new boolean[LineModel.SIZE];
            for (int i = 0; i < LineModel.SIZE; i++) s.used[i] = m.used(i);
            for (LineModel.Entry e : m.entries()) {
                Row r = new Row();
                r.ticket = e.ticket;
                r.label = e.label();
                r.code = Pairing.display(e.code);
                r.state = e.state == LineModel.State.WAITING ? (m.away(e) ? "away" : "waiting")
                        : e.state == LineModel.State.CALLED ? "calling" : "presenting";
                r.away = m.away(e);
                r.pos = m.pos(e);
                r.leftMs = m.turnLeft(e);
                r.sinceMs = e.startedAt > 0 ? now - e.startedAt : 0;
                s.rows.add(r);
                if (e.state == LineModel.State.CALLED) s.called = r;
                if (e.state == LineModel.State.PRESENTING || e.state == LineModel.State.ENDING) s.presenter = r;
            }
            s.joinedSeq = joinedSeq;
            s.joinedText = joinedText;
        }
        return s;
    }

    /** "line" in the status object: people in the line (0 in single mode). */
    static int lineCount() {
        if (!lineMode(app)) return 0;
        synchronized (LOCK) {
            return model().size();
        }
    }
}
