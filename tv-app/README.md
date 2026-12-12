# Office TV

Show your laptop screen on the office TV, like a Chromecast, without cables, adapters or IP addresses.

```
Laptop, Chromebook or MacBook                     Office TV (Android)
  browser: fs-office-tv.up.railway.app   Office TV app
  enter the TV code, pick what to share  ─────────▶  your screen, full size, with sound
```

1. Install the **Office TV** app on the TV once (below). The TV shows a 4-digit code such as `4821` (a new one after each meeting).
2. On the laptop, open **fs-office-tv.up.railway.app** and enter the code.
3. The browser asks what to share (a tab, a window or the whole screen). Pick one and it appears on the TV.
   Next time, the website remembers the TV: one click on **Share my screen**.
4. Stop from the laptop (the browser's "Stop sharing" bar), or press **Back** on the TV remote.
5. The TV shows **who is sharing** (5.1): "Nikhil Diwakar is sharing · nikhil.diwakar@fsksurat.in", from the laptop's
   Google account (with the Office TV Helper extension, below) or a name typed on the page. There is no login.

The browser's screen picker and its one click are required by every browser for privacy; nothing can skip it.

**Android phones (3.3+):** the TV's home screen also shows a QR code. A phone's web browser cannot share the
phone's screen, so the phone needs the Office TV app (the same `OfficeTV.apk` as the TV). On an Android phone on the
same Wi-Fi: install Office TV once, scan the TV's QR code with the camera, open the link with Office TV and tap
**Start now** (a phone without the app gets a page with the install link). The phone screen appears on the TV with low delay, sent straight over the local network (no
internet, no browser). On Android 10 and newer the phone's sound plays on the TV too (3.5+): the first time,
allow Office TV to **record audio** when Android asks. It only takes the sound of apps playing on the phone, never
the microphone. Some apps block capture (for example apps that forbid recording) and stay silent on the TV. On
Android 5–9 the phone sends the picture only. Press **Back** on the remote or **Stop** on the phone to end it.
iPhones are not supported.

## What you need

- **TV:** Android 5.0 or newer (Android TVs, Google TV, interactive panels such as Dahua or Panasonic), with a
  current **Android System WebView** (version 72 or newer; the TV's home screen tells you if it needs an
  update). Tested on a Dahua interactive panel ("Droidlogic t982_ar301", Android 11).
- **Laptop:** a laptop, Chromebook or MacBook with a current desktop browser.
- **Phone (optional):** an Android phone (Android 5.0+; the sound needs Android 10+) on the same Wi-Fi as the
  TV. The network must let devices reach each other (TCP port 47300; guest Wi-Fi with client isolation blocks it).
- **Network:** both need internet. The video goes directly from the laptop to the TV, so it works best when
  both are on the same office network. The network must allow `ntfy.sh` (the free service that passes the
  first encrypted "hello" messages between the website and the TV).

## Install on the TV

1. Download the APK (no login needed):
   **https://github.com/pradipkalsariya-byte/Portfolio/releases/download/tv-app-latest/OfficeTV.apk**
   Open the link in the TV's browser, or download it on a PC and copy it to a USB stick.
2. Open the file with the TV's file manager and choose **Install**. If Android asks, allow installing from
   this source.
3. Open **Office TV**. The home screen shows the TV code and the website address.

Office TV 5.0 is **one APK** for every TV and phone. The old `OfficeTV-lite.apk` link still works, but it is now the
same file as `OfficeTV.apk` (TVs that had the lite app update to the one APK; where Play Protect or "Restricted
setting" blocks the Accessibility service, use "Display over other apps", below).

## One-time setup (Android 10 and newer)

Android 10+ only lets an app open a full-screen view by itself if you allow it. Until then the home screen
shows **Allow Office TV to open automatically**:

- Press **Open Accessibility settings** → **Office TV** → **On**. The service only lets the app open its
  screen-sharing view (and the earthquake SOS screen) and come back to the front when the TV is switched on (it
  notices when the TV's own home screen app opens); it reads nothing on the screen and presses nothing.
- If Android says "Restricted setting" (Android 13+), or Play Protect blocks the service: press **Use "Display over
  other apps" instead** → allow Office TV. Either one is enough.

The row disappears once it is done. Without it, sharing still works while the Office TV home screen is open.

## The TV's home screen

- The **TV code** and where to enter it, in large type for people across the room. It stays the same when the TV
  or Office TV restarts, and changes by itself **2 minutes after each meeting** (so a laptop that shared here
  cannot share to this TV again later from another room), or when another TV turns out to have the same code.
- **Status:** "Online · Ready for screen sharing", or what to do: "No internet" (check Wi-Fi or the cable),
  "Can't reach the connection service" (the network blocks ntfy.sh; ask IT to allow it), "Can't connect
  securely" (fix the TV's date and time), "Busy right now" (the free service's limit; it retries by itself).
- **Keep screen on** (default on): the TV does not go to sleep.
- **When the TV turns on** (default **Office TV**): Office TV comes to the front every time the TV is switched
  on. Choose **TV home** to keep the TV's own home screen instead.
- **Laptops: ask on the TV first** (default, 5.3): before any laptop or phone is shown, the TV asks "Allow / Don't
  allow" and someone at the TV must press Allow. **Laptops: show at once**: laptops on the TV's network appear at
  once, as before 5.3 (a guest on another network is still asked).
- **Other TV apps:** the TV's own launcher (apps, inputs, settings). Office TV stays in the background until the
  TV is switched off and on again. **Back** on the remote keeps the Office TV home screen.
- **Share a phone:** a QR code with the TV's local address and a secret, and the TV address as text.
  It updates by itself when the TV's IP address changes. 5.2: on TVs with Google Cast built in (Android TV / Google
  TV), the card says "Phone, no app: open Quick Settings → Cast / Screen cast / Smart View → <the TV's Cast name>",
  plus "Rename TV in Office TV and in TV Settings → Device name to the same room name" when the two names differ.
  On TVs without it: "This TV has no built-in Cast: install the Office TV app on the phone".
- **Rename TV:** the name laptops and phones see, for example "Conference Room". Until a TV is renamed, the line
  under "Office TV" says "Name this TV (room name) with Rename TV" in yellow: every unnamed TV is "Office TV" on the
  laptop, so the room name is how people see that they share to the right room.
- **New TV code** (asks first): laptops that saved the old code need the new one, and phones must scan the
  new QR code (a connected phone is disconnected). Use it if the code was
  shared with someone who should no longer use this TV.
- A small line at the bottom with the Android, model, app and WebView versions, why the last share ended, and
  when a laptop was last refused because the TV was busy (for support). Above it, in yellow, **Last problem**
  (the last 7 days, if any) and the **Problem report** button (below).

Office TV starts by itself when the TV powers on or the app is updated, and keeps running in the background.
To make sure it is what the TV shows after every power-on, see the next section.

## Make Office TV open when the TV turns on (all brands)

Office TV 4.9 brings itself to the front every time the TV is switched on: with the remote (standby) or with the
wall switch (a full start). The same APK works on Xiaomi, TCL, Sony, OnePlus, Hisense and other Android TV /
Google TV sets. Each TV needs a few one-time steps, because every brand adds its own power and app settings.

**With the remote, at each TV:**

1. Install `OfficeTV.apk` (4.9 or newer) and open **Office TV** once.
2. If the orange **ONE-TIME SETUP** card shows **Allow Office TV to open automatically**: press **Open
   Accessibility settings** → **Office TV** → **On**.
   - If Android says **"Restricted setting"** (Android 13 and newer): open Settings → Apps → Office TV, press the
     menu (⋮) and choose **Allow restricted settings**, then turn Office TV on in Accessibility again.
   - If there is no such menu: press **Use "Display over other apps" instead**, or use the adb steps below.
3. If the card shows **Start Office TV when the TV turns on**: press **Make Office TV the home app** and allow it
   (or, if Android asks for a home app, choose **Office TV** → **Always**). Many Google TV models do not allow
   another home app; that is fine, Office TV still comes to the front by itself.
4. In the TV's power settings (names differ by brand):
   - **Energy saver / Turn off display / Auto power off:** **Never** (otherwise the TV switches its screen off
     during a meeting).
   - **Quick start / Instant power on / Fast start:** **On** (the remote then puts the TV in standby, and Office TV
     is back within seconds).
   - **Power on behaviour / Power-on input / Boot to:** the last app used, or the TV's home. Not an HDMI input or
     the TV tuner.
   - Leave **Keep screen on** in Office TV at **On**.
5. TVs with their own app manager or cleaner (Xiaomi, TCL and others; it may be called Security, TV Manager,
   Autostart or Memory cleaner): allow Office TV to **start automatically**, and take it out of any **clean apps
   on standby**, boost or memory-cleaner list. Where there is a battery or power optimisation list, set Office TV
   to **Don't optimise**.
6. Test: switch the TV off with the remote, wait 2 minutes, switch it on: Office TV should be on screen within
   about 5 seconds. Switch it off at the wall and on again: Office TV within 1–2 minutes. The small line at the
   bottom of the Office TV screen then says **Auto-open: ok**. If it says "blocked by Android", step 2 is not
   done; "another app stayed in front" means the TV's own launcher won: check steps 3–5.

**With adb (IT, for many TVs):** turn on Developer options → USB or network debugging on the TV once, then from a
computer:

```
adb connect <TV IP address>:5555
adb install -r OfficeTV.apk
adb shell monkey -p com.nikhil.officetv -c android.intent.category.LEANBACK_LAUNCHER 1   # open once (offers the home app)
adb shell appops set com.nikhil.officetv SYSTEM_ALERT_WINDOW allow                     # "Display over other apps"
adb shell appops set com.nikhil.officetv ACCESS_RESTRICTED_SETTINGS allow              # Android 13+ only
adb shell settings get secure enabled_accessibility_services
#   add Office TV to what that printed, separated by ':' (do not remove TalkBack or other services), e.g.:
adb shell settings put secure enabled_accessibility_services <what it printed>:com.nikhil.officetv/com.nikhil.officetv.RemoteA11yService
adb shell settings put secure accessibility_enabled 1
adb shell cmd package set-home-activity com.nikhil.officetv/com.nikhil.officetv.HomeScreen   # Android 7+
#   Android 10+ alternative: adb shell cmd role add-role-holder android.app.role.HOME com.nikhil.officetv
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME   # check
adb shell pm grant com.nikhil.officetv android.permission.CAMERA
adb shell dumpsys deviceidle whitelist +com.nikhil.officetv
```

If `enabled_accessibility_services` printed `null` or nothing, put only
`com.nikhil.officetv/com.nikhil.officetv.RemoteA11yService`. If the home app cannot be set (many Google TV models),
the Accessibility or "Display over other apps" step is what brings Office TV back. To undo the home app, run
`set-home-activity` again with the TV's own launcher (the component that `resolve-activity` printed before).
Vendor app managers and power settings (steps 4–5 above) still have to be set on the TV itself.

Last resort, only on dedicated meeting-room TVs where the Google TV home keeps winning:
`adb shell pm disable-user --user 0 <launcher package>` removes the TV's own home screen (undo:
`adb shell pm enable <launcher package>`). The TV's apps, inputs and settings shortcuts may then be harder to reach.

**How it works:** when the TV starts, wakes from standby or leaves the screensaver, Office TV opens its home screen,
checks after 1, 3, 7 and 12 seconds that it is really in front and tries again (at most 3 more times). In the 20
seconds after the TV is switched on, the Accessibility service also notices the TV's launcher taking the screen
and brings Office TV back (at most 3 times). It never switches a TV on, never opens during a screen share or phone
mirroring, and stays away after **Other TV apps** until the TV is switched off and on again. The home screen's
bottom line and the status (`autoOpen`, `homeApp`) show the last result. **Home** during a screen share leaves
the share (it ends at once or within 30 seconds); Office TV never does that by itself.

## Earthquake SOS (Office TV 5.0)

A school admin can make **every Office TV in the school** show a flashing red **EARTHQUAKE – SOS** screen with a loud
siren, from their Android phone, in a few seconds. Only admins can start it and only admins can stop it ("All
clear"); the TV remote cannot silence it.

**What the TVs do.** The screen wakes up (also from standby) and shows, over everything (also over a laptop share or
a phone mirror): "EARTHQUAKE – SOS", "Leave the building calmly. Follow your teacher.", "भूकंप! शांति से
बाहर निकलें।", who sent it and when. The siren is generated by the app, uses the TV's alarm sound channel, and raises
the TV's alarm and media volume to the maximum (put back afterwards). Back, OK, Home and the volume keys do not end
it; if something covers it, it comes back within 3 seconds. After 60 minutes the siren stops by itself (fail-safe)
but the red screen stays until an admin sends **All clear** (at most 12 hours). **All clear** shows a green "All
clear" for 30 seconds, then the TV is back to normal. A **Practice drill** looks the same, titled "DRILL – practice",
with the siren for 60 seconds only; it ends with **All clear** (or by itself after 60 minutes). A TV that is switched
on during an emergency still gets the alarm (the message servers keep the latest one); if the SOS is over an hour old
by then, it shows "SOS was raised at HH:MM" without the siren.

**Setting up the admins (once, by IT or the lead):**

1. On a computer with Node.js: `node tv-app/tools/sos-keys.mjs generate`. Put the PUBLIC line into
   `app/src/main/java/com/nikhil/officetv/sos/SosKeys.java` (`PUBLIC_KEY`, and set `PLACEHOLDER = false`), build and
   install that APK on every TV. Keep the PRIVATE line **offline** (a password manager or a USB stick in the office
   safe). Never put it in the repository, an e-mail or a chat. Until this is done the app has a placeholder key:
   admin phones say "no school SOS key yet" and nothing reaches the TVs.
2. For the first admin: save the PRIVATE line in a file and run
   `node tv-app/tools/sos-keys.mjs admin-qr --label "Principal" --pin 482913 --private key.txt`. Show the printed
   link as a QR code (any offline QR generator), or on the screen. Delete the file afterwards.
3. On the admin's Android phone: install Office TV (`OfficeTV.apk`), scan the admin QR code with the camera, open it
   with Office TV, type the PIN. The phone now shows "Admin: Principal" and the SOS buttons.
4. More admins (20–25): an admin phone does it, no computer needed: **Create admin QR** → that admin's PIN → the new
   admin's name or role and a new 6-digit PIN (twice) → a QR code on the screen. The new admin scans it with their
   phone's camera and types that PIN (tell it to them in person).

The admin QR code holds the school's key, encrypted with that admin's PIN. Treat it like a key to the fire alarm: do
not photograph, print or send it. To remove an admin, use **Remove admin from this phone** on their phone. If a phone
or a QR code with its PIN is lost, make a new key (step 1, a new APK for all TVs) and new admin QR codes.

**Sending (admin phone, Office TV app):** the phone screen shows a red card **EARTHQUAKE SOS**:

- **SEND EARTHQUAKE SOS**: type your PIN, then press and hold the red button for 2 seconds.
- **ALL CLEAR**: type your PIN, confirm. Stops the siren and the red screens on every TV.
- **Practice drill**: type your PIN, confirm. Afterwards send **ALL CLEAR**.
- **Create admin QR**: see above.

The same card is on the screen after scanning a TV's QR code. The phone says how many message servers accepted the
message ("3 of 3 message servers accepted it, and ntfy.sh"). Phones that are not admins see only a hint "set up as
admin: scan the admin QR code".

**Limits (please tell the staff):**

- It is a **manual alert, not an earthquake detector**. Someone must press the button.
- The admin phone and the TVs need **internet**, and at least one of the public MQTT message servers (broker.emqx.io,
  broker.hivemq.com, mqtt.eclipseprojects.io) must be reachable from the school network. If none is, the TVs fall
  back to ntfy.sh after a minute (it limits how many TVs one school IP may connect).
- A TV that is **switched off at the wall** (or whose standby cuts the network) cannot alarm. A TV in normal standby
  with Office TV running is woken up.
- TVs where Android blocks opening screens from the background (Android 10+ without the one-time setup above) play
  the siren but may not show the red screen: do the one-time setup on every TV.
- Some TVs ignore the app's volume (fixed volume, an external sound bar, a hardware mute): the alarm can only be as
  loud as the TV allows.
- The message servers are public: nobody without an admin QR code and its PIN can raise or stop the alarm (every
  message is signed), but anyone could stop them from carrying it. Keep a second way (the school bell).

## Problem report (Office TV 4.9)

When Office TV "crashed" or a share stopped by itself, the TV keeps a record of it. On the home screen:

- **Office TV restarted after a problem at HH:MM. Share again from the laptop.** (yellow box at the top): the
  app stopped during a meeting and started again. Press **Share** again on the laptop.
- **Last problem: <day time> · <what happened>** (yellow, bottom): the last problem of the last 7 days.
- **Problem report** (button, bottom right; with the remote: Down until it is selected, then OK). It shows the
  TV (model, Android, app, WebView, memory), the problems, the last 5 meetings (how long, laptop or phone,
  WebRTC or direct video, why each ended), Android's own exit reasons (Android 11+: crash, native crash, not
  responding, low memory, web engine update), the last crash and the notes. Down scrolls the text.

**Send it to the developer:** scan the QR code on the Problem report with a phone camera and share the text
it shows (WhatsApp or e-mail), or take a photo of the screen. The QR code is a compressed copy of the report
(`OTVR1:` + base64url of zlib-deflated text, at most 1200 characters; the oldest notes are left out first when
it is too long). It never contains the TV code, the phone QR code's secret or session ids. To read it:

```
python3 -c "import sys,base64,zlib; s=sys.argv[1].split(':',1)[1]; print(zlib.decompress(base64.urlsafe_b64decode(s+'='*(-len(s)%4))).decode())" 'OTVR1:...'
```

**Clear** (asks first) deletes the record on this TV. The laptop sees the same in two status fields
(`lastProblem`, `problems7d`; PROTOCOL.md section 5) once the website shows them.

What the kinds mean: `unexpected` (Office TV stopped during a meeting: killed by Android, a native crash, or the
web engine taking the app with it; Android 11+ adds its reason), `tv-restarted` (the TV restarted or lost power
during a meeting), `renderer-crashed` / `renderer-killed` (the TV's web engine crashed or was closed by Android
for memory; the TV shows "The TV's web engine stopped. Press Share again on the laptop." for 20 s), `crash`
(Java crash, details under Last crash), `native-crash`, `anr` (not responding; the main thread's stack is under
Last crash), `low-memory`, `webview-update`, `killed`.

## Troubleshooting

| What you see | What to do |
|---|---|
| The laptop says the TV needs a one-time setup | Do the setup above on the TV. |
| "Update Android System WebView" (TV or laptop) | Update **Android System WebView** (or Google Chrome) in the TV's app store. |
| The TV shows "Waiting for the laptop…" and nothing comes | The laptop and the TV cannot reach each other directly. Put both on the same office network (not a guest Wi-Fi that isolates devices). |
| "Can't load screen sharing" on the TV | The TV has no internet, or the website is down. Check the TV's network and share again. |
| The phone says "not found on this Wi-Fi" | Put the phone on the same Wi-Fi as the TV (not a guest network that isolates devices), and check the TV is on with Office TV installed. |
| The phone says the QR code is out of date | The TV code was changed. Scan the QR code on the TV again. |
| The phone says the TV is busy | Another phone is mirroring. Stop it there (or press Back on the remote), then try again. |
| The laptop says "This TV is already showing another laptop" | Someone is sharing to this TV. They click Stop sharing on their laptop, or press Back on the TV remote; then share again. If it is your own share that stopped a moment ago (a page reload, Wi-Fi lost), wait up to 45 s or press Back on the remote. |
| The phone says "This TV is showing a laptop right now" | A laptop is sharing to this TV. Stop it there (or press Back on the remote), then try again. |
| The laptop says "The TV could not show your screen" right away, and the TV shows a new code | Another TV had the same code, so nothing was shown on either TV. Type the code the TV shows now and share again. |
| The TV shows "Show this phone's screen on a TV" instead of its code | Android describes this display like a phone. Tap **This device is the TV: show the TV code** at the bottom; the TV remembers it. |
| No sound from the laptop | Press OK on the TV remote once. Share a browser tab with "Share tab audio", or the whole screen with system audio (Windows / ChromeOS). |
| No sound from the phone | The phone needs Android 10 or newer, the TV needs Office TV 3.5 or newer, and Office TV on the phone needs the **record audio** permission (allow it when Android asks, or in the phone's Settings → Apps → Office TV → Permissions → **Microphone**; only the sound of apps playing on the phone is sent, never the microphone). Some apps block capture, for example apps that forbid recording. |

## Privacy and security

- Every message between the website and the TV is end-to-end encrypted with a key derived from the TV code
  (AES-256-GCM). ntfy.sh only sees random-looking text. The video itself never goes through ntfy.sh.
- The TV code travels only in URL fragments, which browsers never send to a server.
- The app has no web server. Its only local-network listener is the phone mirroring port (47300): it
  accepts a phone only if it proves it knows the TV's 32-byte secret from the QR code (HMAC-SHA256 challenge),
  shows one phone at a time, and only shows its picture and plays its sound; it cannot be told to open apps,
  links or files. The TV proves the same secret back, so a phone never streams to the wrong device. The video and
  sound on the local network are not encrypted (like Miracast/Chromecast on a trusted network); use **New TV
  code** to replace the secret.
- On the phone, **record audio** is used only while mirroring, for the sound of apps playing on the phone
  (Android's playback capture). The microphone is never opened, and nothing is saved.
- The phone QR link keeps the TV details in the URL fragment, which the browser never sends to a server;
  `tv/phone.html` only hands it to the app.
- The APK signing key (`app/officetv.keystore`) is in the repo so every build installs as an update over the
  last one. That is fine for sideloading in an office; a Play Store release would need its own key.

## Office TV 3.0 changes

Screen sharing from laptops is now the whole product. Removed: remote control (keys, volume, apps, links,
YouTube and Google-app shortcuts), Live Screen (TV to laptop), sending files, the QR code, and the same-Wi-Fi
LAN page with its PIN. Commands for those features get "This feature is not available on this TV app version."

## Office TV 3.3 changes

Android phone mirroring: QR code on the TV home screen, `PhoneSendActivity` + `PhoneSendService` on the phone
(MediaProjection + hardware H.264 encoder), `PhoneServer` + `PhoneMirrorActivity` on the TV (TCP on the local
network, MediaCodec decoder on a SurfaceView). Status objects list the `phone` feature. Expected delay on a
good Wi-Fi: about 60–120 ms glass to glass at 1080p60 (longer on slow TV decoders or busy Wi-Fi).

## Office TV 3.3.1 changes

Fixed: pressing Back on the TV during phone mirroring closed Office TV (the goodbye message to the phone was
sent from the main thread). The home screen keeps the TV code in view on small or portrait screens. Large touch
panels that report a phone-sized screen are recognised as TVs, and the phone screen has a **This device is the
TV** button as a fallback. Laptops now send the picture at the TV's own screen size (for example 1920 x 1080
instead of 2560 x 1440): it looks the same on the TV and is much lighter for its decoder, which lowers the delay
on slow TV chips.

## Office TV 3.4 changes

Phones without the app: the TV's QR code now also carries the TV code, so `tv/phone.html` can share the phone's
screen straight from the browser (the same WebRTC casting as a laptop) where the phone's browser supports screen
capture. Tap **Share this phone's screen**, then **Start now**. Browsers without screen capture fall back to the
Office TV app.

## Office TV 3.5 changes

Phone mirroring with sound: on Android 10 and newer, the sound of the apps playing on the phone plays on the TV
with the picture. It needs one extra permission, **record audio**, which Android asks for the first time; Office
TV only takes the sound of apps playing on the phone, never the microphone. Some apps block capture (for example
apps that forbid recording) and stay silent on the TV. On Android 5–9 phones mirroring stays video only. The
sound travels as uncompressed 16-bit PCM, 48 kHz stereo, in 10 ms chunks on the same connection as the picture
(about 1.5 Mbit/s, PROTOCOL.md section 10); the TV keeps at most about 150 ms of it waiting, so it stays in step
with the picture. A TV with an older Office TV shows the picture without sound.

## Many laptops in a line (Office TV 4.9)

For meetings where several people show their screens one after the other. On the TV's home screen press
**Laptops: One at a time** once: it becomes **Laptops: Many, in a line (up to 10)**. (Press it again to go back; one at
a time is the default and works as before.)

- The home screen then shows **10 personal codes** in large type, for example `4821-37`: the TV code plus 2 digits.
  Each person types one of them (or the TV code; the TV then gives them a free personal code). A personal code is
  used once: when its person leaves the line, it changes.
- The first laptop presents. The others see "You are number 2 in line for Conference Room", their personal code, an
  optional name field (the TV shows the name, else "Laptop 3") and **Leave line**. The screen is picked with the first
  click and kept ready; nothing is sent to the TV while waiting.
- When the presenter stops, the next person is called automatically and their screen appears by itself (no second
  click). If they stopped the browser's sharing meanwhile, their page shows **Your turn - Share now** with a
  notification. Between turns the home screen shows "Calling Asha 4821-52 0:58 [Skip] [Pause line]".
- The called person has a **turn window** (Turn: 60 s on the home screen; 30, 60 or 120 s). Missing it once moves them
  to the end of the line; twice removes them.
- With the remote: on the home screen OK on a person gives **Call now**, **Move up**, **Move down**, **Remove**;
  **Pause line** / **Resume line**, **New meeting** (everyone leaves the line and all codes change). During a
  presentation: hold OK (or press MENU / INFO) for the line panel; on touch panels tap the screen for [Line] [End turn].
  **Back** must be pressed twice to end the current turn (once in one-laptop mode). A chip shows when someone joins.
- Phones cannot share while people are in the line. After a crash or power cut the line comes back if it is under 15
  minutes old; the TV code does not change while people are in the line.

**Personal codes need the updated Office TV website.** The website that is live today only accepts 4-digit codes.
Until the updated website has contacted a TV, its line card says "Personal codes work with the updated Office TV
website. Until then: TV code 4821, one laptop at a time; others are told the TV is busy." With today's website a TV in
line mode still works with its TV code: the first laptop presents, others are told "Someone is presenting on ... Please
wait until the TV is free, then share again." The updated website joins the line first and falls back to the old way
on TVs with Office TV 4.8 or older. Details: PROTOCOL.md section 11.

## Who is sharing (Office TV 5.1)

When a laptop shares its screen, the TV says who it is, so everyone in the room (and later the person in charge of the
TV) knows whose screen is on it. Nobody has to log in: there is no "Sign in with Google" screen anywhere.

**What the TV shows.**

- When the share starts: a large pill at the top centre, **"Nikhil Diwakar is sharing"**, and below it the Google
  account, **nikhil.diwakar@fsksurat.in** (or "name typed on the laptop" when the name was typed). It stays until 10
  seconds after the laptop's picture appears.
- Then a small, see-through label in the top-right corner, "Nikhil Diwakar is sharing", for the rest of the meeting.
- A laptop with today's (older) website: "Laptop is sharing" for 5 seconds, then nothing.
- Android phones with Office TV 5.1: the phone's name ("Asha's Galaxy A54" / "Android phone") the same way.
- Afterwards: the bottom line of the TV's home screen says **"Last share: Nikhil Diwakar, ended 11:47 (the laptop
  stopped sharing)"**, and the Problem report lists who shared in each of the last 5 meetings ("laptop, webrtc, by
  Nikhil Diwakar"). The TV keeps the name only, never the e-mail address.

**Where the name comes from (on the laptop).**

1. **Office TV Helper extension** (recommended for school Chromebooks): the name and e-mail of the Google account
   signed in to Chrome. "nikhil.diwakar@…" becomes "Nikhil Diwakar" (dots, `_` and `-` become spaces; number-only
   parts are left out). The page shows "The TV will show Nikhil Diwakar · nikhil.diwakar@fsksurat.in".
2. **Without the extension** (or Chrome without an account): an optional **Your name on the TV** field under the Share
   button. The browser remembers it; it can be changed any time. Empty: the TV shows no name.

The extension gives the e-mail only to the Office TV website (`fs-office-tv.up.railway.app`), never to other sites or
meeting tabs, and asks Chrome nothing else. The name is a label for the room, not a security check: anyone with the TV
code can type any name (the TV then says "name typed on the laptop").

**Install the extension on school Chromebooks (Google Admin, once for everyone).** The extension is
`tv/camera-extension/` in this repository (the website's **Download the extension** button has it as a zip). Version 1.1
is called **Office TV Helper** (1.0 was "Office TV Camera"; it also gives meetings the TV camera, see "Office TV 4.4 changes").

1. Publish it once to the Chrome Web Store as **Private** (only your school's domain) or **Unlisted**: zip the folder,
   upload it in the Chrome Web Store Developer Dashboard (signed in with a school Google account), and note its
   **extension ID** (32 letters). Updates: raise `version` in `manifest.json`, upload again.
   (Without the Web Store: pack it as a `.crx` in chrome://extensions → **Pack extension**, host the `.crx` and an
   update manifest XML on an https server, and use "Add Chrome app or extension by ID" → **From a custom URL**.)
2. In the **Google Admin console** (admin.google.com): **Devices → Chrome → Apps & extensions → Users & browsers**.
   Pick the organisational unit (for example Teachers and Staff, or the whole school).
3. Press **+** (Add) → **Add from Chrome Web Store** → enter the extension ID → **Select**.
4. Set **Installation policy** to **Force install** (or **Force install + pin to browser toolbar**). **Save.**
5. Chromebooks get it within minutes (or after signing out and in again). Force-installed extensions get their
   permissions without asking the user, including "Know your email address" (`identity.email`). Check on a Chromebook:
   chrome://extensions lists **Office TV Helper 1.1** as "Installed by your administrator", and the Office TV page shows
   "The TV will show <your name> · <your e-mail>".

For Chrome on Windows or Mac laptops that are managed with Chrome Browser Cloud Management, the same policy works; the
person must be signed in to Chrome (any Google account; sync may be off). A single laptop without Admin: unzip, open
chrome://extensions, turn on **Developer mode**, **Load unpacked**.

**Rollout.** The TV app (5.1) and the website are separate. The APK works with today's website (it shows "Laptop is
sharing"). The name appears once the updated website is deployed (it sends the name with "Share"). The extension can be
installed at any time; with today's website it is simply not asked.

## Office TV 5.3 changes (the TV asks before showing any laptop or phone)

- **Nothing appears on the TV until someone at the TV allows it.** For every laptop share (also on the TV's own
  network) and every phone that mirrors with the Office TV app, the TV asks first: "Nikhil Diwakar wants to show their
  screen" with the e-mail (or "name typed on the laptop"), or "A laptop wants to show its screen" / "A phone wants to
  show its screen", and **Allow** / **Don't allow**. "Don't allow" is selected first (a stray OK never lets anyone in):
  press the left arrow, then OK, to allow. Back or no answer in 90 seconds = not allowed. Nothing of the laptop or phone
  (picture, sound, TV camera) is used before Allow. The laptop shows "Waiting for someone at the TV to allow it…" with
  the same 3-digit number as the TV.
- **TV setting** in the settings row: **Laptops: ask on the TV first** (default) / **Laptops: show at once** (as
  before 5.3: laptops on the TV's network appear at once; guests on another network are still asked).
- **Not asked again:** "Share again with sound" from the same browser within 1.5 s, and a reconnect after a Wi-Fi
  hiccup. **Many laptops in a line:** each person is asked when their turn starts (with their name); the question waits
  at most the turn window, and "Don't allow" calls the next person.
- Every answer is in the Problem report ("Last answer at the TV: Allowed Nikhil Diwakar 11:42", and the notes, e.g.
  "Not allowed: laptop 11:50"). The earthquake SOS is never affected.
- Older websites keep working: they show their guest text ("Waiting for <TV> to allow this laptop…", it may say
  "another network") and go live once allowed. Built-in Google Cast (5.2) is the TV's own receiver and does not ask.
- Status (additive): `approveEvery`. Details: PROTOCOL.md section 14. Tests: `tests/node/approve.test.mjs`, the
  browser test "Ask before showing a laptop" in `tests/web/cast.test.mjs`, CommandsTest, smoke.sh / phone-smoke.sh.

## Office TV 5.2 changes (phones share without an app)

- **Phones share without installing anything.** Phone browsers cannot capture the screen (no `getDisplayMedia` on
  Android Chrome or iPhone Safari), so the no-install way is the phone's own screen casting to the TV's built-in
  Google Cast receiver ("Chromecast built-in", package `com.google.android.apps.mediashell`, on Android TV / Google
  TV). Office TV does not take part in that stream: it finds out whether the TV has the receiver (PackageManager;
  the manifest's `<queries>` lists the package for Android 11+) and the TV's name in the phone's Cast list
  (Settings.Global `device_name` on Android 7.1+, else Settings.Secure `bluetooth_name`, else the model), and shows
  both on the home screen and on the phone page. Source: `BuiltInCast.java`.
- **QR link:** new optional parameters `cast=1|0` and, with `cast=1`, `castName=<url-encoded, at most 40 chars>`
  (PROTOCOL.md section 10). Older phone pages and the phone app ignore them. The QR code is drawn a little bigger
  (140 dp) for the longer link.
- **Phone page** (`tv/phone.html`, `tv/phone.js`, `tv/phone-options.js`): on Android with `cast=1` the first option
  is **Share without an app**: the TV's Cast name in large type, a button that opens the phone's Cast settings
  (`intent:#Intent;action=android.settings.CAST_SETTINGS;end`; some brands block it, so the page also shows the
  steps: Quick Settings → Cast / Screen cast / Smart View / Screen mirroring (Samsung) → tap the TV name), and one
  Hindi line. The second option is **Or use the Office TV app** (no longer opened by itself) with the install link.
  With `cast=0` the page says the TV needs the app (and opens it as before). On iPhone: Screen Mirroring steps, which
  work only if the TV supports AirPlay. QR codes from TVs before 5.2 (no `cast`) show the same page as before.
- **Status** (additive): `castReceiver` (bool) and `castName` (`""` without a receiver).
- **Tip:** use the same room name for **Rename TV** and for the TV's own **Settings → Device name** (Device
  Preferences → About → Device name on most Android TVs), so people find the room in the phone's Cast list.
- **Rollout:** the website's phone page shows the new option only after the website is deployed; until then the TV's
  new QR code opens today's phone page, which ignores `cast` and `castName`.
- Tests: `tests/node/phone-options.test.mjs`, `tests/jvm/app/PhoneLinkTest.java`, CommandsTest (status fields,
  manifest), and a browser test in `tests/web/site.test.mjs`.

## Office TV 5.1.1 changes

- **Phone mirroring always shows a picture.** A phone whose screen was still when sharing started could leave the TV on
  "Connecting to the phone…" for good (the phone's screen capture only delivers a frame when the screen changes, and
  the TV only asked for a key frame once it had one). Now the phone makes its screen capture draw a frame when its
  encoder stays silent, resends its last key frame when the TV asks, and the TV keeps asking every second until the
  first picture shows (PROTOCOL.md section 10, "First picture"). Also fixed: the TV could throw away the phone's first
  key frame when it came together with the video settings. The TV's waiting screen has moving dots.
- Works with every older phone and TV (no new messages). JVM test `tests/jvm/mirror/KeyFramePolicyTest.java`.

## Office TV 5.1 changes

- **Who is sharing** on the TV (section above; PROTOCOL.md section 13). `cast start` takes an optional `presenter`
  (`{name, email?, source}`), the status has `presenter` (the name only, additive). Phones send their name (DEVICE
  message 9, additive; older TVs ignore it).
- The browser extension is now **Office TV Helper 1.1** (permissions `identity`, `identity.email`).
- Home screen: "Last share: <name>, ended HH:MM (...)"; the Problem report names who shared.

## Office TV 5.0 changes

- **Earthquake SOS** to every TV from an admin's phone (section above, PROTOCOL.md section 12). Status field `sos`
  (`"active"` or `""`) and the `sos` feature (additive).
- **One APK.** The `lite` flavor is gone; the same APK uses "Display over other apps" where the Accessibility service is
  blocked. The release still has `OfficeTV-lite.apk`, a copy of `OfficeTV.apk`, for old links.
- Phones: the TV's QR card says plainly that the phone needs the Office TV app (a phone's browser cannot share the
  screen); on Android 13+ the phone also asks for notifications (with the sound permission, once), so "mirroring
  stopped" notifications show.

## Office TV 4.9 changes (a live meeting is never replaced; one code per TV)

Two meetings at once in two rooms of a school: room B's laptop appeared on room A's TV. Two causes are fixed in the
app alone (the website stays as it is):

- **A live meeting is never replaced.** While a laptop is shown (or connecting, or reconnecting for up to 45 s, or
  waiting up to 20 s for the laptop that started it), another laptop's share is refused with "This TV is already
  showing another laptop. Ask that person to click Stop sharing (or press Back on the TV remote), then share again."
  Nothing opens on the TV. "Share again with sound" still works (the TV waits 1.5 s for the old share to end), and a
  newer website can replace its own share (a per-browser id). A phone cannot take over a laptop meeting, and a laptop
  cannot take over a phone ("A phone is showing its screen on this TV."). Refusals are logged and shown at the bottom
  of the home screen.
- **One code per TV, and two TVs on one code are found.** The 4-digit code no longer changes every time Office TV
  opens, the screen turns on or Home is pressed; it survives restarts and changes 2 minutes after each meeting, on
  **New TV code**, or when another TV has it. TVs check their code on start, after a relay outage, when the screen
  turns on and every 5 minutes (small MQTT messages), and notice another TV's answers to the same command. If two TVs
  open the same share, both TV pages see each other before anything is shown (the picture waits 1 s after
  connecting) and stop: nothing appears on either TV, and both get a new code (a TV in a meeting gets it right after).
- The guest question ("A guest laptop wants to share its screen") has **Don't allow** selected first, so a stray OK
  on the remote does not let a laptop in.
- The home screen asks to name the TV after its room while it is still called "Office TV".
- The status object has a permanent `tvId` (and `busy`) for newer websites.

What older apps (4.8 and before) on other TVs still do: they change codes on every open and can still have a
meeting replaced. Update every TV.

## Office TV 4.9 changes (Office TV whenever the TV turns on)

- Office TV comes to the front whenever the TV is switched on: at start-up (also before Android's late
  "boot completed"), after standby, after the screensaver, and when the TV's own launcher grabs the screen right
  after power-on. It checks that it really is in front and tries again; the result is on the home screen's bottom
  line ("Auto-open: ok") and in the status (`autoOpen`, `homeApp`). See "Make Office TV open when the TV turns on".
- New setting **When the TV turns on: Office TV / TV home**, and a setup row **Start Office TV when the TV turns
  on** that asks Android to make Office TV the home app where the TV allows it.
- **Back** on the Office TV home screen stays there again; **Other TV apps** is the way to the TV's own apps (Office
  TV then stays away until the next power-on).
- A service restart while the TV is in standby (power back at night) no longer switches the screen on.
- Automatic openings keep the TV code (they no longer look like an opening from the launcher).

## Office TV 4.9 changes (crash diagnostics, recovery)

- **Problem report** on the home screen with a QR code for the developer, **Last problem** line, and a banner
  after Office TV restarted during a meeting (see "Problem report" above). Office TV comes back to the front by
  itself after such a restart when the TV screen is on (Android 10+: after the one-time setup).
- Status fields `lastProblem` and `problems7d` (additive).
- When the TV's web engine stops during a share, the TV says so for 20 s and the app keeps running.
- Another app on top of a share (a panel's side menu, an input overlay) now ends it after 2 minutes instead
  of 30 s. With the TV screen off it is still 10 minutes.
- No long waits on the app's main thread (decoder stops, log writes), so the picture does not freeze; direct
  video goes back to the WebRTC picture when the TV's decoder shows nothing for 3 s or cannot take a frame
  3 times.

## Office TV 4.8 changes (alerts on the sending device)

- When the TV stops showing a laptop, the laptop page says why and sends a notification (allow
  notifications once, at the first Share): the TV was switched off or went to standby, another app was
  opened on the TV, Back on the remote, an error in the TV app, another laptop took over, this laptop's
  Wi-Fi is off, or the TV stopped responding (power cut / TV Wi-Fi). While sharing it also alerts when the
  TV screen turns off (the share waits 10 min), when the connection is down for over 10 s, and when the
  Wi-Fi stays slow (at most every 3 min).
- Phones get a notification with the reason when mirroring stops.

## Office TV 4.7 changes (TV camera permission at setup)

- The TV camera permission is asked once, when Office TV first opens on a TV with a camera (and from the
  "Allow the TV camera" row of the setup card until it is given), not in the middle of a meeting. Choose
  "Allow" / "While using the app", not "Only this time". Android remembers it; the app never asks again.
- For many TVs at once, IT can grant it without anyone at the TV:
  `adb shell pm grant com.nikhil.officetv android.permission.CAMERA`

## Office TV 4.6 changes (home screen, phones)

- Opens when the TV starts: pick Office TV as the TV's home screen once (Home → Office TV → Always). On TVs
  that do not allow another home screen, Office TV opens by itself when the TV starts or wakes from standby
  (Android 10+: after the one-time "Display over other apps" / Accessibility setup on the home screen).
- Back on the Office TV home screen, or "Other TV apps", opens the TV's own launcher (apps, inputs, settings).
- Phones again: install the same APK on an Android phone, open it, scan the QR code on the TV (same Wi-Fi),
  and the phone screen and sound go to the TV.

## Office TV 4.4 changes (TV camera)

- While a laptop shares, its Google Meet, Zoom or Teams call can use the TV's camera instead of the laptop's.
  The website shows a "TV camera" panel with a preview and Turn on / Turn off; the TV shows "TV camera on"
  while it is used. The first time, the TV asks to allow Office TV to use the camera.
- In the meeting the camera is called **Office TV camera**. It appears through the Office TV Camera browser
  extension (called **Office TV Helper** since 5.1) (website: Help > "TV camera in a meeting" > Download the extension, then Load unpacked in
  chrome://extensions). Picking it turns the TV camera on by itself; turning the camera off in the meeting turns
  it off on the TV. `camera-test.html` on the website checks it without a meeting.
- Costs no relay messages: everything goes over the running share's connection (PROTOCOL.md §8a).

## Office TV 4.3 changes (guest sharing)

- A laptop on another network (a guest on mobile data or a hotspot) can share with the 4-digit code: the TV
  shows "A guest laptop wants to share its screen" with a 3-digit number that the guest's laptop shows too.
  OK on the remote (or a tap on the panel) allows it; Back or "Don't allow" refuses; no answer in 90 s
  refuses. Nothing from the laptop (picture, sound or direct video) reaches the screen before the OK.
- Laptops on the school network connect as before, with no question.
- For guests behind mobile data, set up the free TURN relay once: see turn-worker/README.md.

## Office TV 4.2 changes (long meetings)

- Wi-Fi hiccups no longer end a share: the laptop reconnects as often as needed (for up to 90 s each time),
  the TV waits 2 minutes, and dead relay connections are found in 3 s instead of 35 s.
- The laptop keeps its screen on while sharing (screen wake lock, while the Office TV tab is visible).
- The TV home screen shows why the last share ended, and warns when Android is set to turn the screen off
  without the remote (Settings > Energy saver / Power: set to Never; on Dahua panels also turn off eco /
  no-operation standby).
- Direct video recovers from a lost key frame on a still screen, and Wi-Fi trouble no longer shrinks the picture.

## Office TV 3.7 changes

- Direct video: on Chrome/Edge (Windows, ChromeOS, Ubuntu, Mac) the laptop encodes the screen itself
  (WebCodecs, H.264 hardware first) and sends it over the `otv-video` data channel; the TV app decodes it
  with MediaCodec in low-latency mode straight onto a SurfaceView, not inside the browser. If either side
  cannot do this, the normal WebRTC video is used.
- Automatic quality per laptop: 1080p60, then 900p60, 720p60, 720p30 when the laptop or network is slow.
- Sound plays on the TV only, as its own track (no lip-sync delay on the picture).
- The phone option is removed from the TV app.

## For developers

- `app/`: the Android app (Java, minSdk 21, targetSdk 33, one library: ZXing core for the QR code; one APK since
  5.0). The same APK is the TV receiver and the phone sender (`Device.isPhone`). Phone mirroring:
  `mirror/MirrorProtocol` (pure Java), `PhoneServer`, `PhoneMirrorActivity`, `PhoneAudioPlayer` (TV),
  `PhoneSendActivity`, `PhoneSendService`, `PhoneAudioCapture` (phone), `Qr` (QR code and LAN address).
  `MainActivity` (home screen), `CastActivity` (WebRTC receiver in a WebView), `Commands` (`ping`, `cast`),
  `Presenter` + `PresenterBanner` (5.1: who is sharing, the banner over the picture),
  `RelayManager` + `relay/` (pure-Java ntfy client and crypto), `ControlService` (foreground service, Wi-Fi
  lock, keep-awake), `BootReceiver` + `ServiceJob` (start at boot / watchdog), `HomeScreen` + `AutoOpen` +
  `AutoOpenPolicy` (Office TV in front at every power-on; the rules are pure Java), `CrashLog`, `Tls`.
  Earthquake SOS (5.0): `sos/SosKeys` (the school's public key), `sos/SosCrypto`, `sos/SosMessage`, `sos/SosPolicy`
  (the rules, pure Java), `relay/SosListener` (TV subscription), `relay/SosPublisher` (admin phone), `SosManager`,
  `SosActivity`, `SirenPlayer` (TV), `AdminActivity` (phone); `tools/sos-keys.mjs` (keys, admin QR codes, test
  messages) and `../tv/admin.html` (hands the admin QR code to the app).
  `src/debug/DebugHooks` adds test log lines and a loopback-only test API (status, commands, a test tone);
  `src/release` has no-op stubs.
- Protocol: [`PROTOCOL.md`](PROTOCOL.md). The website (`../tv/`) implements the other side.
- Build: Android SDK + JDK 17, `gradle assembleRelease` (CI: `.github/workflows/tv-app.yml` publishes the
  `tv-app-latest` release: `OfficeTV.apk`, and the same file as `OfficeTV-lite.apk` for old links).
- Tests without an Android SDK:
  - `sh tests/compile-check.sh` compiles all app sources (debug and release) against the Android 13 jar and
    rejects APIs missing on Android 5 → `COMPILE OK`.
  - `bash tests/jvm/run.sh`: relay client against a fake ntfy (https and http), test vectors, and the app's
    command contract (`tests/jvm/app/CommandsTest.java`), the power-on rules (`tests/jvm/app/AutoOpenPolicyTest.java`,
    a decision table), and the phone mirroring handshake, framing, CONFIG,
    AUDIO_CONFIG and AUDIO, Annex-B, QR link and a TCP loopback session
    (`tests/jvm/mirror/MirrorProtocolTest.java`), two TVs on one code (`tests/jvm/ProbeTest.java`: the code check
    and passive detection), the busy decision (`CommandsTest`), when the code is renewed
    (`tests/jvm/app/CodeLifetimeTest.java`) and the 4.9 diagnostics (`tests/jvm/app/CrashLogTest.java`:
    meeting breadcrumb, unclean end, the report without secrets, the QR copy), and the 5.0 SOS
    (`tests/jvm/sos/SosCryptoTest.java` with `tests/sos-vectors.json` from `tools/sos-keys.mjs vectors`,
    `SosPolicyTest.java` with a fake clock, `tests/jvm/SosPubSubTest.java`: retained publish, the TV subscription and
    the ntfy fallback). Needs the org.json,
    android-all and ZXing core jars (see the script header).
  - Line mode (4.9): `line/LineModel` (pure Java, `tests/jvm/line/LineModelTest.java` with a fake clock), `QueueManager`,
    `LineDashboard`, `LinePanel`; `tests/node/queue.test.mjs` (the website's `tv/line.js` against a fake TV with a
    line), `personal-codes.test.mjs` (v3 codes, the 6-digit receiver, envelope sizes) and `syntax-guard.test.mjs`
    (every bundled `tv/*.js` must run on WebView 72: no `?.`, `??`, `||=`, `replaceAll`...).
  - `node --test tests/node/` and `node --test tests/web/` test the website (`tests/node/sos-keys.test.mjs`: the
    SOS tool and its vectors; 5.1 `tests/node/presenter.test.mjs`: the name from the e-mail, the extension's `whoami`
    with a fake `chrome` runtime, `cast start` with `presenter`, envelope size; `tests/web/presenter.test.mjs`: the
    name field without the extension and the Chrome account with it).
- Emulator tests (`.github/workflows/tv-app-test.yml`, Android 5 to 14, phone and TV images, the one APK with
  Accessibility or with only "Display over other apps"):
  `ci/smoke.sh` installs the debug APK, checks the home screen (code, link, no overlapping text), crashes and
  ANRs, the removed commands, screen sharing from the background (one screen per session, Back, stop), that the
  relay reaches CONNECTED, a real encrypted `ping` + `cast start/stop` through ntfy.sh with
  `ci/relay-cast.mjs` (network problems and HTTP 429 are warnings), and power (4.9): standby and wake-up
  (`KEYCODE_SLEEP`/`KEYCODE_WAKEUP`) with the launcher or Office TV on top (same TV code), wake-up followed by Home,
  a `QUICKBOOT_POWERON` broadcast, a TV in standby is never switched on (also when the app restarts in standby),
  Back stays on the home screen, no bounce-back after **Other TV apps**, and the earthquake SOS (5.0: a drill signed
  with a throwaway key through the debug API opens `SosActivity` with the siren, Back/Home cannot end it, replays,
  forged and old messages are ignored, All clear ends it; the admin QR link opens `AdminActivity`), and who is sharing (5.1: a
  `cast start` with `presenter` logs `cast=presenter name=Nikhil Diwakar ...`, the status has `presenter`, and after the
  stop the "Last share" line and the Problem report name him, without the e-mail). Screenshots are published as the
  `ci-screens` pre-release. On API 29, 30, 33 and 34 `ci/phone-smoke.sh` then mirrors the emulator to itself
  over 127.0.0.1 (PROJECT_MEDIA granted with appops, RECORD_AUDIO with `pm grant`) and checks the handshake,
  that `PhoneMirrorActivity` resumes and decodes frames, that the phone sends its sound and the TV plays it (a
  440 Hz test tone from the debug test API must reach the TV's player with rms ≥ 300; a quiet emulator capture
  is a warning), what the TV gets at phone media volume 0 (INFO), Back, and that an old QR code is refused.
