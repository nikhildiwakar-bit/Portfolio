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

    /** The school's SOS public key (X.509 / SubjectPublicKeyInfo DER, base64url). School id e043f6942710e8e0. */
    public static final String PUBLIC_KEY =
            "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEzSQxiY0ceQaJGwAitLlDOPjma03I6wtLNbhhbL50iJHBE3YSptr8jolZQMEC3jo2O1oGO0pZDCgSzdHszbTzqA";

    /** Was true while {@link #PUBLIC_KEY} was a placeholder (admin phones then say SOS is not set up). */
    public static final boolean PLACEHOLDER = false;
}
