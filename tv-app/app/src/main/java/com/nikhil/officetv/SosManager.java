package com.nikhil.officetv;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;

import com.nikhil.officetv.relay.RelayClient;
import com.nikhil.officetv.relay.SosListener;
import com.nikhil.officetv.sos.SosCrypto;
import com.nikhil.officetv.sos.SosKeys;
import com.nikhil.officetv.sos.SosMessage;
import com.nikhil.officetv.sos.SosPolicy;

import java.security.PublicKey;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Office TV 5.0, TV side of the earthquake SOS (PROTOCOL.md section 12). Owned by ControlService: a {@link SosListener}
 * on the school's SOS topic, the signature check with the public key compiled into the app ({@link SosKeys}), the
 * rules ({@link SosPolicy}, saved across restarts) and what the TV does: wake the screen, {@link SosActivity} over
 * everything (brought back within 3 s while an alarm runs: Back, Home and OK cannot end it), the siren
 * ({@link SirenPlayer}), CrashLog notes and the status field "sos".
 */
final class SosManager {
    private static final long TICK_MS = 3000;
    private static final String CHANNEL = "sos";
    private static final int NOTIFICATION_ID = 7;
    private static Handler main;
    private static final Object LOCK = new Object();

    private static Context app;
    private static SosPolicy policy;
    private static SosListener listener;
    private static SirenPlayer siren;
    private static PowerManager.WakeLock wake;
    private static PublicKey schoolKey;
    private static String schoolId;
    private static volatile boolean ticking;
    private static volatile int brokers, brokersTotal;
    private static volatile boolean ntfy;
    private static volatile Runnable screenListener;

    private SosManager() {}

    /** Made on first use (JVM tests call status() without a main looper). */
    private static synchronized Handler main() {
        if (main == null) main = new Handler(Looper.getMainLooper());
        return main;
    }

    /** What SosActivity shows. */
    static final class View {
        final SosPolicy.Screen screen;
        final String by;
        final long ts;
        final boolean siren;

        View(SosPolicy.Screen screen, String by, long ts, boolean siren) {
            this.screen = screen;
            this.by = by;
            this.ts = ts;
            this.siren = siren;
        }
    }

    /** ControlService started (TV only). Idempotent. */
    static void start(Context c) {
        long n = now(); // outside LOCK: RelayManager has its own lock
        synchronized (LOCK) {
            if (listener != null) return;
            app = c.getApplicationContext() != null ? c.getApplicationContext() : c;
            if (policy == null) policy = SosPolicy.restore(Prefs.sosState(app));
            if (siren == null) siren = new SirenPlayer(app);
            try {
                schoolKey = SosCrypto.publicKey(SosKeys.PUBLIC_KEY);
                schoolId = SosCrypto.schoolId(SosKeys.PUBLIC_KEY);
            } catch (Exception e) {
                CrashLog.note(app, "SOS key: " + e);
                return;
            }
            // Volumes left raised by a siren that was running when the app stopped are put back unless it goes on.
            if (!policy.siren(n)) SirenPlayer.restoreVolumes(app);
            listener = new SosListener(SosCrypto.mqttTopic(schoolId), Prefs.relayUrl(app), SosCrypto.ntfyTopic(schoolId),
                    Tls.socketFactory(app), new SosListener.Handler() {
                        @Override
                        public void onMessage(String text, boolean retained, long serverTimeMs, String via) {
                            received(text, retained, via);
                        }

                        @Override
                        public void onState(int b, int total, boolean n) {
                            brokers = b;
                            brokersTotal = total;
                            ntfy = n;
                            DebugHooks.event("sos=listening brokers=" + b + "/" + total + (n ? " ntfy" : ""));
                        }
                    });
            listener.start();
            DebugHooks.event("sos=listener topic=" + SosCrypto.mqttTopic(schoolId));
        }
        main().post(SosManager::apply);
    }

    static void stop() {
        SosListener l;
        synchronized (LOCK) {
            l = listener;
            listener = null;
        }
        if (l != null) l.stop();
    }

    /** "brokers 2/3" for the Problem report and the debug status. */
    static String transport() {
        return "brokers " + brokers + "/" + brokersTotal + (ntfy ? " + ntfy" : "");
    }

    /** Now, by the ntfy server's clock when the relay knows it, else the TV's clock. */
    static long now() {
        RelayClient c = RelayManager.client();
        if (c != null && c.serverClockKnown()) return c.serverNowMs();
        return System.currentTimeMillis();
    }

