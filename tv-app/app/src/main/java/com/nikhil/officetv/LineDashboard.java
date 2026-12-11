package com.nikhil.officetv;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.nikhil.officetv.relay.Pairing;

/**
 * The line on the TV's home screen in "Many laptops" mode (Office TV 4.9+): all 10 personal codes in large type (free
 * ones bright; OK on a free code gives it a new code), the line in order ("Now: Ravi 4821-37 presenting 12:04", "Next:
 * Asha 4821-52 calling 0:45", "3. Laptop 4821-08 waiting"; OK on a person: Call now, Move up, Move down, Remove), the
 * "Calling <name> <code> 0:58 [Skip] [Pause line]" banner between turns, Pause / Resume, the turn window (30 / 60 /
 * 120 s), New meeting, and, until a website that knows the line has contacted this TV, the rollout note.
 * Built by MainActivity; hidden in "One laptop at a time" mode.
 */
final class LineDashboard {
    private final Activity a;
    private final UiKit ui;
    private final Runnable newMeeting;
    private final Runnable onLine = this::refresh;
    private LinearLayout card, rows, codes, calling;
    private TextView sub, rollout, callingText, codesTitle;
    private Button pauseBtn, turnBtn, skipBtn, callPauseBtn;
    private String shownKey = "";

    LineDashboard(Activity a, UiKit ui, Runnable newMeeting) {
        this.a = a;
        this.ui = ui;
        this.newMeeting = newMeeting;
    }

    View build() {
        card = vbox();
        card.setBackground(ui.rounded(UiKit.CARD, UiKit.ACCENT_DARK, 18, 1.5f));
        card.setPadding(ui.dp(22), ui.dp(18), ui.dp(22), ui.dp(18));
        TextView eyebrow = ui.text("MANY LAPTOPS · LINE OF UP TO 10", 13, UiKit.ACCENT, true);
        eyebrow.setLetterSpacing(0.14f);
        card.addView(eyebrow, fill(0, 0, 0, ui.dp(4)));
        sub = ui.text("", 14, UiKit.MUTED, false);
        card.addView(sub, fill(0, 0, 0, ui.dp(10)));

        calling = new LinearLayout(a);
        calling.setOrientation(LinearLayout.HORIZONTAL);
        calling.setGravity(Gravity.CENTER_VERTICAL);
        calling.setBackground(ui.rounded(UiKit.CARD_HI, UiKit.WARN, 12, 1.5f));
        calling.setPadding(ui.dp(14), ui.dp(10), ui.dp(14), ui.dp(10));
        callingText = ui.text("", 18, UiKit.FG, true);
        calling.addView(callingText, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        skipBtn = ui.button("Skip", 15, false, v -> QueueManager.skip());
        calling.addView(skipBtn, wrap(ui.dp(8), 0, 0, 0));
        callPauseBtn = ui.button("Pause line", 15, false, v -> QueueManager.setPaused(true));
        calling.addView(callPauseBtn, wrap(ui.dp(8), 0, 0, 0));
        card.addView(calling, fill(0, 0, 0, ui.dp(12)));

        rollout = ui.text("", 14, UiKit.WARN, false);
        card.addView(rollout, fill(0, 0, 0, ui.dp(10)));

        codesTitle = ui.text("Personal codes: one per person, type it on the website", 15, UiKit.FG, true);
        card.addView(codesTitle, fill(0, 0, 0, ui.dp(6)));
        codes = vbox();
        card.addView(codes, fill(0, 0, 0, ui.dp(12)));

        card.addView(ui.text("Line", 15, UiKit.FG, true), fill(0, 0, 0, ui.dp(6)));
        rows = vbox();
        card.addView(rows, fill(0, 0, 0, ui.dp(12)));

        LinearLayout buttons = new LinearLayout(a);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        pauseBtn = ui.button("Pause line", 15, false, v -> QueueManager.setPaused(!QueueManager.snapshot(a).paused));
        turnBtn = ui.button("", 15, false, v -> {
            long t = QueueManager.snapshot(a).turnMs / 1000;
            QueueManager.setTurnWindow(a, t == 30 ? 60 : t == 60 ? 120 : 30);
        });
        Button meeting = ui.button("New meeting", 15, false, v -> confirmNewMeeting());
        buttons.addView(pauseBtn, wrap(0, 0, 0, 0));
        buttons.addView(turnBtn, wrap(ui.dp(8), 0, 0, 0));
        buttons.addView(meeting, wrap(ui.dp(8), 0, 0, 0));
        card.addView(buttons, fill(0, 0, 0, 0));
        refresh();
        return card;
    }

    void attach() {
        QueueManager.addListener(onLine);
        refresh();
    }

    void detach() {
        QueueManager.removeListener(onLine);
    }

    boolean shown() {
        return card != null && card.getVisibility() == View.VISIBLE;
    }

    void refresh() {
        if (card == null) return;
        QueueManager.Snapshot s = QueueManager.snapshot(a);
        card.setVisibility(s.line ? View.VISIBLE : View.GONE);
        if (!s.line) return;
        put(sub, "TV code " + s.tvCode + " (older websites, when the TV is free). The next person is called automatically"
                + (s.paused ? ". The line is paused." : "."));
        rollout.setVisibility(s.siteSeen ? View.GONE : View.VISIBLE);
        put(rollout, "Personal codes work with the updated Office TV website. Until then: TV code " + s.tvCode
                + ", one laptop at a time; others are told the TV is busy.");
        calling.setVisibility(s.called != null ? View.VISIBLE : View.GONE);
        if (s.called != null) put(callingText, "Calling " + s.called.label + "  " + s.called.code + "  " + LinePanel.clock(s.called.leftMs));
        put(pauseBtn, s.paused ? "Resume line" : "Pause line");
        put(turnBtn, "Turn: " + (s.turnMs / 1000) + " s");

        // Rebuild the lists only when they changed (the screen refreshes every second while someone is called).
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < s.codes.length; i++) key.append(s.codes[i]).append(s.used[i] ? '+' : '-');
        for (QueueManager.Row r : s.rows) key.append('|').append(r.ticket).append(r.state).append(r.pos).append(r.label);
        if (key.toString().equals(shownKey)) {
            updateTimes(s);
            return;
        }
        View focus = a.getCurrentFocus();
        String focusTag = focus != null && focus.getTag() instanceof String ? (String) focus.getTag() : "";
        shownKey = key.toString();
        codes.removeAllViews();
        LinearLayout row = null;
        for (int i = 0; i < s.codes.length; i++) {
            if (i % 5 == 0) {
                row = new LinearLayout(a);
                row.setOrientation(LinearLayout.HORIZONTAL);
                codes.addView(row, fill(0, 0, 0, ui.dp(6)));
            }
            final int slot = i;
            Button b = ui.button(Pairing.display(s.codes[i]), 26, false, v -> {
                if (!QueueManager.snapshot(a).used[slot]) QueueManager.renewSlot(slot);
            });
            b.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            b.setTag("code:" + i);
            b.setAlpha(s.used[i] ? 0.35f : 1f);
            b.setPadding(ui.dp(6), ui.dp(8), ui.dp(6), ui.dp(8));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(i % 5 == 0 ? 0 : ui.dp(4), 0, i % 5 == 4 ? 0 : ui.dp(4), 0);
            row.addView(b, lp);
        }
        rows.removeAllViews();
        if (s.rows.isEmpty()) rows.addView(ui.text("Nobody is in the line.", 15, UiKit.MUTED, false), fill(0, 0, 0, 0));
        for (QueueManager.Row r : s.rows) {
            Button b = ui.button(rowText(r), 15, false, v -> rowActions(r));
            b.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            b.setTag("row:" + r.ticket);
            if (r.away) b.setAlpha(0.6f);
            rows.addView(b, fill(0, 0, 0, ui.dp(4)));
        }
        if (!focusTag.isEmpty()) {
            View again = card.findViewWithTag(focusTag);
            if (again != null) again.requestFocus();
        }
    }

