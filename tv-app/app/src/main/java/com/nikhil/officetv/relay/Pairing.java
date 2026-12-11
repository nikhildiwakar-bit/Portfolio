package com.nikhil.officetv.relay;

import java.io.UnsupportedEncodingException;
import java.nio.charset.Charset;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Locale;

/** Pairing code helpers (PROTOCOL.md sections 1, 2, 7). Pure Java, safe on Android API 21. */
public final class Pairing {
    public static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    public static final String CONTROLLER_URL = "https://fs-office-tv.up.railway.app/";
    public static final String DEFAULT_RELAY = "https://ntfy.sh";
    public static final int LENGTH = 10;
    /** Office TV 3.6+: a 4-digit code, new every time the app opens (PROTOCOL.md section 1). */
    public static final int SHORT_LENGTH = 4;
    /**
     * Office TV 4.9+ line mode: a personal code, the TV code plus a 2-digit suffix that is unique on that TV ("4821-37").
     * Same topic as its TV code; its own key (v3).
     */
    public static final int SLOT_LENGTH = 6;

    static final Charset UTF8 = Charset.forName("UTF-8");
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private Pairing() {}

    /** A new random 10-symbol code (50 bits). */
    public static String newCode(SecureRandom r) {
        if (r == null) r = new SecureRandom();
        char[] c = new char[LENGTH];
        for (int i = 0; i < LENGTH; i++) c[i] = ALPHABET.charAt(r.nextInt(ALPHABET.length()));
        return new String(c);
    }

    /** A new random 4-digit code ("0000".."9999"). */
    public static String newShortCode(SecureRandom r) {
        if (r == null) r = new SecureRandom();
        char[] c = new char[SHORT_LENGTH];
        for (int i = 0; i < SHORT_LENGTH; i++) c[i] = (char) ('0' + r.nextInt(10));
        return new String(c);
    }

    /** True for a 4-digit code. */
    public static boolean isShort(String code) {
        if (code == null || code.length() != SHORT_LENGTH) return false;
        for (int i = 0; i < SHORT_LENGTH; i++) if (code.charAt(i) < '0' || code.charAt(i) > '9') return false;
        return true;
    }

    /** True for a 6-digit personal code (TV code + 2-digit suffix, Office TV 4.9+ line mode). */
    public static boolean isSlot(String code) {
        if (code == null || code.length() != SLOT_LENGTH) return false;
        for (int i = 0; i < SLOT_LENGTH; i++) if (code.charAt(i) < '0' || code.charAt(i) > '9') return false;
        return true;
    }

    /** The TV code of a personal code ("482137" -> "4821"); any other valid code itself; null if invalid. */
    public static String tvCodeOf(String code) {
        String n = normalize(code);
        if (n == null) return null;
        return isSlot(n) ? n.substring(0, SHORT_LENGTH) : n;
    }

    /** The personal code for a TV code and a 2-digit suffix ("4821" + "37" -> "482137"), or null if invalid. */
    public static String slotCode(String tvCode, String suffix) {
        if (!isShort(tvCode) || suffix == null || suffix.length() != 2) return null;
        String s = tvCode + suffix;
        return isSlot(s) ? s : null;
    }

    /**
     * Uppercase, drop whitespace and '-', map O->0 and I/L->1. Returns the 4-digit or the 10-char code, or null if
     * invalid.
     */
    public static String normalize(String input) {
        if (input == null) return null;
        String up = input.toUpperCase(Locale.ROOT);
        StringBuilder b = new StringBuilder(LENGTH);
        for (int i = 0; i < up.length(); i++) {
            char ch = up.charAt(i);
            if (isSeparator(ch)) continue;
            if (ch == 'O') ch = '0';
            else if (ch == 'I' || ch == 'L') ch = '1';
            if (ALPHABET.indexOf(ch) < 0) return null;
            b.append(ch);
            if (b.length() > LENGTH) return null;
        }
        String s = b.toString();
        if (isShort(s) || isSlot(s)) return s;
        return s.length() == LENGTH ? s : null;
    }

