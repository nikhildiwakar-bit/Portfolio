package com.nikhil.officetv;

import android.app.Activity;
import android.app.Application;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * App start: installs the crash log, tells RelayManager (the TV code stays; Office TV 4.9+ renews it only after a
 * meeting, on "New TV code" or when another TV has it), warms up the web engine and tracks whether one of our screens
 * is visible.
 */
public class OfficeTvApp extends Application {
    /** Warm-up of the web engine: this long after the start, and the page is dropped this long after that. */
    private static final long WARM_UP_AFTER_MS = 3000;
    private static final long WARM_UP_KEEP_MS = 5000;

    private static volatile int started;

    /** True while an Office TV screen is visible (Android then lets us open the cast screen at any time). */
    static boolean inForeground() {
        return started > 0;
    }

    /** Office TV 4.9: our screens in the resumed state (AutoOpen: is Office TV really what is on screen?). */
    private static volatile int resumedCount;

    /** True while an Office TV screen is resumed (in front, not only started behind another app or a dialog). */
    static boolean resumed() {
        return resumedCount > 0;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        CrashLog.install(this);
        // Android's exit reasons (11+) and a meeting the last process never finished (all versions), off the main
        // thread. After such a problem Office TV comes back to the front, where it says so.
        CrashLog.startupChecks(this, this::afterProblem);
        try {
            RelayManager.appStarted(this);
        } catch (RuntimeException e) {
            CrashLog.note(this, "TV code at start: " + e);
        }
        final Handler main = new Handler(Looper.getMainLooper());
        main.postDelayed(() -> warmUpWebEngine(main), WARM_UP_AFTER_MS);
        registerActivityLifecycleCallbacks(new ActivityLifecycleCallbacks() {
            @Override
            public void onActivityStarted(Activity a) {
                if (started++ == 0) Prefs.setInFront(OfficeTvApp.this, true);
            }

            @Override
            public void onActivityStopped(Activity a) {
                if (started > 0 && --started == 0) Prefs.setInFront(OfficeTvApp.this, false);
            }

            @Override
            public void onActivityCreated(Activity a, Bundle b) {}

            @Override
            public void onActivityResumed(Activity a) {
                resumedCount++;
            }

            @Override
            public void onActivityPaused(Activity a) {
                if (resumedCount > 0) resumedCount--;
            }

            @Override
            public void onActivitySaveInstanceState(Activity a, Bundle b) {}

            @Override
            public void onActivityDestroyed(Activity a) {}
        });
    }

    /** The last process died during a meeting: Office TV back in front (home screen banner, Problem report). */
    private void afterProblem() {
        MainActivity.refreshNow();
        boolean on = true;
        try {
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) on = pm.isInteractive();
        } catch (RuntimeException ignored) {
        }
        // Only when Office TV was on screen when its process died: not over YouTube or an input someone chose
        // while a share was hidden (Android may close a hidden Office TV for memory).
        if (on && Prefs.wasInFront(this)) AutoOpen.bringToFront(this, "after a problem");
    }

    /** Android is short of memory: noted for the Problem report (the web engine is the first thing it would close). */
    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        CrashLog.trimMemory(this, level);
    }

    /**
     * Loads the web engine once (an empty page, then the view is destroyed), so the first screen share does not
     * wait for it. TVs only: a phone never shows the cast screen.
     */
    private void warmUpWebEngine(Handler main) {
        if (Device.isPhone(this) || CastActivity.busy()) return;
        final WebView w;
        try {
            w = new WebView(this);
            // Without a client the default answer to a dead web engine process is "end the app" (Android 8+).
            w.setWebViewClient(new WebViewClient() {
                @Override
                public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                    try {
                        view.destroy();
                    } catch (Throwable ignored) {
                    }
                    return true;
                }
            });
            w.loadUrl("about:blank");
        } catch (Throwable t) {
            // No engine, or it is being updated: the cast screen explains that when it is needed.
            return;
        }
        main.postDelayed(() -> {
            try {
                w.destroy();
            } catch (Throwable ignored) {
            }
        }, WARM_UP_KEEP_MS);
    }
}
