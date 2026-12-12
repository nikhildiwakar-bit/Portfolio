package com.nikhil.officetv;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;

/**
 * Office TV 5.0: the SOS siren, generated (no sound file): a loud rising and falling tone (650-1500 Hz, 1.6 s up,
 * 1.6 s down, like a civil-defence wail) with a square-ish edge so small TV speakers carry it. AudioTrack with
 * USAGE_ALARM on its own thread, looping until {@link #stop}. While it plays, STREAM_ALARM and STREAM_MUSIC are at their
 * maximum and Office TV holds the audio focus; the volumes are put back afterwards (also after a crash: SosManager
 * keeps the saved values in prefs).
 */
final class SirenPlayer {
    private static final int RATE = 22050;
    private static final double LOW = 650, HIGH = 1500, HALF_S = 1.6;
    private static final short AMPLITUDE = 30000;

    private final Context app;
    private volatile boolean running;
    private Thread thread;
    private final AudioManager.OnAudioFocusChangeListener focus = change -> { };

    SirenPlayer(Context c) {
        app = c.getApplicationContext() != null ? c.getApplicationContext() : c;
    }

    synchronized boolean playing() {
        return running;
    }

    synchronized void start(final String why) {
        if (running) return;
        running = true;
        raiseVolumes();
        thread = new Thread(() -> loop(why), "otv-siren");
        thread.setPriority(Thread.MAX_PRIORITY);
        thread.start();
    }

    @SuppressWarnings("deprecation")
    synchronized void stop() {
        if (!running) return;
        running = false;
        if (thread != null) thread.interrupt();
        thread = null;
        try {
            AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
            if (am != null) am.abandonAudioFocus(focus);
        } catch (Throwable ignored) {
        }
        restoreVolumes(app);
    }

    @SuppressWarnings("deprecation")
    private void loop(String why) {
        AudioTrack t = null;
        try {
            int min = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            int buf = Math.max(min, RATE / 5 * 2); // ~200 ms
            AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            AudioFormat fmt = new AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build();
            t = new AudioTrack(attrs, fmt, buf, AudioTrack.MODE_STREAM, AudioManager.AUDIO_SESSION_ID_GENERATE);
            if (t.getState() != AudioTrack.STATE_INITIALIZED) throw new IllegalStateException("AudioTrack not initialized");
            t.setVolume(AudioTrack.getMaxVolume());
            t.play();
            short[] chunk = new short[RATE / 20]; // 50 ms
            double phase = 0;
            long n = 0;
            long period = (long) (RATE * HALF_S * 2);
            boolean told = false;
            while (running) {
                for (int i = 0; i < chunk.length; i++, n++) {
                    double pos = (double) (n % period) / period; // 0..1 over one up-and-down
                    double f = pos < 0.5 ? LOW + (HIGH - LOW) * (pos * 2) : HIGH - (HIGH - LOW) * ((pos - 0.5) * 2);
                    phase += 2 * Math.PI * f / RATE;
                    if (phase > 2 * Math.PI) phase -= 2 * Math.PI;
                    double s = Math.sin(phase);
                    // Soft clipping: louder on small speakers than a pure sine.
                    s = Math.max(-1, Math.min(1, s * 1.6));
                    chunk[i] = (short) (s * AMPLITUDE);
                }
                int w = t.write(chunk, 0, chunk.length);
                if (w < 0) throw new IllegalStateException("AudioTrack.write " + w);
                if (!told && t.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                    told = true;
                    DebugHooks.event("sos=siren playing usage=alarm why=" + why);
                }
            }
        } catch (Throwable e) {
            CrashLog.note(app, "SOS siren: " + e);
            DebugHooks.event("sos=siren error " + e);
        } finally {
            if (t != null) {
                try {
                    t.pause();
                    t.flush();
                    t.release();
                } catch (Throwable ignored) {
                }
            }
            DebugHooks.event("sos=siren off");
        }
    }

    // ---------------------------------------------------------------- volumes and focus

    @SuppressWarnings("deprecation")
    private void raiseVolumes() {
        try {
            AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Prefs.sosSavedVolumes(app) == null) {
                Prefs.setSosSavedVolumes(app, am.getStreamVolume(AudioManager.STREAM_ALARM) + ","
                        + am.getStreamVolume(AudioManager.STREAM_MUSIC));
            }
            setMax(am, AudioManager.STREAM_ALARM);
            setMax(am, AudioManager.STREAM_MUSIC);
            am.requestAudioFocus(focus, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN);
        } catch (Throwable e) {
            CrashLog.note(app, "SOS volume: " + e);
        }
    }

    private static void setMax(AudioManager am, int stream) {
        try {
            if (Build.VERSION.SDK_INT >= 23) am.adjustStreamVolume(stream, AudioManager.ADJUST_UNMUTE, 0);
            am.setStreamVolume(stream, am.getStreamMaxVolume(stream), 0);
        } catch (Throwable ignored) {
            // Do Not Disturb or a fixed-volume TV: the siren still plays at what the TV allows.
        }
    }

    /** Puts back the volumes saved when the siren started (no-op if none are saved). */
    @SuppressWarnings("deprecation")
    static void restoreVolumes(Context c) {
        String saved = Prefs.sosSavedVolumes(c);
        if (saved == null) return;
        Prefs.setSosSavedVolumes(c, null);
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            String[] p = saved.split(",");
            am.setStreamVolume(AudioManager.STREAM_ALARM, Integer.parseInt(p[0]), 0);
            am.setStreamVolume(AudioManager.STREAM_MUSIC, Integer.parseInt(p[1]), 0);
        } catch (Throwable e) {
            CrashLog.note(c, "SOS volume restore: " + e);
        }
    }
}
