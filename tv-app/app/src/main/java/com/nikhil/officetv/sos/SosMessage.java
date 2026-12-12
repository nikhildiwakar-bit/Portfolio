package com.nikhil.officetv.sos;

import org.json.JSONException;
import org.json.JSONObject;

import java.security.GeneralSecurityException;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;

/**
 * One SOS message (PROTOCOL.md section 12):
 * {"v":1,"kind":"sos"|"clear"|"drill","id":"16 x [a-z0-9]","ts":ms,"by":"Principal","sig":"base64url DER"}.
 * The signature covers "v|kind|id|ts|by|schoolId". Pure Java (org.json).
 */
public final class SosMessage {
    public static final String SOS = "sos", CLEAR = "clear", DRILL = "drill";
    /** Larger texts are not SOS messages. */
    public static final int MAX_TEXT = 1024;
    private static final String ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
    private static final SecureRandom RNG = new SecureRandom();

    public final String kind;
    public final String id;
    public final long ts;
    public final String by;
    public final byte[] sig;

    public SosMessage(String kind, String id, long ts, String by, byte[] sig) {
        this.kind = kind;
        this.id = id;
        this.ts = ts;
        this.by = by;
        this.sig = sig;
    }

    public static boolean validKind(String k) {
        return SOS.equals(k) || CLEAR.equals(k) || DRILL.equals(k);
    }

    static boolean validId(String id) {
        if (id == null || id.length() != 16) return false;
        for (int i = 0; i < 16; i++) if (ID_CHARS.indexOf(id.charAt(i)) < 0) return false;
        return true;
    }

    public static String newId() {
        char[] c = new char[16];
        for (int i = 0; i < c.length; i++) c[i] = ID_CHARS.charAt(RNG.nextInt(ID_CHARS.length()));
        return new String(c);
    }

    public String canonical(String schoolId) {
        return canonical(kind, id, ts, by, schoolId);
    }

    public static String canonical(String kind, String id, long ts, String by, String schoolId) {
        return "1|" + kind + "|" + id + "|" + ts + "|" + by + "|" + schoolId;
    }

    /** True if the signature is the school's (the school id is derived from the same key's bytes). */
    public boolean verify(PublicKey key, String schoolId) {
        return SosCrypto.verify(key, canonical(schoolId), sig);
    }

    /** A new signed message (admin phone). */
    public static SosMessage create(String kind, String by, PrivateKey key, String schoolId, long ts, String id)
            throws GeneralSecurityException {
        if (!validKind(kind) || !SosCrypto.validLabel(by) || !validId(id) || ts <= 0) {
            throw new GeneralSecurityException("bad message fields");
        }
        return new SosMessage(kind, id, ts, by, SosCrypto.sign(key, canonical(kind, id, ts, by, schoolId)));
    }

    public String toJson() {
        try {
            return new JSONObject().put("v", 1).put("kind", kind).put("id", id).put("ts", ts).put("by", by)
                    .put("sig", SosCrypto.b64(sig)).toString();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Parses and checks the fields (not the signature). Null if it is not a well-formed v1 SOS message. */
    public static SosMessage parse(String text) {
        if (text == null || text.length() > MAX_TEXT) return null;
        try {
            JSONObject o = new JSONObject(text);
            Object v = o.opt("v");
            if (!(v instanceof Number) || ((Number) v).doubleValue() != 1) return null;
            String kind = o.optString("kind", "");
            String id = o.optString("id", "");
            Object t = o.opt("ts");
            if (!(t instanceof Number)) return null;
            long ts = ((Number) t).longValue();
            if (ts <= 0 || ((Number) t).doubleValue() != (double) ts) return null;
            String by = o.optString("by", "");
            String sig = o.optString("sig", "");
            if (!validKind(kind) || !validId(id) || !SosCrypto.validLabel(by) || sig.isEmpty()) return null;
            return new SosMessage(kind, id, ts, by, SosCrypto.unb64(sig));
        } catch (Exception e) {
            // JSONException (checked on Android, unchecked in newer org.json: one catch for both) or bad base64.
            return null;
        }
    }
}
