package com.nikhil.officetv.sos;

/**
 * Office TV 5.0: the school's SOS public key (PROTOCOL.md section 12). Every TV trusts only messages signed with the
 * matching private key, which exists only on admin phones (encrypted with each admin's PIN) and offline with the
 * school. Pure Java.
 * <p>
 * To set the real key: run {@code node tv-app/tools/sos-keys.mjs generate}, put its PUBLIC line here, set
 * {@link #PLACEHOLDER} to false, keep its PRIVATE line offline (never in this repository), and make admin QR codes
 * with {@code sos-keys.mjs admin-qr}. A new key needs a new APK on every TV and new admin QR codes.
 */
public final class SosKeys {
    private SosKeys() {}

    /**
     * PLACEHOLDER. Generated with sos-keys.mjs generate; its private half was thrown away, so no phone can sign for
     * it: SOS does nothing until the lead replaces this with the school's real public key (X.509 / SubjectPublicKeyInfo
     * DER, base64url or standard base64).
     */
    public static final String PUBLIC_KEY =
            "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEgthiYSokZis6vl9o58bvnP85XNO5P2CEEUItH9ASCJJNslYbWpXqmrVt6KChisclvipSJZzXKNGbllkszxHOTg";

    /** True while {@link #PUBLIC_KEY} is the placeholder above (admin phones then say SOS is not set up). */
    public static final boolean PLACEHOLDER = true;
}
