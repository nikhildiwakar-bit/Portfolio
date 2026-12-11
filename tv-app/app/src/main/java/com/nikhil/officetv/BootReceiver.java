package com.nikhil.officetv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Gets Office TV ready for screen sharing when the TV powers on or the app was updated, and (power-on only) brings
 * it to the front. No LOCKED_BOOT_COMPLETED: it only reaches direct-boot-aware apps, and the settings live in
 * storage that is readable only after unlock (TVs have no lock screen, so BOOT_COMPLETED follows at once anyway).
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            ControlService.start(context);
        } catch (Throwable t) {
            CrashLog.note(context, "Boot start: " + t);
        }
        ServiceJob.schedule(context);
        HomeScreen.offer(context);
        // An update (MY_PACKAGE_REPLACED) only gets the service ready; it never opens anything.
        if (AutoOpenPolicy.isBootAction(intent == null ? null : intent.getAction())) AutoOpen.tvBooted(context, "boot");
    }
}
