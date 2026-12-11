package com.nikhil.officetv.line;

import org.json.JSONObject;

import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/** LineModel (Office TV 4.9+ "Many laptops") on a plain JVM with a fake clock. */
public final class LineModelTest {
    private static int pass, fail;
    private static long now = 1760000000000L;

    private static void ok(boolean c, String name) {
        if (c) pass++;
        else fail++;
        System.out.println((c ? "  ok   " : "  FAIL ") + name);
    }

    private static void eq(Object want, Object got, String name) {
        boolean same = want == null ? got == null : want.equals(got);
        ok(same, same ? name : name + "  expected=" + want + " actual=" + got);
    }

    private static LineModel fresh() {
        LineModel m = new LineModel(() -> now, new Random(7));
        m.reset("4821");
        return m;
    }

    private static String t(int i) {
        return "ticket" + (100000 + i) + "ab";
    }

    private static int count(List<LineModel.Push> ps, String kind) {
        int n = 0;
        for (LineModel.Push p : ps) if (p.kind.equals(kind)) n++;
        return n;
    }

    private static LineModel.Push last(List<LineModel.Push> ps, String kind, String ticket) {
        LineModel.Push r = null;
        for (LineModel.Push p : ps) if (p.kind.equals(kind) && p.ticket.equals(ticket)) r = p;
        return r;
    }