    /** Whitespace and dashes users may type or paste between the groups (same set as the controller page). */
    private static boolean isSeparator(char ch) {
        return ch == '-' || (ch >= '\u2010' && ch <= '\u2015') || ch == '\uFEFF'
                || Character.isWhitespace(ch) || Character.isSpaceChar(ch);
    }

    /** "7K3M9QX2TD" -> "7K3M9-QX2TD", "4821" -> "4821"; "" for invalid input (same as the controller page). */
    public static String display(String code) {
        String n = normalize(code);
        if (n == null) return "";
        if (isShort(n)) return n;
        if (isSlot(n)) return n.substring(0, SHORT_LENGTH) + "-" + n.substring(SHORT_LENGTH);
        return n.substring(0, 5) + "-" + n.substring(5);
    }

    /**
     * 10-char code: "otv" + first 16 bytes of SHA-256("officetv/topic/v1:" + code) as lowercase hex (35 chars).
     * 4-digit code: "otv2" + first 16 bytes of SHA-256("officetv/topic/v2:" + code) (36 chars).
     * 6-digit personal code: the topic of its TV code (its first 4 digits), so the TV keeps one connection.
     */
    public static String topic(String code) {
        String c = canonical(code);
        if (isSlot(c)) c = c.substring(0, SHORT_LENGTH);
        if (isShort(c)) return "otv2" + hex(sha256("officetv/topic/v2:" + c), 16);
        return "otv" + hex(sha256("officetv/topic/v1:" + c), 16);
    }

    /**
     * 32-byte AES-256-GCM key: SHA-256("officetv/key/v1:" + code), ".../key/v2:" for a 4-digit code, ".../key/v3:" + all
     * 6 digits for a personal code.
     */
    public static byte[] key(String code) {
        String c = canonical(code);
        if (isSlot(c)) return sha256("officetv/key/v3:" + c);
        return sha256((isShort(c) ? "officetv/key/v2:" : "officetv/key/v1:") + c);
    }

    /**
     * Controller link with the code in the URL fragment:
     * CONTROLLER_URL#pair=CODE&name=NAME[&relay=URL]. The relay is omitted when null/empty/default.
     */
    public static String pairUrl(String code, String tvName, String relayOrNull) {
        StringBuilder b = new StringBuilder(CONTROLLER_URL).append("#pair=").append(canonical(code));
        if (tvName != null && !tvName.trim().isEmpty()) b.append("&name=").append(encode(tvName.trim()));
        if (!isDefaultRelay(relayOrNull)) b.append("&relay=").append(encode(relayOrNull.trim()));
        return b.toString();
    }

    /** True for null, "" and https://ntfy.sh (any case, trailing slashes ignored). */
    public static boolean isDefaultRelay(String relay) {
        if (relay == null) return true;
        String r = stripSlashes(relay.trim());
        return r.isEmpty() || r.equalsIgnoreCase(DEFAULT_RELAY);
    }

    static String stripSlashes(String s) {
        int end = s.length();
        while (end > 0 && s.charAt(end - 1) == '/') end--;
        return s.substring(0, end);
    }

    /** Normalized code when valid, otherwise the raw input (never throws). */
    private static String canonical(String code) {
        String n = normalize(code);
        return n != null ? n : (code == null ? "" : code);
    }

    /** Percent-encodes everything except RFC 3986 unreserved characters (spaces become %20, not +). */
    static String encode(String s) {
        byte[] bytes;
        try {
            bytes = s.getBytes("UTF-8");
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
        StringBuilder b = new StringBuilder(bytes.length * 3);
        for (byte x : bytes) {
            int c = x & 0xff;
            if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
                    || c == '-' || c == '.' || c == '_' || c == '~') {
                b.append((char) c);
            } else {
                b.append('%').append(Character.toUpperCase(HEX[c >> 4])).append(Character.toUpperCase(HEX[c & 15]));
            }
        }
        return b.toString();
    }

    static byte[] sha256(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(UTF8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static String hex(byte[] b, int n) {
        char[] out = new char[n * 2];
        for (int i = 0; i < n; i++) {
            out[2 * i] = HEX[(b[i] >> 4) & 15];
            out[2 * i + 1] = HEX[b[i] & 15];
        }
        return new String(out);
    }
}
