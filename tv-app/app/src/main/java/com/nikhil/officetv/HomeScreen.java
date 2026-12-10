package com.nikhil.officetv;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.SystemClock;

/**
 * Office TV opening when the TV starts. Two ways, so it works on as many TVs as possible:
 * <ul>
 * <li>As the TV's home screen (the HomeScreen alias in the manifest): Android itself opens it at start-up and on
 * Home. Only offered on TVs; the person picks it once ("Always").</li>
 * <li>Where the TV does not let another app be its home screen (some Google TV models): when the TV starts or
 * wakes from standby, Office TV opens itself (Android 10+ needs the one-time "Display over other apps" or
 * Accessibility setup that screen sharing already asks for).</li>
 * </ul>
 * Back and "Other TV apps" open the TV's own launcher.
 */
final class HomeScreen {
    private static final String ALIAS = "com.nikhil.officetv.HomeScreen";
    /** One automatic opening per wake-up, however many start-up broadcasts arrive. */
    private static final long DEBOUNCE_MS = 10000;
    private static long lastOpen;

    private HomeScreen() {}

    /** Offers Office TV as a home app on TVs only (a phone with the same APK must never get it as home). */
    static void offer(Context c) {
        try {
            // Debug builds (the CI emulators) keep the emulator's launcher as the only home screen, so Home in
            // the smoke tests never stops at Android's "choose a home app" dialog.
            boolean tv = !Device.isPhone(c) && !BuildConfig.DEBUG;
            PackageManager pm = c.getPackageManager();
            ComponentName cn = new ComponentName(c.getPackageName(), ALIAS);
            int want = tv ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            if (pm.getComponentEnabledSetting(cn) != want) pm.setComponentEnabledSetting(cn, want, PackageManager.DONT_KILL_APP);
        } catch (RuntimeException e) {
            CrashLog.note(c, "Home screen option: " + e);
        }
    }

    /** True when Office TV is the TV's default home screen. */
    static boolean isDefault(Context c) {
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            ResolveInfo r = c.getPackageManager().resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY);
            return r != null && r.activityInfo != null && c.getPackageName().equals(r.activityInfo.packageName);
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** The TV started or woke up: bring Office TV to the front (unless Android does it as the home screen). */
    static void tvStarted(Context c, String why) {
        try {
            if (Device.isPhone(c) || isDefault(c) || OfficeTvApp.inForeground() || CastActivity.busy()) return;
            long now = SystemClock.elapsedRealtime();
            if (lastOpen != 0 && now - lastOpen < DEBOUNCE_MS) return;
            lastOpen = now;
            Intent i = new Intent(c, MainActivity.class)
                    .setAction(Intent.ACTION_MAIN)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            c.startActivity(i);
            DebugHooks.event("home=auto-open " + why);
        } catch (RuntimeException e) {
            CrashLog.note(c, "Open on TV start (" + why + "): " + e);
        }
    }

    /** The TV's own launcher (its apps, inputs and settings), else Android settings. True if something opened. */
    static boolean openTvApps(Context c) {
        PackageManager pm = c.getPackageManager();
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo r : pm.queryIntentActivities(home, 0)) {
                if (r.activityInfo == null) continue;
                String p = r.activityInfo.packageName;
                if (c.getPackageName().equals(p) || "com.android.settings".equals(p)) continue;
                c.startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                        .setClassName(p, r.activityInfo.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return true;
            }
        } catch (RuntimeException e) {
            CrashLog.note(c, "Other TV apps: " + e);
        }
        try {
            c.startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (RuntimeException e) {
            CrashLog.note(c, "Other TV apps: no settings");
            return false;
        }
    }
}
