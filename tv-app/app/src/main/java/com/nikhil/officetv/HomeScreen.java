package com.nikhil.officetv;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;

/**
 * Office TV opening when the TV starts. Two ways, so it works on as many TVs as possible:
 * <ul>
 * <li>As the TV's home screen (the HomeScreen alias in the manifest): Android itself opens it at start-up and on
 * Home. Only offered on TVs; the person picks it once (Home → Office TV → Always, or "Make Office TV the home
 * app" on the setup card, which asks Android for the home role), or IT sets it with adb.</li>
 * <li>On every TV, whether or not it allows another home screen: when the TV starts, wakes from standby or leaves
 * the screensaver, Office TV brings itself to the front (AutoOpen; Android 10+ needs the one-time "Display over
 * other apps" or Accessibility setup that screen sharing already asks for).</li>
 * </ul>
 * Back on the Office TV home screen stays there. "Other TV apps" opens the TV's own launcher (and Office TV does
 * not come back until the TV is switched off and on again).
 *
 * <p>Home during a share: MainActivity, CastActivity and PhoneMirrorActivity share one task (same affinity, all
 * singleTask). With the stock launcher as home, Home hides the share and it ends after 30 s (CastActivity
 * HIDDEN_END_MS). With Office TV as home, Home either does the same (where Android starts the home screen as a
 * separate home-type instance) or brings the existing MainActivity forward, which closes the screens above it and
 * ends the share at once. Either way Home leaves a share; the task affinity is left as it is (the Back and stop
 * flows depend on it). Opening MainActivity explicitly would also close a share above it, so AutoOpen never opens
 * it while a share or phone mirroring is on screen or opening: an automatic opening never ends a meeting.
 */
final class HomeScreen {
    private static final String ALIAS = "com.nikhil.officetv.HomeScreen";
    /** Google's TV launchers (Android TV, Google TV, the older Leanback launcher), watched even if not found. */
    static final String[] KNOWN_LAUNCHERS = {
        "com.google.android.tvlauncher", "com.google.android.apps.tv.launcherx", "com.google.android.leanbacklauncher",
    };

    private HomeScreen() {}

    /** Offers Office TV as a home app on TVs only (a phone with the same APK must never get it as home). */
    static void offer(Context c) {
        try {
            boolean phone = Device.isPhone(c);
            // Debug builds (the CI emulators) do not turn it on themselves, so Home in the smoke tests never stops at
            // Android's "choose a home app" dialog; a test can still turn it on with "pm enable".
            if (!phone && BuildConfig.DEBUG) return;
            PackageManager pm = c.getPackageManager();
            ComponentName cn = new ComponentName(c.getPackageName(), ALIAS);
            int want = phone ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED : PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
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

    /** True when the HomeScreen alias is on (Office TV is offered as a home app; release builds on TVs). */
    static boolean offered(Context c) {
        try {
            ComponentName cn = new ComponentName(c.getPackageName(), ALIAS);
            return c.getPackageManager().getComponentEnabledSetting(cn) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * Packages of the TV's home screens (launchers): every HOME activity on the TV except Office TV and Settings'
     * start-up placeholder, plus Google's TV launchers. RemoteA11yService watches these for windows only.
     */
    static String[] launcherPackages(Context c) {
        java.util.LinkedHashSet<String> s = new java.util.LinkedHashSet<>();
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo r : c.getPackageManager().queryIntentActivities(home, 0)) {
                if (r.activityInfo == null) continue;
                String p = r.activityInfo.packageName;
                if (p == null || c.getPackageName().equals(p) || "com.android.settings".equals(p)) continue;
                s.add(p);
            }
        } catch (RuntimeException e) {
            CrashLog.note(c, "Home apps: " + e);
        }
        for (String p : KNOWN_LAUNCHERS) s.add(p);
        return s.toArray(new String[0]);
    }

    /** "Other TV apps": the TV's own launcher, and no automatic opening until the TV is switched off and on. */
    static boolean leaveForTvApps(Context c) {
        AutoOpen.leftOnPurpose();
        DebugHooks.event("home=other tv apps");
        return openTvApps(c);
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
