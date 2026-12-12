package com.nikhil.officetv;

import org.json.JSONObject;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Office TV 5.1: who is sharing (PROTOCOL.md section 8, "presenter"). Newer websites send
 * {@code "presenter":{"name","email"?,"source":"chrome"|"typed"}} with "cast start": the name from the laptop's Chrome
 * account (the "Office TV Helper" extension) or typed on the page. Phones (5.1+) send their device name the same way
 * (source "phone", PhoneServer). Everything is cleaned here again: the TV shows it in large type.
 */
final class Presenter {
    static final int NAME_MAX = Prefs.NAME_MAX;
    static final int EMAIL_MAX = 80;
    static final String CHROME = "chrome";
    static final String TYPED = "typed";
    static final String PHONE = "phone";
    /** user@host.tld: no spaces or quotes, a dot in the domain (the website checks the same shape). */
    private static final Pattern EMAIL = Pattern.compile(
            "[a-z0-9._%+'-]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+");
    /** Invisible and direction-changing characters (a name must not reorder or hide text on the TV). */
    private static final Pattern INVISIBLE = Pattern.compile("[\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff\\ufff9-\\ufffb]");

    final String name;
    /** "" unless source is chrome. */
    final String email;
    final String source;

    private Presenter(String name, String email, String source) {
        this.name = name;
        this.email = email;
        this.source = source;
    }

    /** A cleaned presenter, or null when there is no usable name. */
    static Presenter of(String name, String email, String source) {
        String src = CHROME.equals(source) ? CHROME : PHONE.equals(source) ? PHONE : TYPED;
        String e = CHROME.equals(src) ? cleanEmail(email) : "";
        String n = cleanName(name);
        if (n == null && !e.isEmpty()) n = cleanName(nameFromEmail(e));
        if (n == null) return null;
        return new Presenter(n, e, src);
    }

    /** args.presenter of "cast start" (null, or not an object: no presenter, as from websites before 5.1). */
    static Presenter from(JSONObject o) {
        if (o == null) return null;
        return of(o.optString("name", ""), o.optString("email", ""), o.optString("source", ""));
    }

    /** Like Prefs.cleanName (trimmed, single spaces, at most 40 chars), and no invisible or bidi characters. */
    static String cleanName(String s) {
        if (s == null) return null;
        return Prefs.cleanName(INVISIBLE.matcher(s).replaceAll(" "));
    }

    /** Lower case, at most 80 characters, user@host.tld; "" otherwise. */
    static String cleanEmail(String s) {
        if (s == null) return "";
        String e = s.trim().toLowerCase(Locale.US);
        return e.length() <= EMAIL_MAX && EMAIL.matcher(e).matches() ? e : "";
    }

    /** "nikhil.diwakar@school.in" -> "Nikhil Diwakar" (like tv/presenter.js nameFromEmail). */
    static String nameFromEmail(String email) {
        String e = cleanEmail(email);
        if (e.isEmpty()) return "";
        String local = e.substring(0, e.indexOf('@'));
        int plus = local.indexOf('+');
        if (plus > 0) local = local.substring(0, plus);
        StringBuilder b = new StringBuilder();
        for (String p : local.split("[._-]+")) {
            if (p.isEmpty() || p.matches("\\d+")) continue;
            if (b.length() > 0) b.append(' ');
            b.append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        }
        return b.length() > 0 ? b.toString() : local;
    }

    /** The big banner's first line: "Nikhil Diwakar is sharing". */
    String title() {
        return name + " is sharing";
    }

    /** The big banner's second line: the e-mail, or where the name came from. */
    String detail() {
        if (!email.isEmpty()) return email;
        if (PHONE.equals(source)) return "Android phone";
        return "name typed on the laptop";
    }

    /** For logs and the debug event: name, source, and whether an e-mail came with it (never the e-mail itself). */
    String describe() {
        return "name=" + name + " source=" + source + " email=" + (email.isEmpty() ? "no" : "yes");
    }
}
