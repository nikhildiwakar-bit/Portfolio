package com.nikhil.officetv;

import android.app.Activity;
import android.os.Handler;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * The line over the picture on the cast screen (Office TV 4.9+ line mode). Nothing covers the picture by default:
 * <ul>
 * <li>a 5 s chip when someone joins ("Asha joined · 2 waiting");</li>
 * <li>a hint for the double Back ("Press Back again to end Ravi's turn");</li>
 * <li>the line panel (long-press OK, MENU, INFO or GUIDE; on touch panels the tap bar): the right 35% of the screen,
 * translucent, with Call now / Move up / Move down / Remove per person, Skip while someone is called, Pause / Resume
 * and Close;</li>
 * <li>touch panels: a tap shows [Line (n)] [End turn] for 5 s (the tap still reaches the page).</li>
 * </ul>
 */
final class LinePanel {
    interface Host {
        /** End the current turn (the next person is called automatically). */
        void endTurn();
    }

    private static final long CHIP_MS = 5000;

    private final Activity a;
    private final FrameLayout root;
    private final UiKit kit;
    private final Handler ui;
    private final Host host;
    private TextView chip, hint;
    private LinearLayout touchBar;
    private Button touchLine;
    private ScrollView panel;
    private LinearLayout list;
    private String selected = "";
    private int seenJoin = -1;
    private final Runnable hideChip = () -> { if (chip != null) chip.setVisibility(View.GONE); };
    private final Runnable hideHint = () -> { if (hint != null) hint.setVisibility(View.GONE); };
    private final Runnable hideBar = () -> { if (touchBar != null) touchBar.setVisibility(View.GONE); };
    private final Runnable onLine = this::lineChanged;

    LinePanel(Activity a, FrameLayout root, UiKit kit, Handler ui, Host host) {
        this.a = a;
        this.root = root;
        this.kit = kit;
        this.ui = ui;
        this.host = host;
    }

    /** The views were added before the WebView: bring them above the picture (z order = add order). */
    void toFront() {
        View[] vs = {chip, hint, touchBar, panel};
        for (View v : vs) if (v != null) v.bringToFront();
    }

    void attach() {
        chip = kit.text("", 17, UiKit.FG, true);
        chip.setBackground(kit.rounded(0xCC0B1220, UiKit.ACCENT, 14, 1.5f));
        chip.setPadding(kit.dp(16), kit.dp(10), kit.dp(16), kit.dp(10));
        chip.setVisibility(View.GONE);
        FrameLayout.LayoutParams clp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
        clp.setMargins(0, kit.dp(20), kit.dp(20), 0);
        root.addView(chip, clp);

        hint = kit.text("", 20, UiKit.FG, true);
        hint.setGravity(Gravity.CENTER);
        hint.setBackground(kit.rounded(0xDD0B1220, UiKit.WARN, 14, 1.5f));
        hint.setPadding(kit.dp(22), kit.dp(14), kit.dp(22), kit.dp(14));
        hint.setVisibility(View.GONE);
        FrameLayout.LayoutParams hlp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        hlp.setMargins(0, 0, 0, kit.dp(40));
        root.addView(hint, hlp);

        touchBar = new LinearLayout(a);
        touchBar.setOrientation(LinearLayout.HORIZONTAL);
        touchLine = kit.button("Line", 16, false, v -> open());
        Button end = kit.button("End turn", 16, false, v -> host.endTurn());
        touchBar.addView(touchLine);
        LinearLayout.LayoutParams elp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        elp.setMargins(kit.dp(10), 0, 0, 0);
        touchBar.addView(end, elp);
        touchBar.setVisibility(View.GONE);
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END);
        tlp.setMargins(0, 0, kit.dp(20), kit.dp(20));
        root.addView(touchBar, tlp);

        panel = new ScrollView(a);
        panel.setBackgroundColor(0xE00B1220);
        list = new LinearLayout(a);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(kit.dp(20), kit.dp(18), kit.dp(20), kit.dp(18));
        panel.addView(list);
        panel.setVisibility(View.GONE);
        int w = Math.round(a.getResources().getDisplayMetrics().widthPixels * 0.35f);
        root.addView(panel, new FrameLayout.LayoutParams(w, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.END));

