package com.nikhil.officetv.sos;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Arrays;

/**
 * Office TV 5.0 SOS crypto against tests/sos-vectors.json (made by tools/sos-keys.mjs vectors) and on its own: signatures
 * (tamper, wrong key), the school id and topics, PBKDF2-HMAC-SHA256, the PIN-encrypted admin key (right and wrong PIN,
 * a changed label), the admin links and message parsing.
 */
public final class SosCryptoTest {
    private static int pass, fail;

    private static void ok(boolean c, String name) {
        if (c) pass++;
        else fail++;
        System.out.println((c ? "  ok   " : "  FAIL ") + name);
    }

    private static void eq(Object want, Object got, String name) {
        boolean same = want == null ? got == null : want.equals(got);
        ok(same, same ? name : name + "  expected=" + want + " actual=" + got);
    }

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    private static KeyPair newPair() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        return g.generateKeyPair();
    }

    public static void main(String[] args) throws Exception {
        String path = args.length > 0 ? args[0] : "tv-app/tests/sos-vectors.json";
        JSONObject v = new JSONObject(new String(Files.readAllBytes(Paths.get(path)), StandardCharsets.UTF_8));
        vectors(v);
        javaSigns();
        admin(v);
        adminRoundTrip();
        parsing();
        keys();
        System.out.println("SosCryptoTest: " + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }

    static void vectors(JSONObject v) throws Exception {
        System.out.println("-- vectors from tools/sos-keys.mjs");
        String pubB64 = v.getString("publicKey");
        PublicKey pub = SosCrypto.publicKey(pubB64);
        String sid = SosCrypto.schoolId(pubB64);
        eq(v.getString("schoolId"), sid, "school id = first 16 hex of SHA-256(X.509)");
        eq(v.getString("mqttTopic"), SosCrypto.mqttTopic(sid), "MQTT topic");
        eq(v.getString("ntfyTopic"), SosCrypto.ntfyTopic(sid), "ntfy topic");
        JSONArray valid = v.getJSONArray("valid");
        SosMessage first = SosMessage.parse(valid.getJSONObject(0).toString());
        eq(v.getString("canonical"), first.canonical(sid), "canonical string v|kind|id|ts|by|schoolId");
        for (int i = 0; i < valid.length(); i++) {
            SosMessage m = SosMessage.parse(valid.getJSONObject(i).toString());
            ok(m != null && m.verify(pub, sid), "JavaScript signature verifies in Java: " + valid.getJSONObject(i).getString("kind")
                    + " by " + valid.getJSONObject(i).getString("by"));
        }
        JSONArray t = v.getJSONArray("tampered");
        for (int i = 0; i < t.length(); i++) {
            SosMessage m = SosMessage.parse(t.getJSONObject(i).toString());
            ok(m != null && !m.verify(pub, sid), "tampered message " + i + " is refused");
        }
        SosMessage w = SosMessage.parse(v.getJSONObject("wrongKey").toString());
        ok(w != null && !w.verify(pub, sid), "message signed with another key is refused");
        ok(!first.verify(pub, "0000000000000000"), "another school id does not verify");
        JSONObject kdf = v.getJSONObject("kdf");
        byte[] k = SosCrypto.deriveKey(kdf.getString("pin"), SosCrypto.unb64(kdf.getString("salt")));
        eq(kdf.getString("keyHex"), hex(k), "PBKDF2-HMAC-SHA256 (" + kdf.getInt("iterations") + " iterations) = node");
        eq(SosCrypto.KDF_ITERATIONS, kdf.getInt("iterations"), "same iteration count");
        javax.crypto.SecretKeyFactory f = javax.crypto.SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
        byte[] jdk = f.generateSecret(new javax.crypto.spec.PBEKeySpec(kdf.getString("pin").toCharArray(),
                SosCrypto.unb64(kdf.getString("salt")), 1000, 256)).getEncoded();
        eq(hex(jdk), hex(SosCrypto.pbkdf2(kdf.getString("pin").getBytes(StandardCharsets.UTF_8),
                SosCrypto.unb64(kdf.getString("salt")), 1000, 32)), "own PBKDF2 = the JDK's PBKDF2WithHmacSHA256");
    }

    static void javaSigns() throws Exception {
        System.out.println("-- Java signs, Java verifies");
        KeyPair kp = newPair();
        String sid = SosCrypto.schoolId(kp.getPublic().getEncoded());
        SosMessage m = SosMessage.create("sos", "Principal", kp.getPrivate(), sid, 1760000000000L, SosMessage.newId());
        SosMessage back = SosMessage.parse(m.toJson());
        ok(back != null && back.verify(kp.getPublic(), sid), "signed message survives JSON and verifies");
        SosMessage changed = new SosMessage("clear", back.id, back.ts, back.by, back.sig);
        ok(!changed.verify(kp.getPublic(), sid), "kind changed: refused");
        SosMessage later = new SosMessage("sos", back.id, back.ts + 600000, back.by, back.sig);
        ok(!later.verify(kp.getPublic(), sid), "time changed (replay with a new time): refused");
        ok(!back.verify(newPair().getPublic(), sid), "wrong public key: refused");
        byte[] bad = back.sig.clone();
        bad[bad.length - 1] ^= 1;
        ok(!new SosMessage("sos", back.id, back.ts, back.by, bad).verify(kp.getPublic(), sid), "flipped signature bit: refused");
        ok(!new SosMessage("sos", back.id, back.ts, back.by, new byte[] {1, 2, 3}).verify(kp.getPublic(), sid), "garbage signature: refused, no exception");
        ok(m.toJson().contains("\"id\":\"" + m.id + "\""), "JSON has the id in the form the publisher's echo check looks for");
        ok(SosCrypto.matches(kp.getPrivate(), kp.getPublic()), "key pair matches");
        ok(!SosCrypto.matches(kp.getPrivate(), newPair().getPublic()), "other public key does not match");
    }

    static void admin(JSONObject v) throws Exception {
        System.out.println("-- admin QR (vectors)");
        JSONObject a = v.getJSONObject("admin");
        byte[] plain = SosCrypto.unb64(a.getString("plaintext"));
        SosCrypto.AdminBlob https = SosCrypto.AdminBlob.parse(a.getString("httpsLink"));
        SosCrypto.AdminBlob app = SosCrypto.AdminBlob.parse(a.getString("appLink"));
        ok(https != null && app != null, "https and officetv:// admin links parse");
        eq(a.getString("label"), https.label, "label");
        ok(Arrays.equals(plain, https.decrypt(a.getString("pin"))), "right PIN decrypts (https link)");
        ok(Arrays.equals(plain, app.decrypt(a.getString("pin"))), "right PIN decrypts (app link)");
        ok(https.decrypt(a.getString("wrongPin")) == null, "wrong PIN: null");
        ok(https.decrypt("") == null, "empty PIN: null");
        SosCrypto.AdminBlob again = SosCrypto.AdminBlob.encrypt(a.getString("label"), a.getString("pin"), plain, https.salt, https.iv);
        eq(a.getString("httpsLink"), again.httpsLink(), "Java encryption with the same salt and IV = the tool's link");
        eq(a.getString("appLink"), again.appLink(), "officetv://admin/1 link = the tool's");
        SosCrypto.AdminBlob relabeled = new SosCrypto.AdminBlob("Someone else", https.salt, https.iv, https.ct);
        ok(relabeled.decrypt(a.getString("pin")) == null, "label changed in the QR code: refused (label is authenticated)");
        ok(SosCrypto.AdminBlob.parse(a.getString("appLink").replace("k=", "x=")) == null, "missing k: no blob");
        ok(SosCrypto.AdminBlob.parse("https://example.com/admin.html#" + https.query()) == null, "another site: no blob");
        ok(SosCrypto.AdminBlob.parse(SosCrypto.ADMIN_PAGE + "#v=2&" + https.query()) == null, "unknown version: no blob");
        ok(SosCrypto.AdminBlob.parse(https.query()) != null, "the bare query (stored on the phone) parses");
    }

    static void adminRoundTrip() throws Exception {
        System.out.println("-- admin key round trip with a real key");
        KeyPair kp = newPair();
        SosCrypto.AdminBlob b = SosCrypto.AdminBlob.encrypt("Vice Principal", "246810", kp.getPrivate().getEncoded());
        SosCrypto.AdminBlob parsed = SosCrypto.AdminBlob.parse(b.httpsLink());
        byte[] plain = parsed.decrypt("246810");
        PrivateKey k = SosCrypto.privateKey(plain);
        ok(SosCrypto.matches(k, kp.getPublic()), "decrypted key signs for the school key");
        ok(parsed.decrypt("246811") == null, "off-by-one PIN: refused");
        SosCrypto.AdminBlob other = SosCrypto.AdminBlob.encrypt("Teacher", "135790", plain);
        ok(!Arrays.equals(other.salt, b.salt) && !Arrays.equals(other.iv, b.iv), "re-encrypting uses a new salt and IV");
        ok(Arrays.equals(plain, other.decrypt("135790")), "re-encrypted for another admin with their PIN");
        ok(other.decrypt("246810") == null, "the first admin's PIN does not open the second admin's QR");
        boolean threw = false;
        try {
            SosCrypto.AdminBlob.encrypt("Teacher", "12345", plain);
        } catch (java.security.GeneralSecurityException e) {
            threw = true;
        }
        ok(threw, "a 5-digit PIN is refused");
        ok(b.httpsLink().length() < 400, "admin QR text is short enough for a phone screen (" + b.httpsLink().length() + " chars)");
    }

    static void parsing() {
        System.out.println("-- message parsing");
        String good = "{\"v\":1,\"kind\":\"sos\",\"id\":\"abcdefghij012345\",\"ts\":1760000000000,\"by\":\"Principal\",\"sig\":\"AQID\"}";
        ok(SosMessage.parse(good) != null, "well-formed message parses");
        ok(SosMessage.parse(good.replace("\"v\":1", "\"v\":2")) == null, "v 2: refused");
        ok(SosMessage.parse(good.replace("\"sos\"", "\"fire\"")) == null, "unknown kind: refused");
        ok(SosMessage.parse(good.replace("abcdefghij012345", "ABCDEFGHIJ012345")) == null, "id with capitals: refused");
        ok(SosMessage.parse(good.replace("abcdefghij012345", "abc")) == null, "short id: refused");
        ok(SosMessage.parse(good.replace("Principal", "Prin|cipal")) == null, "'|' in the label: refused");
        ok(SosMessage.parse(good.replace("1760000000000", "-5")) == null, "negative time: refused");
        ok(SosMessage.parse(good.replace("1760000000000", "\"1760000000000\"")) == null, "time as a string: refused");
        ok(SosMessage.parse("not json") == null, "not JSON: null");
        StringBuilder big = new StringBuilder(good);
        while (big.length() < 2000) big.append(' ');
        ok(SosMessage.parse(big.toString()) == null, "over 1024 characters: refused");
        ok(SosCrypto.validLabel("प्रधानाचार्य"), "Hindi label is fine");
        ok(!SosCrypto.validLabel(" Principal"), "label with a leading space: refused");
        ok(SosCrypto.validPin("123456") && !SosCrypto.validPin("12a456") && !SosCrypto.validPin(null), "PIN rules");
    }

    static void keys() throws Exception {
        System.out.println("-- the compiled key");
        PublicKey k = SosCrypto.publicKey(SosKeys.PUBLIC_KEY);
        ok(k != null, "SosKeys.PUBLIC_KEY is a valid EC public key");
        eq(16, SosCrypto.schoolId(SosKeys.PUBLIC_KEY).length(), "school id has 16 hex characters");
        ok(Arrays.equals(SosCrypto.unb64("AQID+/8"), SosCrypto.unb64("AQID-_8")), "standard and url base64 both decode");
    }
}
