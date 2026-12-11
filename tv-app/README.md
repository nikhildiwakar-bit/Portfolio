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

The browser's screen picker and its one click are required by every browser for privacy; nothing can skip it.

**Android phones (3.3+):** the TV's home screen also shows a QR code. On an Android phone on the same Wi-Fi,
scan it with the camera, install Office TV once (the same `OfficeTV.apk`), open the link with Office TV and tap
**Start now**. The phone screen appears on the TV with low delay, sent straight over the local network (no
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

`OfficeTV-lite.apk` (same release) is the same app without the Accessibility service, for TVs where Play
Protect or "Restricted setting" blocks it.

## One-time setup (Android 10 and newer)

Android 10+ only lets an app open a full-screen view by itself if you allow it. Until then the home screen
shows **Allow Office TV to open automatically**:

- **OfficeTV.apk:** press **Open Accessibility settings** → **Office TV** → **On**. The service only lets the
  app open its screen-sharing view and come back to the front when the TV is switched on (it notices when the
  TV's own home screen app opens); it reads nothing on the screen and presses nothing.
  If Android says "Restricted setting" (Android 13+), use **Use "Display over other apps" instead**.
- **OfficeTV-lite.apk:** press **Allow "Display over other apps"** → allow Office TV.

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
- **Other TV apps:** the TV's own launcher (apps, inputs, settings). Office TV stays in the background until the
  TV is switched off and on again. **Back** on the remote keeps the Office TV home screen.
- **Share an Android phone:** a QR code with the TV's local address and a secret, and the TV address as text.
  It updates by itself when the TV's IP address changes.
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
   - If there is no such menu: press **Use "Display over other apps" instead**, or install `OfficeTV-lite.apk`,
     or use the adb steps below.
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
  extension (website: Help > "TV camera in a meeting" > Download the extension, then Load unpacked in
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

- `app/`: the Android app (Java, minSdk 21, targetSdk 33, one library: ZXing core for the QR code; flavors
  `full` and `lite`). The same APK is the TV receiver and the phone sender (`Device.isPhone`). Phone mirroring:
  `mirror/MirrorProtocol` (pure Java), `PhoneServer`, `PhoneMirrorActivity`, `PhoneAudioPlayer` (TV),
  `PhoneSendActivity`, `PhoneSendService`, `PhoneAudioCapture` (phone), `Qr` (QR code and LAN address).
  `MainActivity` (home screen), `CastActivity` (WebRTC receiver in a WebView), `Commands` (`ping`, `cast`),
  `RelayManager` + `relay/` (pure-Java ntfy client and crypto), `ControlService` (foreground service, Wi-Fi
  lock, keep-awake), `BootReceiver` + `ServiceJob` (start at boot / watchdog), `HomeScreen` + `AutoOpen` +
  `AutoOpenPolicy` (Office TV in front at every power-on; the rules are pure Java), `CrashLog`, `Tls`.
  `src/debug/DebugHooks` adds test log lines and a loopback-only test API (status, commands, a test tone);
  `src/release` has no-op stubs.
- Protocol: [`PROTOCOL.md`](PROTOCOL.md). The website (`../tv/`) implements the other side.
- Build: Android SDK + JDK 17, `gradle assembleFullRelease assembleLiteRelease` (CI: `.github/workflows/tv-app.yml`
  publishes the `tv-app-latest` release).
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
    meeting breadcrumb, unclean end, the report without secrets, the QR copy). Needs the org.json,
    android-all and ZXing core jars (see the script header).
  - Line mode (4.9): `line/LineModel` (pure Java, `tests/jvm/line/LineModelTest.java` with a fake clock), `QueueManager`,
    `LineDashboard`, `LinePanel`; `tests/node/queue.test.mjs` (the website's `tv/line.js` against a fake TV with a
    line), `personal-codes.test.mjs` (v3 codes, the 6-digit receiver, envelope sizes) and `syntax-guard.test.mjs`
    (every bundled `tv/*.js` must run on WebView 72: no `?.`, `??`, `||=`, `replaceAll`...).
  - `node --test tests/node/` and `node --test tests/web/` test the website.
- Emulator tests (`.github/workflows/tv-app-test.yml`, Android 5 to 14, phone and TV images, both flavors):
  `ci/smoke.sh` installs the debug APK, checks the home screen (code, link, no overlapping text), crashes and
  ANRs, the removed commands, screen sharing from the background (one screen per session, Back, stop), that the
  relay reaches CONNECTED, a real encrypted `ping` + `cast start/stop` through ntfy.sh with
  `ci/relay-cast.mjs` (network problems and HTTP 429 are warnings), and power (4.9): standby and wake-up
  (`KEYCODE_SLEEP`/`KEYCODE_WAKEUP`) with the launcher or Office TV on top (same TV code), wake-up followed by Home,
  a `QUICKBOOT_POWERON` broadcast, a TV in standby is never switched on (also when the app restarts in standby),
  Back stays on the home screen, and no bounce-back after **Other TV apps**. Screenshots are published as the
  `ci-screens` pre-release. On API 29, 30, 33 and 34 `ci/phone-smoke.sh` then mirrors the emulator to itself
  over 127.0.0.1 (PROJECT_MEDIA granted with appops, RECORD_AUDIO with `pm grant`) and checks the handshake,
  that `PhoneMirrorActivity` resumes and decodes frames, that the phone sends its sound and the TV plays it (a
  440 Hz test tone from the debug test API must reach the TV's player with rms ≥ 300; a quiet emulator capture
  is a warning), what the TV gets at phone media volume 0 (INFO), Back, and that an old QR code is refused.
