package com.nikhil.officetv;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioManager;
import android.media.MediaCodec;
import android.media.MediaFormat;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Button;
import android.widget.TextView;

import com.nikhil.officetv.mirror.KeyFramePolicy;
import com.nikhil.officetv.mirror.MirrorProtocol;

import java.lang.ref.WeakReference;
import java.nio.ByteBuffer;

/**
 * Full-screen phone mirror: decodes the phone's H.264 stream with MediaCodec straight onto a SurfaceView.
 * Tuned for latency, not smoothness: every frame is queued as soon as it arrives and rendered as soon as it is
 * decoded (no presentation-time pacing); a backlog is dropped up to the next key frame (PhoneServer.Session).
 * The phone's sound, if any, is played by the session (PhoneAudioPlayer); the remote's volume keys change it.
 */
public class PhoneMirrorActivity extends Activity implements SurfaceHolder.Callback {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private UiKit kit;
    private FrameLayout root;
    private SurfaceView video;
    private View overlay;
    private TextView overlayTitle, overlayText, overlayDots;
    /** 5.1.1: the waiting dots move while the overlay shows (a Handler, not an animator: CI turns animators off). */
    private int dotsStep;
    private final Runnable dotsTick = new Runnable() {
        @Override
        public void run() {
            if (overlay == null || overlay.getVisibility() != View.VISIBLE || ending) return;
            dotsStep = (dotsStep + 1) % 3;
            overlayDots.setText(dotsStep == 0 ? "\u25CF  \u25CB  \u25CB" : dotsStep == 1 ? "\u25CB  \u25CF  \u25CB"
                    : "\u25CB  \u25CB  \u25CF");
            ui.postDelayed(this, DOTS_MS);
        }
    };
    private static final long DOTS_MS = 400;
    private PhoneServer.Session session;
    private Surface surface;
    /** The running decoder thread; a thread whose loop sees another one here stops (it was replaced). */
    private volatile Thread decoder;
    /** The last stopped decoder thread: it may still be releasing its codec (a new one waits for it). */
    private Thread stoppedDecoder;
    /** The meeting breadcrumb (CrashLog) of this screen. */
    private long meetingId;
    /** stopDecoder on the main thread waits at most this long (Office TV 4.9; was 1.5 s). */
    private static final long STOP_WAIT_UI_MS = 200;
    private static final long STOP_WAIT_MS = 1500;
    private boolean ending, visible;
    private int videoW, videoH;
    /** 5.1: "<phone name> is sharing" (phones 5.1+ send their name), and the name shown for this session. */
    private PresenterBanner banner;
    private String shownPhone = "";
    /**
     * 5.3: "Ask before showing a laptop" (on by default) covers phones: the question on the TV ("Allow" / "Don't allow",
     * "Don't allow" focused, no answer in {@link #APPROVE_MS} = not allowed) before the phone's picture or sound.
     */
    static final long APPROVE_MS = 90000;
    private View approval;
    private TextView approvalTitle, approvalWho;
    private Button approvalDeny;
    private PhoneServer.Session asking;
    private final Runnable approvalTimeout = () -> answer("timeout");
    private static WeakReference<PhoneMirrorActivity> shown = new WeakReference<>(null);

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        kit = new UiKit(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        video = new SurfaceView(this);
        video.getHolder().addCallback(this);
        root.addView(video, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER));
        overlay = buildOverlay();
        root.addView(overlay, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        try {
            banner = new PresenterBanner(this, root, kit, ui);
        } catch (RuntimeException e) {
            banner = null;
            CrashLog.note(this, "Presenter banner: " + e);
        }
        root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            if (r - l != or - ol || b - t != ob - ot) layoutVideo();
        });
        approval = buildApproval();
        approval.setVisibility(View.GONE);
        root.addView(approval, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        immersive();
        shown = new WeakReference<>(this);
        meetingId = CrashLog.meetingStarted(this, "phone", "native", "");
        attach();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // A new phone replaced the old session: start over with the new one.
        PhoneServer.Session s = PhoneServer.current();
        if (s != null && s != session) {
            stopDecoder();
            hideApproval();
            session = null;
            ending = false;
            attach();
            startDecoderIfReady();
        }
    }

    private void attach() {
        PhoneServer.Session s = PhoneServer.current();
        if (s == null || s.ended) {
            ui.post(() -> end(false));
            return;
        }
        session = s;
        showOverlay("Connecting to the phone…", "The phone screen appears in a moment.");
        final PhoneServer.Session me = s;
        s.setListeners(() -> ui.post(() -> {
            MirrorProtocol.Config c = me.config();
            if (c != null && me == session) setVideoSize(c.width, c.height);
        }), () -> ui.post(() -> {
            if (me == session) end(true);
        }));
        MirrorProtocol.Config c = s.config();
        if (c != null) setVideoSize(c.width, c.height);
        shownPhone = "";
        if (banner != null) banner.hide();
        s.setDeviceListener(() -> ui.post(() -> showPhone(me)));
        DebugHooks.event("phone=screen opened");
        if (!s.approved) askApproval(s);
    }

    // ---------- 5.3: the question before the phone is shown ----------

    private View buildApproval() {
        FrameLayout scrim = new FrameLayout(this);
        scrim.setBackgroundColor(UiKit.SCRIM);
        scrim.setClickable(true);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setBackgroundColor(UiKit.CARD);
        box.setPadding(kit.dp(36), kit.dp(28), kit.dp(36), kit.dp(28));
        approvalTitle = kit.text("A phone wants to show its screen", 26, UiKit.FG, true);
        approvalTitle.setGravity(Gravity.CENTER);
        box.addView(approvalTitle);
        approvalWho = kit.text("", 17, UiKit.MUTED, false);
        approvalWho.setGravity(Gravity.CENTER);
        box.addView(approvalWho, margins(0, kit.dp(6)));
        TextView text = kit.text("Nothing of the phone is shown before Allow.", 17, UiKit.MUTED, false);
        text.setGravity(Gravity.CENTER);
        box.addView(text, margins(0, kit.dp(10)));
        LinearLayout btns = new LinearLayout(this);
        btns.setOrientation(LinearLayout.HORIZONTAL);
        btns.setGravity(Gravity.CENTER);
        Button allow = kit.button("Allow", 18, true, v -> answer("allowed"));
        approvalDeny = kit.button("Don't allow", 18, false, v -> answer("denied"));
        LinearLayout.LayoutParams al = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        al.rightMargin = kit.dp(16);
        btns.addView(allow, al);
        btns.addView(approvalDeny);
        box.addView(btns, margins(0, kit.dp(22)));
        TextView hint = kit.text("Move to Allow with the arrows and press OK. Back refuses.", 15, UiKit.MUTED, false);
        hint.setGravity(Gravity.CENTER);
        box.addView(hint, margins(0, kit.dp(14)));
        scrim.addView(box, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        return scrim;
    }

    private LinearLayout.LayoutParams margins(int left, int top) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = left;
        lp.topMargin = top;
        return lp;
    }

    /** Shows the question for this phone; "Don't allow" has the focus, so a stray OK never lets it in. */
    private void askApproval(PhoneServer.Session s) {
        asking = s;
        approvalText(s);
        showOverlay("Waiting for someone at the TV…", "The phone is shown once someone at the TV allows it.");
        approval.setVisibility(View.VISIBLE);
        approval.bringToFront();
        approvalDeny.requestFocus();
        ui.removeCallbacks(approvalTimeout);
        ui.postDelayed(approvalTimeout, APPROVE_MS);
        DebugHooks.event("phone=approval ask");
    }

    /** "<phone name> wants to show its screen" once the phone said its name (5.1+ phones), else "A phone ...". */
    private void approvalText(PhoneServer.Session s) {
        Presenter p = Presenter.of(s.deviceName(), "", Presenter.PHONE);
        approvalTitle.setText(phoneQuestion(p == null ? "" : p.name));
        approvalWho.setText(p == null ? "Android phone" : p.detail());
    }

    /** The question's title (JVM-testable wording). */
    static String phoneQuestion(String name) {
        return name == null || name.trim().isEmpty() ? "A phone wants to show its screen" : name.trim() + " wants to show its screen";
    }

    private void hideApproval() {
        asking = null;
        ui.removeCallbacks(approvalTimeout);
        if (approval != null) approval.setVisibility(View.GONE);
    }

    /** The answer at the TV: "allowed" starts the picture and sound; anything else ends the session. */
    private void answer(String a) {
        PhoneServer.Session s = asking;
        if (s == null || s != session || ending) return;
        hideApproval();
        String who = s.deviceName();
        String line = CastActivity.approvalLine(a, who.isEmpty() ? "phone" : who + " (phone)", System.currentTimeMillis());
        CrashLog.note(this, line + ".");
        Prefs.lastApproval(this, line);
        DebugHooks.event("phone=approval " + a);
        if ("allowed".equals(a)) {
            s.approved = true;
            showOverlay("Connecting to the phone…", "The phone screen appears in a moment.");
            startDecoderIfReady();
            showPhone(s);
            return;
        }
        s.end("timeout".equals(a) ? "Nobody at the TV allowed this phone in time, so nothing was shown."
                : "Someone at the TV did not allow this phone to show its screen.", false);
        end(true);
    }

    /** Debug builds (test API): answers the question on screen, like the buttons. False if none is shown. */
    static boolean testAnswer(final boolean allow) {
        final PhoneMirrorActivity a = shown.get();
        if (a == null) return false;
        a.ui.post(() -> a.answer(allow ? "allowed" : "denied"));
        return true;
    }

    /** The phone said its name: "<name> is sharing" (large for 10 s, then small in the corner), like a laptop. */
    private void showPhone(PhoneServer.Session me) {
        if (me != session || ending) return;
        if (asking == me) approvalText(me); // the name came while the question is on screen
        if (!me.approved) return;           // "<name> is sharing" only once it is allowed
        final Presenter p = Presenter.of(me.deviceName(), "", Presenter.PHONE);
        if (p == null || p.name.equals(shownPhone)) return;
        shownPhone = p.name;
        CrashLog.meetingPresenter(meetingId, p.name);
        DebugHooks.event("phone=presenter " + p.describe());
        if (banner == null) return;
        banner.showBig(p.title(), p.detail());
        banner.later(() -> {
            if (me == session && !ending) banner.showSmall(p.title());
        }, CastActivity.PRESENTER_BIG_MS);
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        immersive();
    }

    @Override
    protected void onPause() {
        visible = false;
        super.onPause();
    }

    /** Another app took the screen (Home, input switch): mirroring cannot be seen, so end it cleanly. */
    @Override
    protected void onStop() {
        super.onStop();
        if (!isFinishing() && !ending && !isChangingConfigurations()) {
            boolean screenOn = true;
            try {
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
                if (pm != null) screenOn = pm.isInteractive();
            } catch (RuntimeException ignored) {
            }
            // The phone shows this as the reason (Office TV 4.8+).
            if (session != null) session.end(screenOn ? "Another app was opened on the TV, so mirroring stopped."
                    : "The TV was switched off or went to standby, so mirroring stopped.", false);
            end(false);
        }
    }

    @Override
    protected void onDestroy() {
        if (shown.get() == this) shown = new WeakReference<>(null);
        ui.removeCallbacks(approvalTimeout);
        CrashLog.meetingEnded(this, meetingId, "phone-closed");
        ui.removeCallbacks(dotsTick);
        stopDecoder();
        PhoneServer.Session s = session;
        if (s != null && !s.ended) s.end("Mirroring ended on the TV.", false);
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int k = event.getKeyCode();
        if (k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE) {
            if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) {
                if (asking != null && asking == session) {
                    answer("denied"); // Back while the question is on screen: not allowed
                    return true;
                }
                if (session != null) session.end("Someone pressed Back on the TV remote, so mirroring stopped.", false);
                end(true);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private void end(boolean goHome) {
        if (ending) return;
        ending = true;
        hideApproval();
        if (banner != null) banner.hide();
        CrashLog.meetingEnded(this, meetingId, goHome ? "phone-ended" : "phone-hidden");
        stopDecoder();
        DebugHooks.event("phone=screen closed");
        if (goHome && visible) {
            try {
                startActivity(new Intent(this, MainActivity.class));
            } catch (RuntimeException e) {
                CrashLog.note(this, "Back to home screen: " + e);
            }
        }
        finish();
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    }

    // ---------- surface and layout ----------

    @Override
    public void surfaceCreated(SurfaceHolder holder) {
        surface = holder.getSurface();
        startDecoderIfReady();
    }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {}

    @Override
    public void surfaceDestroyed(SurfaceHolder holder) {
        stopDecoder();
        surface = null;
    }

    private void setVideoSize(int w, int h) {
        if (w == videoW && h == videoH) return;
        videoW = w;
        videoH = h;
        layoutVideo();
    }

    /** Letterbox / pillarbox: the largest centred rectangle with the phone's aspect ratio. */
    private void layoutVideo() {
        int W = root.getWidth(), H = root.getHeight();
        if (W <= 0 || H <= 0 || videoW <= 0 || videoH <= 0) return;
        int w, h;
        if ((long) W * videoH > (long) H * videoW) {
            h = H;
            w = (int) ((long) H * videoW / videoH);
        } else {
            w = W;
            h = (int) ((long) W * videoH / videoW);
        }
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) video.getLayoutParams();
        if (lp.width != w || lp.height != h) {
            lp.width = w;
            lp.height = h;
            lp.gravity = Gravity.CENTER;
            video.setLayoutParams(lp);
        }
    }

    // ---------- decoding ----------

    private void startDecoderIfReady() {
        if (decoder != null || surface == null || session == null || ending || !session.approved) return;
        final PhoneServer.Session s = session;
        final Surface out = surface;
        final Thread prev = stoppedDecoder;
        Thread t = new Thread(() -> {
            // Never two decoders at once: the stopped one releases its codec first (at most 3 s).
            if (prev != null && prev != Thread.currentThread()) {
                try {
                    prev.join(3000);
                } catch (InterruptedException e) {
                    return;
                }
                if (prev.isAlive()) CrashLog.note(this, "Phone decoder: the previous one did not stop in time.");
            }
            decodeLoop(s, out);
        }, "otv-phone-decode");
        t.setPriority(Thread.MAX_PRIORITY);
        decoder = t;
        t.start();
    }

    private void stopDecoder() {
        Thread t = decoder;
        decoder = null;
        if (t != null) {
            stoppedDecoder = t;
            t.interrupt();
            // The decoder releases its own codec; on the main thread only a short wait (the picture must not freeze).
            boolean onMain = Looper.myLooper() == Looper.getMainLooper();
            try {
                t.join(onMain ? STOP_WAIT_UI_MS : STOP_WAIT_MS);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private void decodeLoop(PhoneServer.Session s, Surface out) {
        MediaCodec codec = null;
        MirrorProtocol.Config current = null;
        int seq = -1;
        boolean needKey = true;
        int rendered = 0, failures = 0;
        long lastLog = 0;
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        // 5.1.1: until the decoder shows a picture, ask the phone for a key frame every second (5.1.1 phones then make
        // their screen draw a frame even when it is still), and give a decoder that swallows key frames a fresh start.
        final KeyFramePolicy.Receiver watch = new KeyFramePolicy.Receiver();
        try {
            while (decoder == Thread.currentThread() && !s.ended) {
                if (watch.shouldAsk(SystemClock.elapsedRealtime())) s.requestKeyFrame();
                // Waits without taking frames (poll() here could lose the key frame that comes with the CONFIG).
                MirrorProtocol.Config c = s.awaitConfig(50);
                if (c == null) continue;
                if (codec != null && watch.decoderStalled(SystemClock.elapsedRealtime())) {
                    CrashLog.note(this, "Phone decoder: no picture from the key frames, starting a new decoder.");
                    DebugHooks.event("phone=decoder restarted (no picture)");
                    release(codec);
                    codec = null;
                }
                if (codec == null || s.configSeq() != seq) {
                    seq = s.configSeq();
                    if (codec == null || !c.sameStream(current)) {
                        release(codec);
                        codec = null;
                        try {
                            codec = createDecoder(c, out);
                        } catch (Exception e) {
                            CrashLog.note(this, "Phone decoder: " + e);
                            if (++failures >= 4) {
                                s.end("This TV could not play the phone's video.");
                                return;
                            }
                            SystemClock.sleep(300);
                            continue;
                        }
                        current = c;
                        needKey = true;
                        watch.onDecoderStarted(SystemClock.elapsedRealtime());
                        s.requestKeyFrame();
                        String name = "";
                        try {
                            name = codec.getName();
                        } catch (RuntimeException ignored) {
                        }
                        CrashLog.meetingPath("phone", "native", c.width + "x" + c.height + " " + name);
                    }
                }
                MirrorProtocol.Frame f = s.poll(10);
                try {
                    if (f != null && (!needKey || f.key)) {
                        int idx = codec.dequeueInputBuffer(20000);
                        if (idx >= 0) {
                            ByteBuffer b = codec.getInputBuffer(idx);
                            int len = f.dataLength();
                            if (b != null && b.capacity() >= len) {
                                b.clear();
                                b.put(f.payload, f.dataOffset(), len);
                                codec.queueInputBuffer(idx, 0, len, f.ptsUs, 0);
                                needKey = false;
                                if (f.key) watch.onKeyFed(SystemClock.elapsedRealtime());
                            } else {
                                codec.queueInputBuffer(idx, 0, 0, f.ptsUs, 0);
                                needKey = true;
                                s.resync();
                            }
                        } else {
                            // The decoder is full: this frame is lost, so the next ones cannot be decoded.
                            needKey = true;
                            s.resync();
                        }
                    } else if (f != null) {
                        s.requestKeyFrame();
                    }
                    // Render everything that is ready, at once: lowest latency, no pacing.
                    while (true) {
                        int o = codec.dequeueOutputBuffer(info, 0);
                        if (o >= 0) {
                            codec.releaseOutputBuffer(o, true);
                            watch.onDecoded();
                            if (rendered++ == 0) {
                                DebugHooks.event("phone=decoding first frame " + current.width + "x" + current.height);
                                ui.post(this::hideOverlay);
                            }
                        } else if (o == MediaCodec.INFO_TRY_AGAIN_LATER) {
                            break;
                        }
                        // INFO_OUTPUT_FORMAT_CHANGED / buffers changed: loop again.
                    }
                    long now = SystemClock.elapsedRealtime();
                    if (now - lastLog > 5000 && rendered > 0) {
                        lastLog = now;
                        DebugHooks.event("phone=decoding frames=" + rendered + " received=" + s.received
                                + " dropped=" + s.dropped);
                    }
                } catch (IllegalStateException e) {
                    // CodecException (API 21) extends IllegalStateException: start again with a fresh decoder.
                    CrashLog.note(this, "Phone decoder error: " + e);
                    release(codec);
                    codec = null;
                    if (++failures >= 4) {
                        s.end("This TV could not play the phone's video.");
                        return;
                    }
                }
            }
        } catch (InterruptedException ignored) {
            // stopDecoder()
        } catch (Throwable t) {
            CrashLog.note(this, "Phone decode loop: " + t);
            s.end("This TV could not play the phone's video.");
        } finally {
            release(codec);
        }
    }

    private MediaCodec createDecoder(MirrorProtocol.Config c, Surface out) throws Exception {
        try {
            return configure(c, out, true);
        } catch (Exception e) {
            // Some decoders refuse the latency hints: try once more without them.
            return configure(c, out, false);
        }
    }

    private static MediaCodec configure(MirrorProtocol.Config c, Surface out, boolean hints) throws Exception {
        MediaFormat f = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, c.width, c.height);
        if (c.pps.length > 0) {
            f.setByteBuffer("csd-0", ByteBuffer.wrap(c.sps));
            f.setByteBuffer("csd-1", ByteBuffer.wrap(c.pps));
        } else if (c.sps.length > 0) {
            f.setByteBuffer("csd-0", ByteBuffer.wrap(c.sps));
        }
        f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, Math.max(1 << 20, c.width * c.height));
        if (hints) {
            if (Build.VERSION.SDK_INT >= 30) f.setInteger("low-latency", 1);
            if (Build.VERSION.SDK_INT >= 23) {
                f.setInteger("priority", 0); // realtime
                f.setInteger("operating-rate", 120);
            }
            // Vendor low-latency switches found on TV chipsets; unknown keys are ignored.
            f.setInteger("vendor.qti-ext-dec-low-latency.enable", 1);
            f.setInteger("vendor.low-latency.enable", 1);
            f.setInteger("vdec-lowlatency", 1);
        }
        MediaCodec codec = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC);
        try {
            codec.configure(f, out, null, 0);
            codec.start();
            return codec;
        } catch (Exception e) {
            codec.release();
            throw e;
        }
    }

    private static void release(MediaCodec c) {
        if (c == null) return;
        try {
            c.stop();
        } catch (RuntimeException ignored) {
        }
        try {
            c.release();
        } catch (RuntimeException ignored) {
        }
    }

    // ---------- overlay ----------

    private View buildOverlay() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(UiKit.BG);
        box.setPadding(kit.dp(40), kit.dp(40), kit.dp(40), kit.dp(40));
        overlayTitle = kit.text("", 30, UiKit.FG, true);
        overlayTitle.setGravity(Gravity.CENTER);
        box.addView(overlayTitle);
        overlayText = kit.text("", 18, UiKit.MUTED, false);
        overlayText.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = kit.dp(10);
        box.addView(overlayText, lp);
        // Shows the TV is waiting, not stuck. It also keeps a TV that mirrors itself (CI: one emulator is both the
        // phone and the TV) from having a still screen, which gives the phone's screen capture no frame.
        overlayDots = kit.text("\u25CF  \u25CB  \u25CB", 18, UiKit.MUTED, false);
        overlayDots.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        dl.topMargin = kit.dp(16);
        box.addView(overlayDots, dl);
        TextView hint = kit.text("Press Back on the remote to stop.", 15, UiKit.MUTED, false);
        hint.setGravity(Gravity.CENTER);
        hint.setAlpha(0.8f);
        LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        hl.topMargin = kit.dp(22);
        box.addView(hint, hl);
        return box;
    }

    private void showOverlay(String title, String text) {
        overlayTitle.setText(title);
        overlayText.setText(text);
        overlay.setVisibility(View.VISIBLE);
        ui.removeCallbacks(dotsTick);
        ui.postDelayed(dotsTick, DOTS_MS);
    }

    private void hideOverlay() {
        ui.removeCallbacks(dotsTick);
        overlay.setVisibility(View.GONE);
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
}
