package com.nikhil.officetv;

import com.nikhil.officetv.mirror.MirrorProtocol;

/**
 * Office TV 5.2: the phone QR link (Qr.phoneLink) carries cast=1|0 and castName= (the TV's name in the phone's Cast
 * list) after the 5.1 parameters; the app's own link parser still reads it, and the QR code stays small.
 */
public final class PhoneLinkTest {
    private static int pass;
    private static int fail;

    private static void ok(boolean cond, String name) {
        if (cond) pass++;
        else fail++;
        System.out.println((cond ? "  ok   " : "  FAIL ") + name);
    }

    private static void eq(Object want, Object got, String name) {
        boolean same = want == null ? got == null : want.equals(got);
        ok(same, same ? name : name + "  expected=" + want + " actual=" + got);
    }

    public static void main(String[] args) throws Exception {
        byte[] secret = new byte[32];
        for (int i = 0; i < 32; i++) secret[i] = (byte) (i * 7 + 3);
        String k = MirrorProtocol.base64UrlEncode(secret);

        System.out.println("-- 5.2 phone link: cast parameters");
        String base = Qr.PHONE_PAGE + "#h=192.168.1.20&p=47300&k=" + k + "&n=Board%20Room&c=4821";
        eq(base, Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821"), "5.1 link unchanged");
        eq(base + "&cast=1&castName=Board%20Room",
                Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821", true, "Board Room"), "cast=1 and the Cast name");
        eq(base + "&cast=0", Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821", false, "Board Room"),
                "cast=0: no castName");
        eq(base + "&cast=1", Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821", true, "  "),
                "cast=1 with an empty name: no castName");
        eq(base + "&cast=1&castName=Caf%C3%A9%20%26%20Lab%20%231%3D2",
                Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821", true, "Café & Lab #1=2"),
                "castName URL-encoded (& # = and UTF-8)");

        System.out.println("-- 5.2 phone link: the app still reads it");
        MirrorProtocol.Link l = MirrorProtocol.Link.parse(
                Qr.phoneLink("192.168.1.20", 47300, secret, "Board Room", "4821", true, "Café & Lab #1=2"));
        ok(l != null && "192.168.1.20".equals(l.host) && l.port == 47300 && "Board Room".equals(l.name)
                && java.util.Arrays.equals(secret, l.secret), "MirrorProtocol.Link.parse ignores cast and castName");

        System.out.println("-- 5.2 phone link: QR size");
        String forty = "Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww";
        String longest = Qr.phoneLink("192.168.100.200", 47309, secret, forty, "4821", true, forty + "xyz");
        ok(longest.endsWith("&castName=" + forty), "castName at most 40 characters");
        ok(longest.length() <= 260, "longest ASCII link is " + longest.length() + " chars (<= 260)");
        int version = qrVersion(longest);
        ok(version > 0 && version <= 13, "QR version " + version + " at ECC M (<= 13: still scannable at 140 dp on the TV)");

        System.out.println("PhoneLinkTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    private static int qrVersion(String text) throws Exception {
        java.util.Map<com.google.zxing.EncodeHintType, Object> hints = new java.util.EnumMap<>(com.google.zxing.EncodeHintType.class);
        hints.put(com.google.zxing.EncodeHintType.CHARACTER_SET, "UTF-8");
        com.google.zxing.qrcode.encoder.QRCode qr = com.google.zxing.qrcode.encoder.Encoder.encode(text,
                com.google.zxing.qrcode.decoder.ErrorCorrectionLevel.M, hints);
        return qr.getVersion().getVersionNumber();
    }
}