    private void updateTimes(QueueManager.Snapshot s) {
        for (QueueManager.Row r : s.rows) {
            View v = rows.findViewWithTag("row:" + r.ticket);
            if (v instanceof TextView) put((TextView) v, rowText(r));
        }
    }

    private static String rowText(QueueManager.Row r) {
        switch (r.state) {
            case "presenting": return "Now: " + r.label + "  " + r.code + "  presenting " + LinePanel.clock(r.sinceMs);
            case "calling": return "Next: " + r.label + "  " + r.code + "  calling " + LinePanel.clock(r.leftMs);
            default: return r.pos + ". " + r.label + "  " + r.code + "  " + r.state;
        }
    }

    private void rowActions(QueueManager.Row r) {
        if (!"waiting".equals(r.state) && !"away".equals(r.state)) return;
        String[] items = {"Call now", "Move up", "Move down", "Remove"};
        try {
            new AlertDialog.Builder(a).setTitle(r.label + "  " + r.code).setItems(items, (d, which) -> {
                switch (which) {
                    case 0: callNow(r); break;
                    case 1: QueueManager.moveUp(r.ticket); break;
                    case 2: QueueManager.moveDown(r.ticket); break;
                    default: QueueManager.remove(r.ticket);
                }
            }).setNegativeButton("Cancel", null).show();
        } catch (RuntimeException e) {
            CrashLog.note(a, "Line actions: " + e);
        }
    }

    private void callNow(QueueManager.Row r) {
        QueueManager.Snapshot s = QueueManager.snapshot(a);
        if (s.presenter == null) {
            QueueManager.callNow(r.ticket);
            return;
        }
        new AlertDialog.Builder(a).setTitle("End " + s.presenter.label + "'s turn?")
                .setMessage(r.label + " is called right after.")
                .setPositiveButton("End turn", (d, w) -> QueueManager.callNow(r.ticket))
                .setNegativeButton("Cancel", null).show();
    }

    private void confirmNewMeeting() {
        try {
            new AlertDialog.Builder(a).setTitle("Start a new meeting?")
                    .setMessage("Everyone leaves the line, and the TV code and all personal codes change.")
                    .setPositiveButton("New meeting", (d, w) -> newMeeting.run())
                    .setNegativeButton("Cancel", null).show();
        } catch (RuntimeException e) {
            CrashLog.note(a, "New meeting dialog: " + e);
        }
    }

    private static void put(TextView t, CharSequence text) {
        if (!android.text.TextUtils.equals(t.getText(), text)) t.setText(text);
    }

    private LinearLayout vbox() {
        LinearLayout l = new LinearLayout(a);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private static LinearLayout.LayoutParams fill(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private static LinearLayout.LayoutParams wrap(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }
}
