# Office TV – handoff

Status as of 2026-12-12. Read this first when continuing the work in a new repository or account.

## 1. What this is

Office TV lets a school show a laptop or phone screen on any of its ~500 Android TVs, run several laptops in a
line, and sound an earthquake SOS alarm on every TV at once from an admin's phone.

| Part | Where in the repo | Runs on |
| --- | --- | --- |
| TV + phone app (one APK, `com.nikhil.officetv`) | `tv-app/app/` | Android 5–14 TVs and phones (API 21–34) |
| Laptop website (sender) + receiver page bundled into the APK | `tv/` | Chrome/Edge on laptops; WebView 72+ on TVs |
| Chrome extension "Office TV Helper" (TV camera + presenter name) | `tv/camera-extension/` | School Chromebooks (force-installed) |
| Website container (nginx) | `Dockerfile`, `deploy/` | Railway |
| Optional TURN credentials worker (guests on other networks) | `tv-app/turn-worker/` | Cloudflare Workers (not set up yet) |
| Docs: design + wire protocol | `tv-app/README.md`, `tv-app/PROTOCOL.md` | — |

Signalling goes over public relays: ntfy.sh and three public MQTT brokers (`broker.emqx.io`, `broker.hivemq.com`,
`mqtt.eclipseprojects.io`). Messages are AES-GCM encrypted with a key derived from the TV code. The picture goes over
WebRTC (or "direct video" over a WebRTC data channel to the TV's hardware decoder). Phones mirror over the LAN.

## 2. Version history (4.8 → 5.2)

PR with the whole change: https://github.com/nikhildiwakar-bit/Portfolio/pull/15 (base branch
`release/office-tv-4.8` was made from 4.8 = commit 80008b3, only for review).

