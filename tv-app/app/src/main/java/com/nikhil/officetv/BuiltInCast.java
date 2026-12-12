package com.nikhil.officetv;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/**
 * Office TV 5.2: the TV's own Google Cast receiver (Chromecast built-in on Android TV / Google TV), so a phone can
 * share its screen with the phone's built-in Cast / Screen cast / Smart View, without installing any app. Office TV
 * does not take part in that stream: it only tells people the name the TV has in the phone's Cast list (the QR
 * link's cast= and castName=, the home screen's phone card and the status' castReceiver and castName).
 */
final class BuiltInCast {
    /** Packages of the built-in Cast receiver ("Chromecast built-in"); listed in the manifest's queries (API 30+). */
    static final String[] RECEIVER_PACKAGES = {"com.google.android.apps.mediashell"};
    static final int MAX_NAME = 40;

    private BuiltInCast() {}

    /** Answers whether a package is installed and enabled (PackageManager on the TV, a fake in tests). */
    interface Packages {
        boolean enabled(String pkg);
    }

    /** True if one of the receiver packages is installed and enabled. */
    static boolean available(Packages p) {
        if (p == null) return false;
        for (String pkg : RECEIVER_PACKAGES) {
            try {
                if (p.enabled(pkg)) return true;
            } catch (RuntimeException ignored) {
            }
        }
        return false;
    }

    /** This TV has a built-in Cast receiver; false if that cannot be found out. */
    static boolean available(Context c) {
        final PackageManager pm;
        try {
            pm = c.getPackageManager();
        } catch (RuntimeException e) {
            return false;
        }
        if (pm == null) return false;
        return available(new Packages() {
            @Override
            public boolean enabled(String pkg) {
                try {
                    ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
                    return ai != null && ai.enabled;
                } catch (PackageManager.NameNotFoundException e) {
                    return false;
                }
            }
        });
    }

    /**
     * The TV's name as phones see it in their Cast list: Settings.Global "device_name" (API 25+), else
     * Settings.Secure "bluetooth_name", else the model.
     */
    static String deviceName(Context c) {
        String global = null, bt = null;
        if (Build.VERSION.SDK_INT >= 25) {
            try {
                global = Settings.Global.getString(c.getContentResolver(), "device_name");
            } catch (RuntimeException ignored) {
            }
        }
        if (clean(global).isEmpty()) {
            try {
                bt = Settings.Secure.getString(c.getContentResolver(), "bluetooth_name");
            } catch (RuntimeException ignored) {
            }
        }
        return pickName(global, bt, Build.MODEL);
    }

    /** The first non-empty of the three, cleaned; "Android TV" if all are empty. */
    static String pickName(String global, String bluetooth, String model) {
        for (String s : new String[] {global, bluetooth, model}) {
            String v = clean(s);
            if (!v.isEmpty()) return v;
        }
        return "Android TV";
    }

    /** Printable characters only, single spaces, at most MAX_NAME characters. */
    static String clean(String s) {
        if (s == null) return "";
        StringBuilder b = new StringBuilder();
        boolean space = false;
        for (int i = 0; i < s.length() && b.length() < MAX_NAME; i++) {
            char ch = s.charAt(i);
            int type = Character.getType(ch);
            if (Character.isWhitespace(ch) || Character.isSpaceChar(ch)) {
                space = b.length() > 0;
                continue;
            }
            if (type == Character.CONTROL || type == Character.FORMAT || type == Character.UNASSIGNED
                    || type == Character.PRIVATE_USE || type == Character.SURROGATE) continue;
            if (space && b.length() < MAX_NAME - 1) b.append(' ');
            space = false;
            b.append(ch);
        }
        return b.toString().trim();
    }

    /** Same room name, ignoring case and spaces. */
    static boolean sameName(String a, String b) {
        return clean(a).replace(" ", "").toLowerCase(Locale.ROOT).equals(clean(b).replace(" ", "").toLowerCase(Locale.ROOT));
    }

    /** The home screen phone card's first line. */
    static String homeLine(boolean cast, String castName) {
        if (!cast) return "This TV has no built-in Cast: install the Office TV app on the phone, then scan this code.";
        return "Phone, no app: open Quick Settings → Cast / Screen cast / Smart View → " + clean(castName);
    }

    /** The rename hint when the two names differ, else null. */
    static String renameHint(boolean cast, String castName, String tvName) {
        if (!cast || sameName(castName, tvName)) return null;
        return "Rename TV in Office TV and in TV Settings → Device name to the same room name";
    }

    /** Status fields (additive, 5.2+): castReceiver (bool) and castName ("" without a receiver). */
    static void putStatus(JSONObject o, boolean cast, String castName) throws JSONException {
        o.put("castReceiver", cast);
        o.put("castName", cast ? clean(castName) : "");
    }

    static void putStatus(JSONObject o, Context c) throws JSONException {
        Info i = info(c);
        putStatus(o, i.cast, i.name);
    }

    /** What the home screen and the status show; looked up again at most every 30 s (the home screen ticks often). */
    static final class Info {
        final boolean cast;
        final String name;

        Info(boolean cast, String name) {
            this.cast = cast;
            this.name = name;
        }
    }

    private static final long CACHE_MS = 30000;
    private static Info cached;
    private static long cachedAt;

    static synchronized Info info(Context c) {
        long now = System.nanoTime() / 1000000L;
        if (cached == null || now - cachedAt > CACHE_MS) {
            boolean cast = available(c);
            cached = new Info(cast, cast ? deviceName(c) : "");
            cachedAt = now;
        }
        return cached;
    }
}