    public static void main(String[] args) {
        codes();
        order();
        binding();
        turns();
        away();
        remote();
        walkIns();
        persistence();
        System.out.println("LineModelTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    static void codes() {
        System.out.println("-- personal codes");
        LineModel m = fresh();
        String[] c = m.codes();
        eq(10, c.length, "10 codes at once");
        Set<String> u = new HashSet<>();
        for (String x : c) {
            ok(x.length() == 6 && x.startsWith("4821"), "code " + x + " = TV code + 2 digits");
            u.add(x);
        }
        eq(10, u.size(), "suffixes are unique on this TV");
        eq(3, m.slotOf(c[3]), "slotOf");
        eq(-1, m.slotOf("482100x"), "slotOf unknown");
        String old = c[2];
        ok(m.renewSlot(2) && !old.equals(m.code(2)), "a free code can be renewed");
        // Codes are single-use: a person leaves, their slot gets a new code.
        m.join(5, t(1), "", true);
        String used = m.code(5);
        ok(!m.renewSlot(5), "a used code is not renewed by hand");
        m.leave(t(1));
        ok(!used.equals(m.code(5)), "the slot got a new code when its person left");
        Set<String> all = new HashSet<>();
        for (String x : m.codes()) all.add(x);
        eq(10, all.size(), "still unique");
        // Many leaves: never a duplicate, never the code just left.
        int same = 0, dup = 0;
        for (int i = 0; i < 200; i++) {
            String before = m.code(0);
            m.join(0, t(500 + i), "", true);
            m.leave(t(500 + i));
            if (before.equals(m.code(0))) same++;
            Set<String> s = new HashSet<>();
            for (String x : m.codes()) s.add(x);
            if (s.size() != 10) dup++;
        }
        eq(0, same, "200 people on one slot: always a new code");
        eq(0, dup, "and never a duplicate on the TV");
    }

    static void order() {
        System.out.println("-- order, called at once when free, the 11th is refused");
        LineModel m = fresh();
        LineModel.Join j = m.join(-1, t(1), "Ravi", true);
        eq("ok", j.status, "join on the TV code");
        eq(0, j.entry.slot, "gets the first free personal code");
        m.tick(true, true, false);
        eq(LineModel.State.CALLED, m.find(t(1)).state, "join while free: called at once");
        List<LineModel.Push> p = m.drain();
        LineModel.Push turn = last(p, "turn", t(1));
        ok(turn != null && turn.first && turn.ms == 60000, "a 'turn' push with the window");
        for (int i = 2; i <= 10; i++) m.join(-1, t(i), "", true);
        m.tick(true, true, false);
        eq(10, m.size(), "10 in the line");
        for (int i = 2; i <= 10; i++) eq(i, m.pos(m.find(t(i))), "number " + i + " by join order");
        eq("full", m.join(-1, t(11), "", true).status, "the 11th is refused: full");
        eq("Laptop 3", m.find(t(3)).label(), "without a name: Laptop N");
        eq("Ravi", m.find(t(1)).label(), "the name");
        eq("x y", LineModel.cleanName("  x \u0007\n y "), "names are cleaned");
        eq(40, LineModel.cleanName("abcdefghij".concat("abcdefghij").concat("abcdefghij").concat("abcdefghijklm")).length(), "at most 40");
        eq(null, LineModel.cleanName(" \t "), "empty name: none");
        p = m.drain();
        ok(count(p, "pos") >= 9, "position pushes for the waiting");
    }

    static void binding() {
        System.out.println("-- a personal code is bound to its ticket");
        LineModel m = fresh();
        eq("ok", m.join(4, t(1), "", true).status, "first join on code 4 binds it");
        eq("taken", m.join(4, t(2), "", true).status, "another ticket on that code is refused");
        eq("ok", m.join(4, t(1), "New name", true).status, "the same ticket again: ok (name update)");
        eq("New name", m.find(t(1)).name, "name updated");
        eq(1, m.size(), "still one entry");
        eq("taken", m.join(6, t(1), "", true).status, "the same ticket on another code: refused");
    }

    static void turns() {
        System.out.println("-- turns: presenter ends -> next called; missed turns");
        LineModel m = fresh();
        m.join(-1, t(1), "", true);
        m.join(-1, t(2), "", true);
        m.join(-1, t(3), "", true);
        m.tick(true, true, false);
        eq(LineModel.Admit.PRESENT, m.admit("sessiona0000001", t(1), false), "the called one may present");
        eq(LineModel.Admit.WAIT, m.admit("sessionb0000001", t(2), false), "a waiting one waits");
        eq(LineModel.Admit.BUSY, m.admit("sessionc0000001", "", false), "no ticket while a line exists: busy");
        m.started("sessiona0000001", t(1));
        eq(LineModel.State.PRESENTING, m.find(t(1)).state, "presenting");
        m.drain();
        m.tick(false, true, false);
        eq(null, m.called(), "nobody called while the presenter is live");
        // The laptop ends its own share: its seat is kept 3 s for "Share again with sound".
        m.ended("sessiona0000001", false);
        m.tick(true, true, false);
        eq(LineModel.State.ENDING, m.find(t(1)).state, "ended by the laptop: seat kept");
        eq(LineModel.Admit.PRESENT, m.admit("sessiona0000002", t(1), false), "re-share within the grace");
        now += LineModel.RESHARE_GRACE_MS;
        m.tick(true, true, false);
        eq(null, m.find(t(1)), "after the grace the turn is over");
        eq(LineModel.State.CALLED, m.find(t(2)).state, "presenter end calls the next");
        List<LineModel.Push> p = m.drain();
        ok(last(p, "turn", t(2)) != null, "turn push to number 2");
        // Turn repeats every 10 s.
        now += LineModel.TURN_REPEAT_MS;
        m.tick(true, true, false);
        LineModel.Push rep = last(m.drain(), "turn", t(2));
        ok(rep != null && !rep.first && rep.ms <= 50000, "turn repeated after 10 s with the time left: " + (rep == null ? -1 : rep.ms));
        // First miss: to the end of the line.
        now += 60000;
        m.tick(true, true, false);
        eq(m.size(), m.pos(m.find(t(2))), "first miss: moved to the end");
        eq(LineModel.State.WAITING, m.find(t(2)).state, "waiting again");
        eq(LineModel.State.CALLED, m.find(t(3)).state, "the next is called");
        // t3 misses: to the end; then t2 is called and misses a second time: removed.
        now += 60000;
        m.tick(true, true, false);
        eq(LineModel.State.CALLED, m.find(t(2)).state, "t2 called again");
        m.drain();
        now += 60000;
        m.tick(true, true, false);
        eq(null, m.find(t(2)), "second miss: removed");
        LineModel.Push rm = last(m.drain(), "removed", t(2));
        ok(rm != null && "skipped".equals(rm.why), "told 'removed: skipped'");
        // Presenter ended by the TV (Back): next at once.
        LineModel m2 = fresh();
        m2.join(-1, t(1), "", true);
        m2.join(-1, t(2), "", true);
        m2.tick(true, true, false);
        m2.started("s1aaaaaaaaaaaa", t(1));
        m2.ended("s1aaaaaaaaaaaa", true);
        m2.tick(true, true, false);
        eq(LineModel.State.CALLED, m2.find(t(2)).state, "Back on the TV: the next is called at once");
        // Leave.
        ok(m2.leave(t(2)) && m2.isEmpty(), "leave");
        ok(!m2.leave(t(2)), "leave twice: false");
        // Screen off: nobody called.
        LineModel m3 = fresh();
        m3.join(-1, t(1), "", true);
        m3.tick(true, false, false);
        eq(LineModel.State.WAITING, m3.find(t(1)).state, "screen off: nobody is called");
        m3.tick(false, true, true);
        eq(LineModel.State.WAITING, m3.find(t(1)).state, "a phone mirroring: nobody is called");
        eq(2, m3.pos(m3.find(t(1))), "a phone counts as place 1");
        m3.tick(true, true, false);
        eq(LineModel.State.CALLED, m3.find(t(1)).state, "free again: called");
        m3.startFailed("x");
        m3.started("s2aaaaaaaaaaaa", t(1));
        m3.startFailed("s2aaaaaaaaaaaa");
        eq(LineModel.State.CALLED, m3.find(t(1)).state, "a share that did not open: called again (window goes on)");
    }

    static void away() {
        System.out.println("-- beats, away, dropped, line expiry");
        LineModel m = fresh();
        m.join(-1, t(1), "", true);
        m.tick(true, true, false);
        m.started("s3aaaaaaaaaaaa", t(1));
        m.join(-1, t(2), "", true);
        m.join(-1, t(3), "", false);
        now += LineModel.AWAY_MS + 1000;
        m.beat(t(1));
        ok(m.away(m.find(t(2))), "no beat for 180 s: away (MQTT laptops)");
        ok(!m.away(m.find(t(3))), "a laptop without MQTT never beats: never away");
        m.beat(t(2));
        ok(!m.away(m.find(t(2))), "a beat: back");
        eq(null, m.beat("nobodyhere1234"), "beat of an unknown ticket: null");
        now += LineModel.AWAY_MS + LineModel.DROP_MS + 1000;
        m.beat(t(1));
        m.tick(false, true, false);
        eq(null, m.find(t(2)), "away for 15 min more: dropped");
        LineModel.Push rm = last(m.drain(), "removed", t(2));
        ok(rm != null && "expired".equals(rm.why), "told 'removed: expired'");
        ok(m.find(t(3)) != null, "the non-MQTT laptop stays");
        // Line expiry: 30 min with nothing live and no activity.
        LineModel e = fresh();
        e.join(-1, t(1), "", false); // laptops without MQTT: never dropped as away, only the line expires
        e.join(-1, t(2), "", false);
        e.pause();
        now += LineModel.IDLE_EXPIRE_MS - 1000;
        e.tick(true, true, false);
        eq(2, e.size(), "29 min: still there");
        now += 2000;
        e.tick(true, true, false);
        ok(e.isEmpty(), "30 min idle: expired");
        eq(2, count(e.drain(), "removed"), "everyone told");
    }

    static void remote() {
        System.out.println("-- the remote: call now, move, remove, pause, skip");
        LineModel m = fresh();
        for (int i = 1; i <= 4; i++) m.join(-1, t(i), "", true);
        m.tick(true, true, false);
        m.started("s4aaaaaaaaaaaa", t(1));
        ok(m.callNow(t(4)), "call now while someone presents: that turn must end");
        eq(2, m.pos(m.find(t(4))), "right behind the presenter");
        m.ended("s4aaaaaaaaaaaa", true);
        m.tick(true, true, false);
        eq(LineModel.State.CALLED, m.find(t(4)).state, "called next");
        ok(m.moveDown(t(2)), "move down");
        eq(3, m.pos(m.find(t(2))), "t2 now 3rd");
        ok(m.moveUp(t(2)), "move up");
        eq(2, m.pos(m.find(t(2))), "t2 back to 2nd");
        ok(!m.moveUp(t(2)), "cannot pass the one being called");
        m.pause();
        eq(LineModel.State.WAITING, m.find(t(4)).state, "pause: the call is taken back");
        ok(m.paused(), "paused");
        m.tick(true, true, false);
        eq(null, m.called(), "paused: nobody is called");
        ok(!m.callNow(t(3)), "call now with nothing live");
        m.tick(true, true, false);
        eq(LineModel.State.CALLED, m.find(t(3)).state, "call now works while paused");
        m.resume();
        ok(m.skip(), "skip the called one");
        eq(LineModel.State.WAITING, m.find(t(3)).state, "skip = a missed turn");
        ok(m.remove(t(2)), "remove");
        LineModel.Push rm = last(m.drain(), "removed", t(2));
        ok(rm != null && "removed".equals(rm.why), "told 'removed: removed'");
        m.clear("new-meeting");
        ok(m.isEmpty(), "clear");
        eq(2, count(m.drain(), "removed"), "new-meeting told to everyone left");
        m.setTurnMs(120000);
        eq(120000L, m.turnMs(), "turn window 120 s");
        m.setTurnMs(45000);
        eq(60000L, m.turnMs(), "other values: 60 s");
    }

    static void walkIns() {
        System.out.println("-- no ticket (older websites on the TV code) and live protection");
        LineModel m = fresh();
        eq(LineModel.Admit.PRESENT, m.admit("walkinaaaaaaaa", "", false), "idle TV: a walk-in presents");
        eq(LineModel.Admit.BUSY, m.admit("walkinaaaaaaaa", "", true), "something live: busy (a live presenter is never replaced)");
        m.started("walkinaaaaaaaa", "");
        eq("walkinaaaaaaaa", m.walkIn(), "the walk-in presents");
        eq(LineModel.Admit.PRESENT, m.admit("walkinaaaaaaaa", "", true), "its own session again");
        eq(LineModel.Admit.BUSY, m.admit("walkinbbbbbbbb", "", true), "another walk-in: busy");
        m.join(-1, t(1), "", true);
        m.tick(false, true, false);
        eq(2, m.pos(m.find(t(1))), "a laptop joining behind a walk-in is number 2");
        eq(LineModel.State.WAITING, m.find(t(1)).state, "and waits");
        m.ended("walkinaaaaaaaa", false);
        m.tick(true, true, false);
        eq(LineModel.State.CALLED, m.find(t(1)).state, "the walk-in ended: called");
        eq(LineModel.Admit.BUSY, m.admit("walkincccccccc", "", false), "someone called: a walk-in is busy");
        eq(LineModel.Admit.BUSY, m.admit("walkincccccccc", "unknownticket1", false), "an unknown ticket: like a walk-in");
    }

    static void persistence() {
        System.out.println("-- saved across a crash: toJson / restore");
        LineModel m = fresh();
        m.join(-1, t(1), "Ravi", true);
        m.join(-1, t(2), "", true);
        m.join(3, t(3), "Asha", false);
        m.tick(true, true, false);
        m.started("s5aaaaaaaaaaaa", t(1));
        m.setTurnMs(30000);
        String[] codes = m.codes();
        JSONObject j = m.toJson();
        LineModel r = new LineModel(() -> now, new Random(9));
        now += 60000;
        ok(r.restore(j.toString(), "4821"), "restored under 15 min");
        eq(3, r.size(), "3 people");
        for (int i = 0; i < 10; i++) eq(codes[i], r.code(i), "code " + i + " kept");
        eq(t(1), r.entries().get(0).ticket, "the last presenter is first");
        r.tick(true, true, false);
        eq(LineModel.State.CALLED, r.find(t(1)).state, "and called first");
        eq("Asha", r.find(t(3)).name, "names kept");
        eq(false, r.find(t(3)).mqtt, "mqtt flag kept");
        eq(30000L, r.turnMs(), "turn window kept");
        eq("taken", r.join(3, t(9), "", true).status, "bindings kept");
        LineModel old = new LineModel(() -> now, new Random(9));
        now += LineModel.RESTORE_MAX_MS;
        ok(!old.restore(j.toString(), "4821") && old.isEmpty(), "over 15 min: dropped");
        now -= LineModel.RESTORE_MAX_MS;
        ok(!new LineModel(() -> now, new Random(1)).restore(j.toString(), "9999"), "another TV code: dropped");
        LineModel bad = new LineModel(() -> now, new Random(1));
        ok(!bad.restore("{\"v\":1,\"tv\":\"4821\",\"savedAt\":" + now + ",\"suffix\":[1,2]", "4821") && bad.isEmpty(), "corrupt JSON: an empty line");
        ok(bad.codes().length == 10 && bad.codes()[0] != null, "with fresh codes");
        String partial = j.toString().replace("\"slot\":3", "\"slot\":0");
        LineModel bad2 = new LineModel(() -> now, new Random(1));
        ok(!bad2.restore(partial, "4821") && bad2.isEmpty(), "two people on one code: an empty line");
        ok(!new LineModel(() -> now, new Random(1)).restore("", "4821"), "nothing saved: empty");
    }
}