    /** A message from the listener (or the debug API): checked, then given to the rules. */
    static void received(String text, boolean retained, String via) {
        SosMessage m = SosMessage.parse(text);
        if (m == null) {
            DebugHooks.event("sos=ignored reason=malformed via=" + via);
            return;
        }
        boolean ok = schoolId != null && m.verify(schoolKey, schoolId);
        if (!ok) {
            // Debug builds only (the smoke test): a key registered through the loopback test API.
            PublicKey test = DebugHooks.sosTestKey();
            if (test != null) {
                try {
                    ok = m.verify(test, SosCrypto.schoolId(test.getEncoded()));
                } catch (RuntimeException ignored) {
                }
            }
        }
        if (!ok) {
            DebugHooks.event("sos=ignored reason=signature via=" + via);
            return;
        }
        SosPolicy.Result r;
        String saved;
        long n = now(); // outside LOCK: RelayManager has its own lock
        synchronized (LOCK) {
            if (policy == null) policy = SosPolicy.restore(app == null ? null : Prefs.sosState(app));
            r = policy.onMessage(m, retained, n);
            saved = policy.save();
        }
        DebugHooks.event("sos=message kind=" + m.kind + " result=" + r + " retained=" + retained + " via=" + via);
        if (app == null) return;
        Prefs.saveSosState(app, saved);
        String when = hhmm(m.ts);
        switch (r) {
            case STARTED:
            case REPLACED:
                CrashLog.note(app, (SosMessage.DRILL.equals(m.kind) ? "SOS drill" : "EARTHQUAKE SOS") + " from " + m.by
                        + " at " + when + (retained ? " (stored copy)" : "") + " via " + via);
                break;
            case CLEARED:
                CrashLog.note(app, "SOS all clear from " + m.by + " at " + when + " via " + via);
                break;
            default:
                break;
        }
        if (r.changed()) main().post(SosManager::apply);
    }

    /** "active" while an SOS or drill is on the TV, else "" (status field "sos"). */
    static String status() {
        long n = now();
        synchronized (LOCK) {
            return policy != null && policy.active(n) ? "active" : "";
        }
    }

    static View view() {
        long n = now();
        synchronized (LOCK) {
            if (policy == null) return new View(SosPolicy.Screen.NONE, "", 0, false);
            return new View(policy.screen(n), policy.by(), policy.ts(), policy.siren(n));
        }
    }

    static void setScreenListener(Runnable r) {
        screenListener = r;
    }

    static String hhmm(long ts) {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date(ts));
    }

    // ---------------------------------------------------------------- what the TV does (main thread)

    private static final Runnable TICK = new Runnable() {
        @Override
        public void run() {
            ticking = false;
            apply();
        }
    };

    /** Brings the screen, siren and wake lock in line with the rules; runs every 3 s while anything shows. */
    static void apply() {
        if (app == null) return;
        SosPolicy.Screen screen;
        boolean sirenOn;
        String saved = null;
        long n = now();
        synchronized (LOCK) {
            if (policy == null) return;
            if (policy.tick(n)) saved = policy.save();
            screen = policy.screen(n);
            sirenOn = policy.siren(n);
        }
        if (saved != null) Prefs.saveSosState(app, saved);
        if (sirenOn && !siren.playing()) siren.start(screen.name().toLowerCase(Locale.US));
        if (!sirenOn && siren.playing()) siren.stop();
        Runnable l = screenListener;
        if (l != null) l.run();
        if (screen == SosPolicy.Screen.NONE) {
            releaseWake();
            cancelNotification();
            return;
        }
        holdWake();
        if (!SosActivity.resumed()) open(screen);
        if (!ticking) {
            ticking = true;
            main().postDelayed(TICK, TICK_MS);
        }
    }

    private static void open(SosPolicy.Screen screen) {
        DebugHooks.event("sos=open screen=" + screen);
        try {
            app.startActivity(new Intent(app, SosActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NO_ANIMATION));
        } catch (RuntimeException e) {
            CrashLog.note(app, "SOS screen did not start: " + e);
        }
        // Android 10+ without the one-time setup refuses screens from the background: a full-screen notification is
        // the other way Android lets an alarm open its screen (best effort; TVs may not show notifications).
        if (screen != SosPolicy.Screen.CLEAR && !Actions.canOpenFromBackground(app)) notifyFullScreen();
    }

    @SuppressWarnings("deprecation")
    private static void holdWake() {
        try {
            if (wake != null && wake.isHeld()) return;
            PowerManager pm = (PowerManager) app.getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            wake = pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP
                    | PowerManager.ON_AFTER_RELEASE, "officetv:sos");
            wake.setReferenceCounted(false);
            wake.acquire(SosPolicy.SOS_MAX_MS);
        } catch (RuntimeException e) {
            CrashLog.note(app, "SOS wake: " + e);
        }
    }

    private static void releaseWake() {
        try {
            if (wake != null && wake.isHeld()) wake.release();
        } catch (RuntimeException ignored) {
        }
        wake = null;
    }

    @SuppressWarnings("deprecation")
    private static void notifyFullScreen() {
        try {
            NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "Earthquake SOS", NotificationManager.IMPORTANCE_HIGH);
                ch.setBypassDnd(true);
                nm.createNotificationChannel(ch);
                b = new Notification.Builder(app, CHANNEL);
            } else {
                b = new Notification.Builder(app).setPriority(Notification.PRIORITY_MAX);
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
            PendingIntent pi = PendingIntent.getActivity(app, 7, new Intent(app, SosActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), flags);
            b.setSmallIcon(R.drawable.ic_launcher).setContentTitle("EARTHQUAKE – SOS")
                    .setContentText("Leave the building calmly. Follow your teacher.")
                    .setCategory(Notification.CATEGORY_ALARM).setOngoing(true)
                    .setContentIntent(pi).setFullScreenIntent(pi, true);
            nm.notify(NOTIFICATION_ID, b.build());
        } catch (RuntimeException e) {
            CrashLog.note(app, "SOS notification: " + e);
        }
    }

    private static void cancelNotification() {
        try {
            NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIFICATION_ID);
        } catch (RuntimeException ignored) {
        }
    }
}
