package com.nikhil.officetv.sos;

import java.nio.charset.Charset;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Office TV 5.0 SOS crypto (PROTOCOL.md section 12), pure Java and API 21 safe: ECDSA P-256 ("EC" key factory,
 * "SHA256withECDSA", DER signatures), the school id and topics, and the admin key blob (the private key encrypted
 * with an admin's PIN: PBKDF2-HMAC-SHA256 done here with HmacSHA256, because Android only has
 * PBKDF2WithHmacSHA256 from API 26; then AES-256-GCM bound to the admin's label). tools/sos-keys.mjs is the same in
 * JavaScript; tests/sos-vectors.json keeps both in step.
 */
public final class SosCrypto {
    private SosCrypto() {}

    public static final Charset UTF8 = Charset.forName("UTF-8");
    public static final int KDF_ITERATIONS = 150000;
    public static final String MQTT_PREFIX = "officetv/sos/";
    public static final String NTFY_PREFIX = "otvsos";
    public static final String ADMIN_PAGE = "https://fs-office-tv.up.railway.app/admin.html";
    public static final String ADMIN_APP = "officetv://admin/1";
    private static final String AAD_PREFIX = "officetv/admin/v1:";
    private static final SecureRandom RNG = new SecureRandom();
    private static final char[] B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".toCharArray();

    // ---------------------------------------------------------------- base64url

    /** base64url without padding. */
    public static String b64(byte[] b) {
        StringBuilder out = new StringBuilder((b.length * 4 + 2) / 3);
        int i = 0;
        for (; i + 2 < b.length; i += 3) {
            int v = (b[i] & 0xff) << 16 | (b[i + 1] & 0xff) << 8 | (b[i + 2] & 0xff);
            out.append(B64[v >>> 18]).append(B64[(v >>> 12) & 63]).append(B64[(v >>> 6) & 63]).append(B64[v & 63]);
        }
        int rem = b.length - i;
        if (rem == 1) {
            int v = (b[i] & 0xff) << 16;
            out.append(B64[v >>> 18]).append(B64[(v >>> 12) & 63]);
        } else if (rem == 2) {
            int v = (b[i] & 0xff) << 16 | (b[i + 1] & 0xff) << 8;
            out.append(B64[v >>> 18]).append(B64[(v >>> 12) & 63]).append(B64[(v >>> 6) & 63]);
        }
        return out.toString();
    }

    /** Decodes base64url or standard base64, with or without padding. Throws IllegalArgumentException. */
    public static byte[] unb64(String s) {
        if (s == null) throw new IllegalArgumentException("null base64");
        int len = s.length();
        while (len > 0 && s.charAt(len - 1) == '=') len--;
        if (len % 4 == 1) throw new IllegalArgumentException("bad base64 length");
        byte[] out = new byte[len * 3 / 4];
        int o = 0, acc = 0, bits = 0;
        for (int i = 0; i < len; i++) {
            char ch = s.charAt(i);
            int v;
            if (ch >= 'A' && ch <= 'Z') v = ch - 'A';
            else if (ch >= 'a' && ch <= 'z') v = ch - 'a' + 26;
            else if (ch >= '0' && ch <= '9') v = ch - '0' + 52;
            else if (ch == '-' || ch == '+') v = 62;
            else if (ch == '_' || ch == '/') v = 63;
            else throw new IllegalArgumentException("bad base64 character");
            acc = (acc << 6) | v;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out[o++] = (byte) (acc >> bits);
                acc &= (1 << bits) - 1;
            }
        }
        return out;
    }

    // ---------------------------------------------------------------- keys, ids, topics

    public static PublicKey publicKey(String b64) throws GeneralSecurityException {
        try {
            return KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(unb64(b64)));
        } catch (IllegalArgumentException e) {
            throw new GeneralSecurityException("bad public key");
        }
    }

    public static PrivateKey privateKey(byte[] pkcs8) throws GeneralSecurityException {
        return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(pkcs8));
    }

    /** First 16 hex characters of SHA-256 over the X.509 DER bytes of the public key. */
    public static String schoolId(byte[] publicDer) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(publicDer);
            StringBuilder sb = new StringBuilder(16);
            for (int i = 0; i < 8; i++) sb.append(String.format("%02x", h[i] & 0xff));
            return sb.toString();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public static String schoolId(String publicB64) {
        return schoolId(unb64(publicB64));
    }

    public static String mqttTopic(String schoolId) {
        return MQTT_PREFIX + schoolId;
    }

    public static String ntfyTopic(String schoolId) {
        return NTFY_PREFIX + schoolId;
    }

    // ---------------------------------------------------------------- signatures

    public static byte[] sign(PrivateKey key, String canonical) throws GeneralSecurityException {
        Signature s = Signature.getInstance("SHA256withECDSA");
        s.initSign(key);
        s.update(canonical.getBytes(UTF8));
        return s.sign();
    }

    /** False for a wrong signature, a wrong key or malformed DER (never throws). */
    public static boolean verify(PublicKey key, String canonical, byte[] sig) {
        if (key == null || sig == null) return false;
        try {
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initVerify(key);
            s.update(canonical.getBytes(UTF8));
            return s.verify(sig);
        } catch (GeneralSecurityException | RuntimeException e) {
            return false;
        }
    }

    /** True if the private key signs what the public key verifies (an admin QR for this school). */
    public static boolean matches(PrivateKey priv, PublicKey pub) {
        try {
            String probe = "officetv/sos/keycheck:" + System.nanoTime();
            return verify(pub, probe, sign(priv, probe));
        } catch (GeneralSecurityException | RuntimeException e) {
            return false;
        }
    }

    // ---------------------------------------------------------------- PIN-encrypted admin key

    /** PBKDF2-HMAC-SHA256 (RFC 8018) with HmacSHA256, which every Android version has. */
    public static byte[] pbkdf2(byte[] password, byte[] salt, int iterations, int length) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(password, "HmacSHA256"));
        int hlen = mac.getMacLength();
        byte[] out = new byte[length];
        int blocks = (length + hlen - 1) / hlen;
        for (int b = 1; b <= blocks; b++) {
            mac.update(salt);
            mac.update(new byte[] {(byte) (b >>> 24), (byte) (b >>> 16), (byte) (b >>> 8), (byte) b});
            byte[] u = mac.doFinal();
            byte[] t = u.clone();
            for (int i = 1; i < iterations; i++) {
                u = mac.doFinal(u);
                for (int j = 0; j < t.length; j++) t[j] ^= u[j];
            }
            System.arraycopy(t, 0, out, (b - 1) * hlen, Math.min(hlen, length - (b - 1) * hlen));
        }
        return out;
    }

    public static byte[] deriveKey(String pin, byte[] salt) throws GeneralSecurityException {
        return pbkdf2(pin.getBytes(UTF8), salt, KDF_ITERATIONS, 32);
    }

    /** 6 to 12 digits. */
    public static boolean validPin(String pin) {
        return pin != null && pin.matches("[0-9]{6,12}");
    }

    /** The label an admin signs with ("Principal"): 1-40 characters, no '|', no control characters, trimmed. */
    public static boolean validLabel(String s) {
        if (s == null || s.isEmpty() || s.length() > 40 || !s.trim().equals(s)) return false;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '|' || c < 0x20 || c == 0x7f) return false;
        }
        return true;
    }

    /** The private key encrypted with one admin's PIN: what the admin QR code carries and an admin phone stores. */
    public static final class AdminBlob {
        public final String label;
        public final byte[] salt, iv, ct;

        public AdminBlob(String label, byte[] salt, byte[] iv, byte[] ct) {
            this.label = label;
            this.salt = salt;
            this.iv = iv;
            this.ct = ct;
        }

        /** Encrypts with fresh random salt and IV. */
        public static AdminBlob encrypt(String label, String pin, byte[] plaintext) throws GeneralSecurityException {
            byte[] salt = new byte[16], iv = new byte[12];
            RNG.nextBytes(salt);
            RNG.nextBytes(iv);
            return encrypt(label, pin, plaintext, salt, iv);
        }

        public static AdminBlob encrypt(String label, String pin, byte[] plaintext, byte[] salt, byte[] iv)
                throws GeneralSecurityException {
            if (!validLabel(label)) throw new GeneralSecurityException("bad label");
            if (!validPin(pin)) throw new GeneralSecurityException("bad PIN");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(deriveKey(pin, salt), "AES"), new GCMParameterSpec(128, iv));
            c.updateAAD((AAD_PREFIX + label).getBytes(UTF8));
            return new AdminBlob(label, salt.clone(), iv.clone(), c.doFinal(plaintext));
        }

        /** The plaintext, or null for a wrong PIN (or a changed blob). Slow on purpose (PBKDF2): not on the UI thread. */
        public byte[] decrypt(String pin) {
            if (pin == null || pin.isEmpty()) return null;
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(deriveKey(pin, salt), "AES"), new GCMParameterSpec(128, iv));
                c.updateAAD((AAD_PREFIX + label).getBytes(UTF8));
                return c.doFinal(ct);
            } catch (GeneralSecurityException | RuntimeException e) {
                return null;
            }
        }

        /** l=..&s=..&i=..&k=.. (base64url). */
        public String query() {
            return "l=" + b64(label.getBytes(UTF8)) + "&s=" + b64(salt) + "&i=" + b64(iv) + "&k=" + b64(ct);
        }

        /** What the admin QR code shows: the https page (hands it to the app; the fragment never reaches a server). */
        public String httpsLink() {
            return ADMIN_PAGE + "#v=1&" + query();
        }

        /** officetv://admin/1?l=..&s=..&i=..&k=.. (the app's own link; admin.html opens it). */
        public String appLink() {
            return ADMIN_APP + "?" + query();
        }

        /**
         * Parses an admin link: officetv://admin/1?l=&s=&i=&k=, the https page with #v=1&l=..., or just the query.
         * Null when anything is missing or malformed.
         */
        public static AdminBlob parse(String link) {
            if (link == null || link.length() > 4096) return null;
            String q;
            if (link.startsWith(ADMIN_APP + "?")) {
                q = link.substring(ADMIN_APP.length() + 1);
            } else if (link.startsWith(ADMIN_PAGE)) {
                int h = link.indexOf('#');
                if (h < 0) return null;
                q = link.substring(h + 1);
            } else if (link.startsWith("l=") || link.startsWith("v=")) {
                q = link;
            } else {
                return null;
            }
            String l = null, s = null, i = null, k = null, v = null;
            for (String kv : q.split("&")) {
                int e = kv.indexOf('=');
                if (e <= 0) continue;
                String name = kv.substring(0, e), val = kv.substring(e + 1);
                if (name.equals("l")) l = val;
                else if (name.equals("s")) s = val;
                else if (name.equals("i")) i = val;
                else if (name.equals("k")) k = val;
                else if (name.equals("v")) v = val;
            }
            if (v != null && !v.equals("1")) return null;
            if (l == null || s == null || i == null || k == null) return null;
            try {
                String label = new String(unb64(l), UTF8);
                byte[] salt = unb64(s), iv = unb64(i), ct = unb64(k);
                if (!validLabel(label) || salt.length < 8 || iv.length != 12 || ct.length < 17 || ct.length > 1024) return null;
                return new AdminBlob(label, salt, iv, ct);
            } catch (IllegalArgumentException e) {
                return null;
            }
        }
    }
}