| Version | What changed |
| --- | --- |
| 4.9 | A live meeting can never be replaced by another laptop or phone. One code per TV: the code stays across restarts and changes 2 min after each meeting. Two TVs on one code are detected (active probe + passive) and the receiver holds the picture 1 s and ends with `conflict`. Guest dialog defaults to "Don't allow". Sharper picture (website): lower the frame rate, never the size; software 1080p; still-screen refinement. Auto-open: Office TV comes to the front on boot / wake / screensaver exit; Back stays on the home screen. Crash diagnostics: exit reasons, meeting breadcrumb, Problem report screen with QR, no UI-thread waits. "Many laptops" line mode with 10 personal codes. |
| 5.0 | Earthquake SOS (signed ECDSA P-256, retained MQTT, red screen + siren, only admins send / clear). One APK: lite flavor removed. |
| 5.0.1 | Accessibility service removed: Google Play Protect blocked sideloaded installs ("App blocked to protect your device"). Background starts now use "Display over other apps". Never add an Accessibility service again (smoke test fails if one appears). |
| 5.1 | The TV shows who is sharing (name from the laptop's Chrome account via the extension, or typed once on the website). |
| 5.1.1 | Phone mirroring always gets a first picture (TV keeps asking for a key frame; phone nudges its encoder; frame-eating bug since 4.7 fixed). |
| 5.2 | Phones share without an app: the QR page offers the phone's built-in Cast and shows the TV's Cast name; the TV detects a Google Cast receiver. **This is the APK live now.** |
| 5.3 (in progress) | The TV asks "Allow / Don't allow" before showing ANY laptop or phone (setting, default ON). Being built when this file was written; if it is not on the branch, it was not finished. |

## 3. What is live right now

- **APK:** `https://github.com/nikhildiwakar-bit/Portfolio/releases/download/tv-app-latest/OfficeTV.apk` (5.2;
  `OfficeTV-lite.apk` is the same file for old links). Built and published by `.github/workflows/tv-app.yml` on
  every push that touches `tv-app/app/**` or `tv/**` (any branch except `gh-pages`).
- **Laptop website, new version:** `https://nikhildiwakar-bit.github.io/Portfolio/tv/` (GitHub Pages, `gh-pages`
  branch, folder `tv/`; copy `tv/` there by hand after website changes).
- **Laptop website, old version:** `https://fs-office-tv.up.railway.app` (deployed by Pradeep sir from his own repo;
  still on an old version until he redeploys `tv/`).

## 4. Moving to a new repository or account — checklist

1. **Move the code with full history**, all branches: `git clone --mirror` then `git push --mirror` to the new repo.
   The working branch is `claude/tender-hawking-36tumb` (currently also the default branch).
2. **Keep the signing keystore** `tv-app/app/officetv.keystore` (password and alias `officetv`, in
   `tv-app/app/build.gradle`). Every TV only accepts an update signed with this same key. If it is lost, every TV
   must uninstall Office TV and install fresh. Note: the repo is public, so anyone can see this key; consider a
   private repo and moving the key into a GitHub Actions secret.
3. **GitHub Actions:** the workflows only use the built-in `GITHUB_TOKEN` (no other secrets). In the new repo,
   enable Actions and give workflows "Read and write" permission (they create the `tv-app-latest` release).
4. **New links after the move:** the APK link and the GitHub Pages link contain `nikhildiwakar-bit/Portfolio`. Update:
   - Website link and APK link given to staff.
   - GitHub Pages: enable Pages on the `gh-pages` branch in the new repo.
   - Extension origin allow-list: `tv/camera-extension/background.js`, `site-bridge.js`, `manifest.json` (contain
     `nikhildiwakar-bit.github.io`).
5. **Hard-coded website address in the APK** (`fs-office-tv.up.railway.app`) — change all of these together if the
   website moves for good, then build a new APK:
   - `CastActivity.java` `RECEIVER_URL`, `SITE_BASE`
   - `MainActivity.java` `SITE`
   - `relay/Pairing.java` `CONTROLLER_URL`
   - `sos/SosCrypto.java` `ADMIN_PAGE`
   - `Qr.java` `PHONE_PAGE`
   - `tv/index.html`, `tv/receive.js` (help text)
   - tests that assert these strings (`tv-app/tests/jvm/app/*`, `tests/sos-vectors.json`)
6. **SOS keys (do not lose):**
   - Public key is compiled into the app: `sos/SosKeys.java`, school id `e043f6942710e8e0` (MQTT topic
     `officetv/sos/e043f6942710e8e0`).
   - The private key is NOT in the repo. It exists only inside the admin QR codes (encrypted with each admin's
     PIN) and on admin phones. The first admin QR ("Principal") and its PIN were given to the owner separately.
   - Any admin phone can create new admin QR codes ("Create admin QR"). Keep at least one admin phone or the
     Principal QR + PIN safe.
   - If all are lost: run `node tv-app/tools/sos-keys.mjs generate`, put the new PUBLIC key in `SosKeys.java`,
     rebuild, install on every TV, and make new admin QR codes with `sos-keys.mjs admin-qr`.
7. **Extension:** publish `tv/camera-extension` (1.2) on the Chrome Web Store (Private/Unlisted) and force-install
   it from the school's Google Admin console.
8. **Railway:** either Pradeep sir redeploys `tv/` from the new repo, or connect Railway to the new repo directly
   (Dockerfile at the repo root).

## 5. Build and test

```
# Jars for offline compile/JVM tests (Maven Central):
#   org.robolectric:android-all:13-robolectric-9030017, com.google.zxing:core:3.3.0, org.json:json:20240303
J=/path/to/jars
JARS=$J sh tv-app/tests/compile-check.sh                         # must print COMPILE OK
ZXING_JAR=$J/core-3.3.0.jar ORGJSON_JAR=$J/json-20240303.jar \
  ANDROID_ALL_JAR=$J/android-all-13-robolectric-9030017.jar sh tv-app/tests/jvm/run.sh
node --test --test-timeout=60000 tv-app/tests/node/
NODE_PATH=<playwright node_modules> node --test --test-timeout=200000 tv-app/tests/web/   # real Chromium
```

- APK builds only in GitHub Actions (`tv-app.yml`, Gradle 8.9, JDK 17).
- `tv-app-test.yml` runs JVM + node tests and an emulator matrix (API 21, 24, 26, 29, 30, 30 Android TV, 33, 34),
  each with `tv-app/ci/smoke.sh` and, for phones, `tv-app/ci/phone-smoke.sh`. All 9 jobs passed for 5.1.1 and 5.2.
- The phone-mirroring emulator check was flaky before 5.1.1; if it fails once, re-run the failed job and read the
  new `sender=config|nudge` lines it prints.
- Website changes: bump the `?v=` numbers of every changed `tv/*.js` in its importers and in `index.html` /
  `receive.html`.

## 6. Open items

| Item | Owner | Notes |
| --- | --- | --- |
| Test on real TVs: install, one-time setup ("Display over other apps"), laptop share, phone share, auto-open after power off/on | School | Emulators passed; no real-TV report yet. |
| SOS drill on a real TV with a real admin phone | School | Not yet done. |
| Phone install was reported blocked | School → developer | Need a screenshot of the exact message on 5.2. |
| Website redeploy on Railway, or switch staff to the GitHub Pages link | Pradeep sir / school | Until then the Railway site is old (blur fix, names, line codes, no-app phone page missing). |
| Move phone QR page and admin QR link to the GitHub Pages address | Developer | Waiting for the owner's decision (section 4.5). |
| 5.3 "Allow / Don't allow" before every share | Developer | In progress. |
| Unexpected Chromebook screen on a Panasonic TV (photo, 12 Dec) | School | Press Back: if Office TV's home appears it was an Office TV share ("Last share" line shows the name in 5.1+); otherwise it was HDMI or the TV's own Chromecast. |
| YouTube lag when shared from a laptop | — | Expected with screen sharing; the new website lowers it. For video, use YouTube's Cast button or the TV's YouTube app. |
| TURN worker for guests on other networks | Optional | `tv-app/turn-worker/README.md`. |

## 7. Limits to tell users

- SOS needs internet and at least one reachable MQTT broker; a TV switched off at the wall cannot alarm; it is a
  manual alert, not an earthquake detector.
- Phone browsers cannot share their screen (Android/iOS limitation): phones use the built-in Cast (no app) or the
  Office TV app.
- Built-in Cast shares bypass Office TV's protections (no name banner, no takeover rule).
