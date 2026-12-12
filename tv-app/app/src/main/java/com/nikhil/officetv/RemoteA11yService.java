package com.nikhil.officetv;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Optional (Office TV 5.0 has one APK; where Android blocks this service, "Display over other apps" allows the same
 * background starts). While this service is enabled, Android 10+ allows Office TV to open its cast screen (and the
 * earthquake SOS screen) from the background when a laptop starts sharing, and to come back to the front when the
 * TV is switched on (AutoOpen). It reads no window content and performs no actions. It receives only one kind of
 * event, "a window appeared", and only from the TV's home screen apps (launchers), so it can tell when a launcher
 * takes the screen right after the TV was switched on (see a11y_config and onServiceConnected).
 */
public class RemoteA11yService extends AccessibilityService {
    static volatile RemoteA11yService instance;

    /** The same power receiver as ControlService's: works even if that service is not running yet. */
    private BroadcastReceiver power;
    private Set<String> launchers = new HashSet<>(Arrays.asList(HomeScreen.KNOWN_LAUNCHERS));

    @Override
    protected void onServiceConnected() {
        instance = this;
        DebugHooks.event("a11y=connected");
        MainActivity.refreshNow();
        // Android binds this service at boot, sometimes before BOOT_COMPLETED: a good moment to get ready.
        ControlService.start(this);
        watchLaunchers();
        if (power == null && !Device.isPhone(this)) power = AutoOpen.watch(this);
        if (atBoot()) AutoOpen.tvBooted(this, "a11y at boot");
    }

    /** Window events from the TV's launchers only (never window content): see HomeScreen.launcherPackages. */
    private void watchLaunchers() {
        if (Device.isPhone(this)) return;
        try {
            String[] pkgs = HomeScreen.launcherPackages(this);
            AccessibilityServiceInfo info = getServiceInfo();
            if (info == null || pkgs.length == 0) return;
            info.eventTypes = AccessibilityEvent.TYPE_ANNOUNCEMENT | AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED;
            info.packageNames = pkgs;
            setServiceInfo(info);
            launchers = new HashSet<>(Arrays.asList(pkgs));
            DebugHooks.event("a11y=watching " + android.text.TextUtils.join(",", pkgs));
        } catch (RuntimeException e) {
            CrashLog.note(this, "Launcher watch: " + e);
        }
    }

    /** Connected right after the TV started (and Office TV was installed before that), not after a setup or update. */
    private boolean atBoot() {
        try {
            long since = SystemClock.elapsedRealtime();
            long installed = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime;
            return AutoOpenPolicy.a11yAtBoot(since, installed, System.currentTimeMillis() - since);
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence pkg = event.getPackageName();
        if (pkg != null && launchers.contains(pkg.toString())) AutoOpen.launcherShown(this, pkg.toString());
    }

    @Override
    public void onInterrupt() {}

    @Override
    public boolean onUnbind(Intent intent) {
        instance = null;
        AutoOpen.unwatch(this, power);
        power = null;
        MainActivity.refreshNow();
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        AutoOpen.unwatch(this, power);
        power = null;
        super.onDestroy();
    }
}