        QueueManager.addListener(onLine);
        seenJoin = QueueManager.snapshot(a).joinedSeq;
    }

    void detach() {
        QueueManager.removeListener(onLine);
        ui.removeCallbacks(hideChip);
        ui.removeCallbacks(hideHint);
        ui.removeCallbacks(hideBar);
    }

    boolean isOpen() {
        return panel != null && panel.getVisibility() == View.VISIBLE;
    }

    void open() {
        if (panel == null) return;
        touchBar.setVisibility(View.GONE);
        panel.setVisibility(View.VISIBLE);
        rebuild();
    }

    void close() {
        if (panel == null) return;
        panel.setVisibility(View.GONE);
        selected = "";
    }

    /** A short line over the picture for a few seconds. */
    void hint(String text, long ms) {
        if (hint == null) return;
        hint.setText(text);
        hint.setVisibility(View.VISIBLE);
        ui.removeCallbacks(hideHint);
        ui.postDelayed(hideHint, ms);
    }

    void hideHint() {
        hideHint.run();
    }

    /** Touch panels: [Line (n)] [End turn] for 5 s. */
    void showTouchBar() {
        if (touchBar == null || isOpen()) return;
        int n = Math.max(0, QueueManager.snapshot(a).rows.size() - 1);
        touchLine.setText("Line (" + n + ")");
        touchBar.setVisibility(View.VISIBLE);
        ui.removeCallbacks(hideBar);
        ui.postDelayed(hideBar, CHIP_MS);
    }

    /** The name of the person presenting, for "end <name>'s turn" ("" if not in the line). */
    String presenterName() {
        QueueManager.Snapshot s = QueueManager.snapshot(a);
        return s.presenter == null ? "" : s.presenter.label;
    }

    private void lineChanged() {
        QueueManager.Snapshot s = QueueManager.snapshot(a);
        if (seenJoin >= 0 && s.joinedSeq != seenJoin && !s.joinedText.isEmpty()) {
            chip.setText(s.joinedText);
            chip.setVisibility(View.VISIBLE);
            ui.removeCallbacks(hideChip);
            ui.postDelayed(hideChip, CHIP_MS);
        }
        seenJoin = s.joinedSeq;
        if (isOpen()) rebuild();
    }

    private void rebuild() {
        QueueManager.Snapshot s = QueueManager.snapshot(a);
        View focused = a.getCurrentFocus();
        String focusTag = focused != null && focused.getTag() instanceof String ? (String) focused.getTag() : "";
        list.removeAllViews();
        TextView title = kit.text("LINE" + (s.paused ? " · PAUSED" : ""), 14, UiKit.ACCENT, true);
        title.setLetterSpacing(0.14f);
        list.addView(title, fill(0, 0, 0, kit.dp(10)));
        if (s.rows.isEmpty()) list.addView(kit.text("Nobody is waiting.", 16, UiKit.MUTED, false), fill(0, 0, 0, kit.dp(10)));
        for (QueueManager.Row r : s.rows) {
            String what = "presenting".equals(r.state) ? "Now: " : "calling".equals(r.state) ? "Next: " : r.pos + ". ";
            String tail = "calling".equals(r.state) ? "calling " + clock(r.leftMs) : r.state;
            Button b = kit.button(what + r.label + "  " + r.code + "  " + tail, 15, false, v -> {
                selected = selected.equals(r.ticket) ? "" : r.ticket;
                rebuild();
            });
            b.setTag("row:" + r.ticket);
            b.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            if (r.away) b.setAlpha(0.6f);
            list.addView(b, fill(0, 0, 0, kit.dp(6)));
            if (r.ticket.equals(selected) && ("waiting".equals(r.state) || "away".equals(r.state))) {
                LinearLayout acts = new LinearLayout(a);
                acts.setOrientation(LinearLayout.VERTICAL);
                acts.setPadding(kit.dp(18), 0, 0, kit.dp(6));
                acts.addView(action("Call now", "call:" + r.ticket, () -> callNow(s, r)), fill(0, 0, 0, kit.dp(4)));
                acts.addView(action("Move up", "up:" + r.ticket, () -> QueueManager.moveUp(r.ticket)), fill(0, 0, 0, kit.dp(4)));
                acts.addView(action("Move down", "down:" + r.ticket, () -> QueueManager.moveDown(r.ticket)), fill(0, 0, 0, kit.dp(4)));
                acts.addView(action("Remove", "remove:" + r.ticket, () -> {
                    selected = "";
                    QueueManager.remove(r.ticket);
                }), fill(0, 0, 0, 0));
                list.addView(acts, fill(0, 0, 0, kit.dp(6)));
            }
        }
        if (s.called != null) list.addView(action("Skip " + s.called.label, "skip", QueueManager::skip), fill(0, kit.dp(10), 0, 0));
        list.addView(action(s.paused ? "Resume line" : "Pause line", "pause", () -> QueueManager.setPaused(!s.paused)),
                fill(0, kit.dp(10), 0, 0));
        list.addView(action("Close", "close", this::close), fill(0, kit.dp(10), 0, 0));
        View again = focusTag.isEmpty() ? null : list.findViewWithTag(focusTag);
        if (again == null && !selected.isEmpty()) again = list.findViewWithTag("call:" + selected);
        if (again == null) again = list.findViewWithTag("close");
        if (again != null) again.requestFocus();
    }

    private void callNow(QueueManager.Snapshot s, QueueManager.Row r) {
        selected = "";
        if (s.presenter == null) {
            QueueManager.callNow(r.ticket);
            return;
        }
        try {
            new android.app.AlertDialog.Builder(a)
                    .setTitle("End " + s.presenter.label + "'s turn?")
                    .setMessage(r.label + " is called right after.")
                    .setPositiveButton("End turn", (d, w) -> QueueManager.callNow(r.ticket))
                    .setNegativeButton("Cancel", null)
                    .show();
        } catch (RuntimeException e) {
            CrashLog.note(a, "Call now dialog: " + e);
        }
    }

    private Button action(String label, String tag, Runnable r) {
        Button b = kit.button(label, 15, false, v -> r.run());
        b.setTag(tag);
        return b;
    }

    static String clock(long ms) {
        long t = Math.max(0, (ms + 999) / 1000);
        return (t / 60) + ":" + (t % 60 < 10 ? "0" : "") + (t % 60);
    }

    private static LinearLayout.LayoutParams fill(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }
}
