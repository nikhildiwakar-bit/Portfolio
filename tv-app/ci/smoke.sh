#!/usr/bin/env bash
# Office TV smoke test on a running emulator/device (debug APK: it logs OTV_TEST lines and has a loopback test API).
#
#   smoke.sh <apk> <grant: a11y|overlay|both|none>
#
# grant: how the app is allowed to open the cast screen from the background on Android 10+:
#   a11y = enable RemoteA11yService, overlay = "Display over other apps" (what TVs use where Android blocks the
#   Accessibility service; Office TV 5.0 has one APK, the "lite" APK is gone), both, none.
# (The 4.x form "smoke.sh <apk> full <grant>" is still accepted.)
# Env: OTV_OUT (default ci-out), ADB, OTV_WAIT (seconds to wait for the OTV_TEST line, default 60),
#      OTV_RELAY (default https://ntfy.sh), NODE (default node).
# Checks: install, launch, home screen (code, link, no overlapping text), no crash/ANR, removed features answer
# "not available", screen sharing from the background (open, one screen per session, a live share refused to another
# laptop but replaced by the same browser (4.9), Back, stop), the relay reaches CONNECTED, a real encrypted ping +
# cast start/stop through ntfy.sh (relay-cast.mjs), Office TV coming to the front after standby/wake-up and power-on
# (never waking a sleeping TV, no bounce-back after "Other TV apps", Back stays on the home screen), restarts (the TV
# code and tvId are kept, 4.9), and the earthquake SOS (5.0): a signed drill through the debug API opens SosActivity
# with the siren, Back/Home cannot end it, replays and bad signatures are ignored, a signed clear ends it; "Ask before
# showing a laptop" (5.3): on by default, the receiver opens with the question turned on, off for the other shares.
# Writes $OTV_OUT/results.txt (PASS/FAIL/WARN lines), screenshots, UI dumps, logcat.txt and otv-test.env.
# Exit 0 only if no check failed. Network problems and relay limits (HTTP 429) are warnings, not failures.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/lib.sh"

APK=${1:-}
usage() { echo "usage: smoke.sh <apk> <a11y|overlay|both|none>" >&2; exit 2; }
case ${2:-} in
    full) shift ;;  # 4.x callers passed the flavor here
    lite) echo "Office TV 5.0 has no lite APK; test the one APK with grant=overlay" >&2; exit 2 ;;
esac
GRANT=${2:-a11y}
RELAY=${OTV_RELAY:-https://ntfy.sh}
NODE=${NODE:-node}
SOS_TOOL="$HERE/../tools/sos-keys.mjs"
[ -f "$APK" ] || { echo "APK not found: $APK" >&2; usage; }
case $GRANT in a11y | overlay | both | none) ;; *) usage ;; esac

A11Y_COMP="$PKG/.RemoteA11yService"
FAILS_BEFORE=$(fail_count)
LOGCAT_OWNER=0
cleanup() {
    [ -n "${LPORT:-}" ] && [ "${KEEP_FORWARD:-0}" != 1 ] && A forward --remove "tcp:$LPORT" >/dev/null 2>&1
    [ "$LOGCAT_OWNER" = 1 ] && logcat_stop
}
trap cleanup EXIT

finish() {
    local n=$(( $(fail_count) - FAILS_BEFORE ))
    echo
    echo "== smoke.sh summary (grant=$GRANT, API ${SDK:-?}${IS_TV:+, tv=$IS_TV})"
    grep -E '^(PASS|FAIL|WARN)' "$RESULTS" | tail -n +1
    if [ "$n" -gt 0 ]; then echo "SMOKE FAIL ($n failed)"; exit 1; fi
    echo "SMOKE PASS"
    exit 0
}

# The test API (and its OTV_TEST line) must appear; stops the test if not.
need_api() {
    if ! wait_otv "${OTV_WAIT:-60}" "${1:-}"; then
        fail "$2: no 'OTV_TEST port=' log line within ${OTV_WAIT:-60} s (background service did not start)"
        grep -E ' (OfficeTV|AndroidRuntime)' "$LOGCAT_FILE" | tail -n 30 | sed 's/^/      /'
        screenshot "no-service"
        finish
    fi
    log "OTV_TEST pid=$OTV_PID port=$PORT code=$CODE"
    forward "$PORT" || { fail "$2: adb forward to port $PORT failed"; finish; }
    if wait_until 20 server_up; then
        pass "$2: test API answers on port $PORT"
    else
        fail "$2: GET /api/status on port $PORT did not answer"
        finish
    fi
}

# Enables our accessibility service (again) and waits until the app reports it.
grant_a11y() {
    local cur
    cur=$(S settings get secure enabled_accessibility_services)
    case $cur in
        *"$A11Y_COMP"* | *"$PKG/$PKG.RemoteA11yService"*) ;;
        "" | null) S settings put secure enabled_accessibility_services "$A11Y_COMP" >/dev/null ;;
        *) S settings put secure enabled_accessibility_services "$cur:$A11Y_COMP" >/dev/null ;;
    esac
    S settings put secure accessibility_enabled 1 >/dev/null
}
a11y_on() { [ "$(status_field accessibility)" = true ]; }
relay_connected() { RELAY_STATE=$(status_field relay); [ "$RELAY_STATE" = CONNECTED ]; }

# relay_step <step> [session] [expect]: runs relay-cast.mjs; sets RELAY_RC (0/1/2) and RELAY_OUT (RESULT json).
relay_step() {
    local out
    refresh_code
    out=$("$NODE" "$HERE/relay-cast.mjs" --relay "$RELAY" --code "$CODE" --step "$1" ${2:+--session "$2"} \
        --expect "${3:-ok}" --timeout 45 2>&1)
    RELAY_RC=$?
    printf '%s\n' "$out" >> "$OUT/relay-cast.log"
    RELAY_OUT=$(printf '%s\n' "$out" | grep '^RESULT ' | tail -n 1 | cut -c8-)
    [ -n "$RELAY_OUT" ] || RELAY_OUT="$(printf '%s' "$out" | tail -n 3 | tr '\n' ' ')"
}
# relay_verdict <label>: PASS / WARN (network, 429, or the app itself rate limited) / FAIL from RELAY_RC.
relay_verdict() {
    case $RELAY_RC in
        0) pass "$1 via $RELAY: $RELAY_OUT"; return 0 ;;
        2) warn "$1 via $RELAY: relay unreachable or rate limited (not an app failure): $RELAY_OUT" ;;
        *) if [ "$(status_field relay)" = RATE_LIMITED ]; then
               warn "$1 via $RELAY: the TV is rate limited by the relay: $RELAY_OUT"
           else
               fail "$1 via $RELAY: $RELAY_OUT"
           fi ;;
    esac
    return 1
}

# ---------------------------------------------------------------- device
log "waiting for the device"
A wait-for-device
wait_until 180 eval '[ "$(S getprop sys.boot_completed | tr -dc 0-9)" = 1 ]' || { fail "device did not finish booting"; finish; }
wait_until 60 eval 'S pm path android | grep -q package:' || { fail "package manager not ready"; finish; }
SDK=$(sdk_level)
IS_TV=0
is_tv && IS_TV=1
{
    echo "sdk=$SDK release=$(S getprop ro.build.version.release)"
    echo "model=$(S getprop ro.product.model) abi=$(S getprop ro.product.cpu.abi) tv=$IS_TV"
    echo "screen=$(S wm size | tail -n 1) density=$(S wm density | tail -n 1)"
} | tee "$OUT/device.txt"
logcat_start
wake_and_unlock
S settings put global package_verifier_enable 0 >/dev/null
detect_home
info "device: API $SDK, Android $(S getprop ro.build.version.release), tv=$IS_TV, launcher: ${HOME_PKGS:-unknown}, $(S wm size | tail -n 1)"

# ---------------------------------------------------------------- install
S pm uninstall "$PKG" >/dev/null
out=""
for try in 1 2 3; do
    out=$(A install -r "$APK" 2>&1 | tr -d '\r')
    case $out in *Success*) break ;; esac
    log "install attempt $try: $out"
    sleep 5
done
case $out in
    *Success*) pass "install $(basename "$APK")" ;;
    *) fail "install $(basename "$APK"): $(printf '%s' "$out" | tail -n 1)"; finish ;;
esac

pkgdump=$(S dumpsys package "$PKG")
printf '%s\n' "$pkgdump" > "$OUT/dumpsys-package.txt"
if printf '%s\n' "$pkgdump" | grep -q 'RemoteA11yService'; then HAS_A11Y=1; else HAS_A11Y=0; fi
# 5.0.1: Play Protect blocks sideloaded apps that declare an Accessibility service, so the APK must not have one.
if [ "$HAS_A11Y" = 1 ]; then fail "the APK must not declare RemoteA11yService (Play Protect blocks it, 5.0.1)"; else pass "no Accessibility service in the APK (Play Protect)"; fi
# SosActivity has no intent filter, so 'dumpsys package' does not list it; the SOS drill below checks it on screen.
for gone in ViewerActivity ScreenCaptureActivity FilesProvider; do
    if printf '%s\n' "$pkgdump" | grep -q "$gone"; then fail "removed component still in the APK: $gone"; fi
done
perms=$(printf '%s\n' "$pkgdump" | sed -n '/requested permissions:/,/install permissions:/p')
# POST_NOTIFICATIONS and FOREGROUND_SERVICE_MEDIA_PROJECTION are for the phone side (mirroring notification);
# RECORD_AUDIO is for the phone's sound (Android 10+ playback capture of other apps, never the microphone).
# CAMERA is the TV camera in the laptop's video meetings (Office TV 4.4, tvcam.js), asked for only when used.
for p in READ_EXTERNAL_STORAGE ACCESS_WIFI_STATE QUERY_ALL_PACKAGES; do
    if printf '%s\n' "$perms" | grep -q "android.permission.$p"; then fail "unexpected permission requested: $p"; fi
done
info "requested permissions: $(printf '%s\n' "$perms" | grep -oE 'android\.permission\.[A-Z_]+' | sed 's/android.permission.//' | sort -u | tr '\n' ' ')"

# ---------------------------------------------------------------- permissions
case $GRANT in
    a11y | both) grant_a11y ;;
esac
case $GRANT in
    overlay | both) S appops set "$PKG" SYSTEM_ALERT_WINDOW allow >/dev/null ;;
esac
info "grant style: $GRANT"

# ---------------------------------------------------------------- first start
if launch_app; then pass "app starts from the launcher icon"; else fail "launcher could not start the app: $(tail -n 2 "$OUT/launch.log" | tr '\n' ' ')"; fi
if wait_app_on_screen 30 && resumed_is_main; then
    pass "home screen shown: $RESUMED"
else
    fail "home screen not shown (resumed: ${RESUMED:-nothing})"
    S dumpsys activity activities > "$OUT/dumpsys-activities-start.txt"
fi
need_api "" "first start"
refresh_code
FIRST_CODE=$CODE
if printf '%s' "$CODE" | grep -qE '^[0-9]{4}$'; then pass "TV code is 4 digits ($CODE)"; else fail "TV code '$CODE' is not 4 digits"; fi
save_env

# ---------------------------------------------------------------- status
http GET /api/status >/dev/null
cp "$HTTP_BODY" "$OUT/http/status-1.json"
ver=$(jget "$HTTP_BODY" appVersion)
case $ver in '' | '!json') fail "status has no appVersion: $(head -c 300 "$HTTP_BODY")" ;; *) pass "status: $(head -c 400 "$HTTP_BODY")" ;; esac
fl=$(jget "$HTTP_BODY" flavor)
if [ "$fl" = full ]; then pass "status flavor is $fl (one APK)"; else fail "status flavor is '$fl', expected full"; fi
case ",$(jget "$HTTP_BODY" features)," in *,cast,*) pass "status lists the cast feature" ;; *) fail "status.features has no 'cast'" ;; esac
case ",$(jget "$HTTP_BODY" features)," in *,sos,*) pass "status lists the sos feature (5.0)" ;; *) fail "status.features has no 'sos'" ;; esac
if grep -q '"sos":""' "$HTTP_BODY"; then pass "status.sos is empty (no alarm)"; else fail "status.sos is not \"\": $(jget "$HTTP_BODY" sos)"; fi
TV_ID=$(jget "$HTTP_BODY" tvId)
if printf '%s' "$TV_ID" | grep -qE '^[a-z0-9]{16}$'; then pass "status has the TV's permanent tvId ($TV_ID)"; else fail "status.tvId is '$TV_ID'"; fi
WEBVIEW_OK=$(jget "$HTTP_BODY" webviewOk)
info "web engine: $(jget "$HTTP_BODY" webview) (webviewOk=$WEBVIEW_OK)"
code=$(http GET /api/status "" 0000)
if [ "$code" = 401 ]; then pass "test API refuses a wrong token (401)"; else fail "wrong token -> HTTP $code (expected 401)"; fi

case $GRANT in
    a11y | both)
        if wait_until 20 a11y_on; then pass "accessibility service connected"; else fail "accessibility service did not connect (status.accessibility != true)"; fi ;;
esac
need=$(status_field needsPermission)
if [ "$SDK" -ge 29 ] && [ "$GRANT" = none ]; then
    if [ "$need" = true ]; then pass "app says it needs the one-time setup (Android 10+, nothing granted)"; else warn "needsPermission=$need with nothing granted on API $SDK"; fi
elif [ "$need" = false ]; then
    pass "needsPermission=false"
else
    fail "needsPermission=$need although grant=$GRANT"
fi

# ---------------------------------------------------------------- home screen
sleep 2
screenshot 01-home
refresh_code
DISPLAY_CODE="$CODE"
if ui_dump home; then
    problems=$(ui_check "$OUT/ui-home.xml" "$DISPLAY_CODE" "$SITE")
    # With a too-old WebView the "Update Android System WebView" card takes focus and scrolls the
    # website line off this small emulator screen; that is the intended behaviour, so only the code must show.
    if [ -n "$problems" ] && [ "$WEBVIEW_OK" != true ] && ! printf '%s' "$problems" | grep -q "$DISPLAY_CODE\|overlap"; then
        info "website line scrolled off by the 'Update Android System WebView' card (old WebView): $problems"
        problems=""
    fi
    if [ -z "$problems" ]; then
        pass "home screen shows the TV code $DISPLAY_CODE and the website; no overlapping text or buttons"
    else
        fail "home screen: $(printf '%s' "$problems" | head -n 5 | tr '\n' ';')"
    fi
    # The settings row may be below the fold on small portrait screens (the page scrolls).
    if ui_check "$OUT/ui-home.xml" "Rename TV" "New TV code" | grep -q missing; then
        info "settings row not on the first screen (scrolls on this display)"
    else
        pass "settings row visible (Keep screen on, Rename TV, New TV code)"
    fi
    if [ "$SDK" -ge 29 ] && [ "$GRANT" = none ]; then
        if ui_check "$OUT/ui-home.xml" "Allow Office TV to open automatically" | grep -q missing; then
            fail "one-time setup row not shown although nothing is granted"
        else
            pass "one-time setup row shown (nothing granted)"
        fi
    elif [ "$WEBVIEW_OK" = true ] && ! ui_check "$OUT/ui-home.xml" "ONE-TIME SETUP" | grep -q missing; then
        # 'uiautomator dump' suppresses other accessibility services while it runs, so with grant=a11y the app
        # briefly (and correctly) sees Accessibility as off. The status API check above is the real signal.
        case $GRANT in
            a11y | both) info "setup card visible during the UI dump (uiautomator suspends Accessibility); status says needsPermission=false" ;;
            *) fail "one-time setup card shown although nothing is missing" ;;
        esac
    fi
else
    warn "uiautomator dump failed; home screen text not checked"
fi

# ---------------------------------------------------------------- removed features
for c in open youtube key volume apps app file screen awake rename; do
    api_cmd "{\"cmd\":\"$c\",\"args\":{\"url\":\"https://example.com\",\"key\":\"home\"}}" "removed-$c"
    if [ "$CMD_OK" = false ] && [ "$CMD_MSG" = "$NOT_AVAILABLE" ]; then
        pass "'$c' -> not available"
    else
        fail "'$c' -> ok=$CMD_OK \"$CMD_MSG\" (expected ok=false \"$NOT_AVAILABLE\")"
    fi
done
api_cmd '{"cmd":"ping","args":{}}' ping-local
if [ "$CMD_OK" = true ]; then pass "ping -> \"$CMD_MSG\""; else fail "ping -> ok=$CMD_OK \"$CMD_MSG\""; fi

# ---------------------------------------------------------------- relay
if wait_until 90 relay_connected; then
    pass "relay CONNECTED ($RELAY)"
    RELAY_UP=1
    logged 'relay=CONNECTED' && pass "debug log has 'OTV_TEST relay=CONNECTED'" || warn "no 'OTV_TEST relay=CONNECTED' log line"
else
    RELAY_UP=0
    rc=$(curl -sS -m 10 -o /dev/null -w '%{http_code}' "$RELAY/v1/health" 2>/dev/null)
    if [ "$RELAY_STATE" = RATE_LIMITED ] || [ "$rc" != 200 ]; then
        warn "relay not CONNECTED (state $RELAY_STATE, runner -> $RELAY/v1/health: HTTP ${rc:-none}); relay tests skipped"
    else
        fail "relay not CONNECTED after 90 s although the runner reaches $RELAY (state $RELAY_STATE: $(status_field relayDetail))"
    fi
fi

# ---------------------------------------------------------------- screen sharing (local, from the background)
# The app is in the background (launcher on screen), as when a laptop starts sharing during another app.
EXPECT_OPEN=1
[ "$SDK" -ge 29 ] && [ "$GRANT" = none ] && EXPECT_OPEN=0
go_home || warn "could not get back to the launcher (resumed: ${RESUMED:-nothing})"

# Office TV 5.3: "Ask before showing a laptop" is on by default (status.approveEvery). With it on, the TV asks for
# every laptop once its connection is up (no laptop connects here, so the receiver only gets ask=1: OTV_TEST
# cast=approval ask). One dedicated share checks that; the shares below run with it off (debug API), as before 5.3.
case $(status_field approveEvery) in
    true) pass "status.approveEvery = true (ask before showing a laptop: on by default)" ;;
    false) warn "status.approveEvery = false before the test turned it off (settings kept from an earlier install?)" ;;
    *) fail "status has no approveEvery field" ;;
esac
if [ "$EXPECT_OPEN" = 1 ] && [ "$WEBVIEW_OK" = true ] && [ "$(http POST '/api/approve?every=1' '{}')" = 200 ]; then
    SA=$(new_session)
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$SA\",\"owner\":\"smoketest-approve-1\",\"presenter\":{\"name\":\"CI Laptop\",\"source\":\"typed\"}}}" cast-start-approve
    if [ "$CMD_OK" = true ] && wait_until 15 logged "cast=approval ask session=$SA"; then
        pass "ask before showing: the cast screen opens with the question turned on (cast=approval ask)"
        wait_until 40 logged "cast=page-loaded session=$SA" || warn "receiver page (ask=1) did not load in 40 s"
        if logged "cast=state approval session=$SA"; then fail "the question showed before any laptop connected"; fi
        # The test API answers a question on screen (none here: no laptop connected): it must say so, never allow.
        if [ "$(http POST '/api/approval?allow=1' '{}')" = 200 ]; then info "POST /api/approval with no question: $(head -c 120 "$HTTP_BODY")"; fi
        screenshot 02-cast-ask-waiting
    else
        fail "ask before showing: cast start -> ok=$CMD_OK \"$CMD_MSG\", no 'cast=approval ask session=$SA' log line"
    fi
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"stop\",\"session\":\"$SA\"}}" cast-stop-approve
    wait_until 10 resumed_is_main || warn "after the ask-before-showing share: resumed ${RESUMED:-nothing}"
    go_home >/dev/null
fi
if [ "$(http POST '/api/approve?every=0' '{}')" = 200 ] && [ "$(status_field approveEvery)" = false ]; then
    pass "ask before showing turned off for the shares below (debug API)"
else
    fail "could not turn ask before showing off through the debug API (approveEvery=$(status_field approveEvery))"
fi
S1=$(new_session)
# owner: the per-browser id newer websites send; the same browser may replace its own share (Office TV 4.9).
OWNER=smoketest-browser-1
api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$S1\",\"owner\":\"$OWNER\"}}" cast-start-1
if [ "$EXPECT_OPEN" = 0 ]; then
    case $CMD_OK:$CMD_MSG in
        false:*"one-time setup"* | false:*WebView*) pass "cast start without the setup -> \"$CMD_MSG\"" ;;
        *) fail "cast start without the setup -> ok=$CMD_OK \"$CMD_MSG\" (expected the one-time setup message)" ;;
    esac
    sleep 2
    if resumed_is_cast; then fail "cast screen opened from the background without the setup?"; fi
elif [ "$WEBVIEW_OK" != true ]; then
    # Old web engine (older emulator images): the TV explains it, then returns to the home screen by itself.
    case $CMD_OK:$CMD_MSG in
        false:*WebView*) pass "cast start with an old web engine -> \"$CMD_MSG\"" ;;
        *) fail "cast start with an old web engine -> ok=$CMD_OK \"$CMD_MSG\"" ;;
    esac
    if wait_until 15 resumed_is_cast; then pass "cast screen shows the update message"; else fail "cast screen not shown (resumed: ${RESUMED:-nothing})"; fi
    sleep 2
    screenshot 02-cast-old-engine
    if wait_until 25 resumed_is_main; then pass "back to the home screen by itself after the message"; else fail "not back home after the message (resumed: ${RESUMED:-nothing})"; fi
else
    if [ "$CMD_OK" = true ]; then pass "cast start (from the background) -> \"$CMD_MSG\""; else fail "cast start -> ok=$CMD_OK \"$CMD_MSG\""; fi
    if wait_until 15 resumed_is_cast; then
        pass "cast screen on top: $RESUMED"
    else
        fail "cast screen not shown (resumed: ${RESUMED:-nothing})"
        S dumpsys activity activities > "$OUT/dumpsys-activities-cast.txt"
    fi
    if wait_until 40 logged "cast=page-loaded session=$S1"; then
        pass "receiver page loaded from the website"
    else
        warn "receiver page did not load in 40 s: $(grep -oE 'OTV_TEST cast=message.*' "$LOGCAT_FILE" | tail -n 1)"
    fi
    sleep 2
    screenshot 02-cast-waiting
    [ "$(cast_count)" -le 1 ] || fail "more than one cast screen after one session"

    # Office TV 4.9: a live share is never replaced. S1 waits for its laptop (live for 20 s after that starts): another
    # laptop is refused and nothing opens; the same browser (owner) may replace its own share in the same screen.
    S2=$(new_session)
    live=$(status_field castLive)
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$S2\"}}" cast-start-other
    case $CMD_OK:$CMD_MSG in
        false:*"already showing another laptop"*)
            pass "another laptop is refused while a share is live -> \"$CMD_MSG\""
            sleep 1
            if logged "cast=open session=$S2"; then fail "the refused session was opened anyway"; fi
            if [ "$(status_field castSession)" = "$S1" ] && resumed_is_cast; then pass "the live share stays on screen"; else fail "the live share was not kept (castSession $(status_field castSession))"; fi
            S2=$(new_session)
            api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$S2\",\"owner\":\"$OWNER\"}}" cast-start-2 ;;
        true:*)
            # S1 was no longer live (its 20 s without a laptop had passed on a slow emulator): replacing it is right.
            if [ "$live" = true ]; then warn "second laptop accepted although S1 was live a moment before (state $(status_field castState))"; else info "S1 was no longer live (no laptop for 20 s), so another laptop replaced it"; fi ;;
        *) fail "second laptop -> ok=$CMD_OK \"$CMD_MSG\" (expected the busy refusal, or ok once S1 is no longer live)" ;;
    esac
    if [ "$CMD_OK" = true ] && wait_until 10 logged "cast=open session=$S2"; then
        n=$(cast_count)
        if [ "$n" -le 1 ]; then pass "new session reuses the one cast screen ($n open)"; else fail "$n cast screens open after a second session"; fi
    else
        fail "second cast start -> ok=$CMD_OK \"$CMD_MSG\""
    fi
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"stop\",\"session\":\"$S1\"}}" cast-stop-old
    sleep 1
    if [ "$CMD_OK" = true ] && resumed_is_cast; then pass "stop for an old session leaves the current one on screen"; else warn "stop(old session): ok=$CMD_OK \"$CMD_MSG\", resumed ${RESUMED:-nothing}"; fi

    # Back on the remote ends the cast and shows Office TV's home screen.
    S input keyevent 4 >/dev/null
    if wait_until 10 resumed_is_main; then pass "Back ends the cast and returns to the home screen"; else fail "after Back: resumed ${RESUMED:-nothing}, expected $MAIN_ACT"; fi
    wait_until 10 logged "cast=closed reason=back" || warn "no 'cast=closed reason=back' log line"

    # The laptop's stop command closes it too.
    go_home >/dev/null
    S3=$(new_session)
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$S3\"}}" cast-start-3
    if [ "$CMD_OK" = true ] && wait_until 15 resumed_is_cast; then
        api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"stop\",\"session\":\"$S3\"}}" cast-stop-3
        if [ "$CMD_OK" = true ] && wait_until 10 resumed_is_main; then
            pass "cast stop -> \"$CMD_MSG\", home screen shown"
        else
            fail "cast stop -> ok=$CMD_OK \"$CMD_MSG\", resumed ${RESUMED:-nothing}"
        fi
    else
        fail "third cast start -> ok=$CMD_OK \"$CMD_MSG\", resumed ${RESUMED:-nothing}"
    fi
    if [ "$(cast_count)" = 0 ]; then pass "no cast screen left behind"; else warn "cast screens still alive: $(cast_count)"; fi
    if logged "cast=presenter none session=$S3"; then pass "an older website's share (no presenter): no name shown"; else warn "no 'cast=presenter none' log line for $S3"; fi

    # Office TV 5.1: who is sharing. A cast start with args.presenter (the website's name from the laptop's Chrome
    # account) shows "<name> is sharing" over the picture (OTV_TEST cast=presenter ...); the status names the presenter
    # (never the e-mail); after the stop the home screen's "Last share" line and the Problem report name who shared.
    go_home >/dev/null
    S4=$(new_session)
    PRESENTER='{"name":"  Nikhil   Diwakar ","email":"Nikhil.Diwakar@FSKSurat.in","source":"chrome"}'
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$S4\",\"presenter\":$PRESENTER}}" cast-start-presenter
    if [ "$CMD_OK" = true ] && wait_until 15 resumed_is_cast; then
        if wait_until 10 logged "cast=presenter name=Nikhil Diwakar source=chrome email=yes session=$S4"; then
            pass "cast start with a presenter -> banner \"Nikhil Diwakar is sharing\" (name cleaned)"
        else
            fail "no 'cast=presenter name=Nikhil Diwakar source=chrome' log line: $(grep -oE 'OTV_TEST cast=presenter.*' "$LOGCAT_FILE" | tail -n 1)"
        fi
        p=$(status_field presenter)
        if [ "$p" = "Nikhil Diwakar" ]; then pass "status.presenter = \"$p\" while casting"; else fail "status.presenter = \"$p\" (expected Nikhil Diwakar)"; fi
        if grep -qi 'fsksurat' "$OUT/http/status-last.json" 2>/dev/null; then fail "the status contains the presenter's e-mail"; fi
        sleep 2
        screenshot 02-cast-presenter
        api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"stop\",\"session\":\"$S4\"}}" cast-stop-presenter
        wait_until 10 resumed_is_main || warn "after the presenter's stop: resumed ${RESUMED:-nothing}"
        last=$(status_field lastShare)
        case $last in
            "Last share: Nikhil Diwakar, ended "*) pass "home screen line: \"$last\"" ;;
            *) fail "status.lastShare = \"$last\" (expected \"Last share: Nikhil Diwakar, ended ...\")" ;;
        esac
        if [ "$(status_field presenter)" = "" ]; then pass "status.presenter empty after the share"; else fail "status.presenter still set after the share"; fi
        if [ "$(http GET /api/report)" = 200 ] && grep -qF 'Last share: Nikhil Diwakar' "$HTTP_BODY"; then
            pass "Problem report names who shared last"
        else
            fail "Problem report has no 'Last share: Nikhil Diwakar' line"
        fi
        if wait_until 10 eval '[ "$(http GET /api/report)" = 200 ] && grep -qF "by Nikhil Diwakar" "$HTTP_BODY"'; then
            pass "Problem report's meeting summary: by Nikhil Diwakar"
        else
            warn "the meeting summary in the Problem report does not name Nikhil Diwakar yet"
        fi
        if grep -qi 'fsksurat' "$HTTP_BODY"; then fail "the Problem report contains the presenter's e-mail"; fi
    else
        fail "cast start with a presenter -> ok=$CMD_OK \"$CMD_MSG\", resumed ${RESUMED:-nothing}"
    fi
fi
crash_scan "screen sharing"
# 5.3: back to the default (on); phone-smoke.sh checks the question on the phone path.
http POST '/api/approve?every=1' '{}' >/dev/null
[ "$(status_field approveEvery)" = true ] || warn "ask before showing not back on (approveEvery=$(status_field approveEvery))"

# ---------------------------------------------------------------- 4.9 line mode ("Many laptops"), commands only
# Through the debug test API: no screen is opened here (the line's turns are covered by the JVM and Node tests).
go_home >/dev/null
if [ "$(http POST '/api/mode?line=1' '{}')" = 200 ] && [ "$(status_field mode)" = line ]; then
    pass "line mode on (debug API)"
    n=$(status_field lineCodes | tr ',' '\n' | grep -cE '^[0-9]{6}$')
    if [ "$n" = 10 ]; then pass "10 personal codes"; else fail "status.lineCodes has $n personal codes, expected 10"; fi
    L1=$(new_session | tr -dc 'a-z0-9' | head -c 16); L2=$(new_session | tr -dc 'a-z0-9' | head -c 16)
    api_cmd "{\"cmd\":\"queue\",\"args\":{\"action\":\"join\",\"ticket\":\"$L1\",\"mqtt\":true}}" queue-join-1
    if [ "$CMD_OK" = true ] && [ "$CMD_MSG" = "It is your turn." ]; then pass "queue join while free -> \"$CMD_MSG\""; else warn "queue join 1 -> ok=$CMD_OK \"$CMD_MSG\""; fi
    api_cmd "{\"cmd\":\"queue\",\"args\":{\"action\":\"join\",\"ticket\":\"$L2\",\"name\":\"CI laptop\",\"mqtt\":true}}" queue-join-2
    case $CMD_MSG in "You are number 2 in line for "*) pass "second laptop waits -> \"$CMD_MSG\"" ;; *) warn "queue join 2 -> ok=$CMD_OK \"$CMD_MSG\"" ;; esac
    if [ "$(status_field line)" = 2 ]; then pass "status.line = 2"; else warn "status.line = $(status_field line), expected 2"; fi
    wait_until 5 logged "queue=join" || warn "no 'queue=join' log line"
    api_cmd "{\"cmd\":\"queue\",\"args\":{\"action\":\"leave\",\"ticket\":\"$L1\"}}" queue-leave-1
    api_cmd "{\"cmd\":\"queue\",\"args\":{\"action\":\"leave\",\"ticket\":\"$L2\"}}" queue-leave-2
    if [ "$CMD_OK" = true ]; then pass "queue leave"; else warn "queue leave -> ok=$CMD_OK \"$CMD_MSG\""; fi
    http POST '/api/mode?line=0' '{}' >/dev/null
    if [ "$(status_field mode)" = single ]; then pass "line mode off again"; else fail "line mode still on"; fi
else
    warn "line mode could not be switched on through the debug API (mode=$(status_field mode))"
fi
crash_scan "line mode"

# ---------------------------------------------------------------- 5.0 earthquake SOS (debug API, signed with a throwaway key)
# The debug API trusts a public key made here (its private half stays on the runner, in $OUT/sos, deleted below) and
# hands signed messages to SosManager as if they came from the SOS topic. Checks: drill -> SosActivity on top with the
# siren (OTV_TEST sos=siren playing), status sos=active, Back and Home cannot end it, a replay and a forged message are
# ignored, a live message 20 minutes old is refused, a clear newer than the drill -> green "All clear" -> gone.
sos_post() { # sos_post <json> [query]: POST /api/sos; sets SOS_SCREEN
    http POST "/api/sos?key=$SOS_PUB${2:+&$2}" "$1" >/dev/null
    cp "$HTTP_BODY" "$OUT/http/sos-$(date +%s%N).json"
    SOS_SCREEN=$(jget "$HTTP_BODY" screen)
}
sos_sign() { "$NODE" "$SOS_TOOL" sign --kind "$1" --label "CI admin" --private "$OUT/sos/key.txt" ${2:+--ts "$2"}; }
mkdir -p "$OUT/sos"
if "$NODE" "$SOS_TOOL" generate > "$OUT/sos/key.txt" 2>/dev/null && SOS_PUB=$(sed -nE 's/^PUBLIC +//p' "$OUT/sos/key.txt") && [ -n "$SOS_PUB" ]; then
    go_home >/dev/null
    m=$(log_lines)
    DRILL=$(sos_sign drill)
    sos_post "$DRILL"
    if [ "$SOS_SCREEN" = DRILL ]; then pass "signed drill accepted (screen DRILL)"; else fail "signed drill: screen '$SOS_SCREEN': $(head -c 300 "$HTTP_BODY")"; fi
    if [ "$EXPECT_OPEN" = 1 ]; then
        if wait_until 15 resumed_is_sos; then pass "SosActivity on top of the launcher"; else fail "SosActivity not shown (resumed: ${RESUMED:-nothing})"; fi
    else
        info "Android $SDK without the one-time setup: SosActivity cannot open from the background (resumed: $(resumed_activity))"
    fi
    if wait_until 15 eval 'log_from "$m" | grep -qE "OTV_TEST sos=siren (playing|error)"' && log_from "$m" | grep -q "OTV_TEST sos=siren playing"; then
        pass "siren playing: $(log_from "$m" | grep -oE 'OTV_TEST sos=siren playing.*' | head -n 1)"
    elif log_from "$m" | grep -q "OTV_TEST sos=siren error"; then
        # Emulators run with -noaudio; an image without any audio output cannot make an AudioTrack.
        warn "siren could not play on this emulator image: $(log_from "$m" | grep -oE 'OTV_TEST sos=siren error.*' | head -n 1)"
    else
        fail "no 'sos=siren playing' log line within 15 s ($(log_from "$m" | grep -oE 'OTV_TEST sos=.*' | tail -n 3 | tr '\n' ';'))"
    fi
    if [ "$(status_field sos)" = active ]; then pass "status.sos = active"; else fail "status.sos = '$(status_field sos)' during the drill"; fi
    sleep 1
    screenshot 06-sos-drill
    if [ "$EXPECT_OPEN" = 1 ]; then
        S input keyevent 4 >/dev/null
        sleep 2
        if resumed_is_sos; then pass "Back does not end the alarm"; else fail "Back left SosActivity (resumed: ${RESUMED:-nothing})"; fi
        S input keyevent 3 >/dev/null
        if wait_until 12 resumed_is_sos; then pass "Home: SosActivity is back by itself"; else fail "SosActivity not back after Home (resumed: ${RESUMED:-nothing})"; fi
    fi
    sos_post "$DRILL"
    if wait_until 5 eval 'log_from "$m" | grep -q "OTV_TEST sos=message kind=drill result=DUPLICATE"'; then pass "the same drill again is ignored (DUPLICATE)"; else fail "replayed drill not reported as DUPLICATE"; fi
    FORGED=$(printf '%s' "$DRILL" | sed -E 's/"by":"CI admin"/"by":"Someone"/; s/"id":"[a-z0-9]{16}"/"id":"forgedforgedforg"/')
    sos_post "$FORGED"
    if wait_until 5 eval 'log_from "$m" | grep -q "OTV_TEST sos=ignored reason=signature"'; then pass "a changed (forged) message is ignored"; else fail "forged message not refused"; fi
    OLD=$(sos_sign sos $(( $(date +%s) * 1000 - 20 * 60 * 1000 )))
    sos_post "$OLD"
    if wait_until 5 eval 'log_from "$m" | grep -q "OTV_TEST sos=message kind=sos result=TOO_OLD"'; then pass "a live SOS 20 minutes old is refused (replay)"; else fail "old SOS not refused as TOO_OLD"; fi
    sleep 1
    CLEAR=$(sos_sign clear)
    sos_post "$CLEAR"
    if [ "$SOS_SCREEN" = CLEAR ]; then pass "signed clear -> green All clear"; else fail "clear: screen '$SOS_SCREEN'"; fi
    if [ "$(jget "$HTTP_BODY" siren)" = false ] && wait_until 10 eval 'log_from "$m" | grep -q "OTV_TEST sos=siren off"'; then pass "siren stopped by the clear"; else fail "siren not stopped after the clear (siren=$(jget "$HTTP_BODY" siren))"; fi
    [ "$EXPECT_OPEN" = 1 ] && { sleep 1; screenshot 07-sos-clear; }
    if [ "$(status_field sos)" = "" ]; then pass "status.sos empty after the clear"; else fail "status.sos = '$(status_field sos)' after the clear"; fi
    if wait_until 45 eval '! resumed_is_sos'; then pass "All clear screen gone after 30 s (resumed: ${RESUMED:-nothing})"; else fail "SosActivity still on top 45 s after the clear"; fi
    if [ "$(http GET /api/report)" = 200 ] && grep -q 'SOS drill from CI admin' "$HTTP_BODY" && grep -q 'SOS all clear from CI admin' "$HTTP_BODY"; then
        pass "Problem report notes the drill and the all clear"
    else
        fail "Problem report lacks the SOS notes"
    fi
    sos_post "$DRILL"
    if [ "$SOS_SCREEN" = NONE ]; then pass "the old drill after the clear does nothing"; else fail "old drill after the clear: screen $SOS_SCREEN"; fi
    info "SOS listener: $(status_field sosTransport)"
else
    warn "SOS checks skipped: node could not make a test key ($NODE $SOS_TOOL)"
fi
rm -f "$OUT/sos/key.txt"
# The admin QR link opens the admin set-up (phones; the activity is the same on any device).
ADMIN_LINK=$("$NODE" -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).admin.appLink)' "$HERE/../tests/sos-vectors.json" 2>/dev/null)
if [ -n "$ADMIN_LINK" ]; then
    S am start -W -a android.intent.action.VIEW -d "'$ADMIN_LINK'" "$PKG" > "$OUT/admin-start.txt" 2>&1
    if wait_until 10 eval '[ "$(resumed_activity)" = "$PKG/$PKG.AdminActivity" ]'; then pass "officetv://admin/1 link opens the admin set-up"; else fail "admin link did not open AdminActivity (resumed: $(resumed_activity))"; fi
    S input keyevent 4 >/dev/null
    sleep 1
    S am start -n "$MAIN_ACT" >/dev/null
    wait_until 10 resumed_is_main || warn "home screen not back after the admin set-up check (resumed: ${RESUMED:-nothing})"
fi
crash_scan "earthquake SOS"

# ---------------------------------------------------------------- real relay: encrypted ping + cast via ntfy.sh
if [ "$RELAY_UP" = 1 ]; then
    relay_step ping
    if relay_verdict "encrypted ping"; then
        case $RELAY_OUT in *'"appVersion"'*) ;; *) fail "ping ack has no status object: $RELAY_OUT" ;; esac
    fi
    if [ "$RELAY_RC" != 2 ] && [ "$EXPECT_OPEN" = 1 ] && [ "$WEBVIEW_OK" = true ]; then
        go_home >/dev/null
        R1=$(new_session)
        relay_step start "$R1"
        if relay_verdict "encrypted cast start"; then
            if wait_until 15 resumed_is_cast; then pass "cast screen opened by a relay command"; else fail "cast screen not shown after the relay start (resumed: ${RESUMED:-nothing})"; fi
            sleep 3
            screenshot 03-cast-relay
            relay_step stop "$R1"
            if relay_verdict "encrypted cast stop"; then
                if wait_until 10 resumed_is_main; then pass "relay stop -> home screen shown"; else fail "after the relay stop: resumed ${RESUMED:-nothing}"; fi
            fi
        fi
    elif [ "$RELAY_RC" != 2 ]; then
        info "relay cast test skipped here (needs the setup and a new enough web engine)"
    fi
fi

# ---------------------------------------------------------------- Office TV 4.9: diagnostics (Problem report)
# report_has <text>: the debug API's Problem report contains the text.
report_has() { [ "$(http GET /api/report)" = 200 ] && grep -qF "$1" "$HTTP_BODY"; }
if [ "$SDK" -ge 23 ]; then
    # Android's "running low" memory signal becomes a note (once per level per 10 min).
    S am send-trim-memory "$PKG" RUNNING_LOW > "$OUT/trim-memory.txt"
    if wait_until 10 report_has 'Memory low (RUNNING_LOW)'; then pass "am send-trim-memory -> 'Memory low' note in the Problem report"
    else warn "no 'Memory low' note after am send-trim-memory ($(head -c 200 "$OUT/trim-memory.txt" | tr '\n' ' '))"; fi
fi
if [ "$EXPECT_OPEN" = 1 ] && [ "$WEBVIEW_OK" = true ]; then
    # kill -9 during a share: after the restart the TV says so (status, Problem report, home screen banner).
    go_home >/dev/null
    K1=$(new_session)
    api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"start\",\"session\":\"$K1\"}}" cast-start-kill
    if [ "$CMD_OK" = true ] && wait_until 15 resumed_is_cast; then
        sleep 3 # the meeting breadcrumb is written off the main thread
        old=$OTV_PID
        pid=$(app_pids | head -n 1)
        [ -n "$pid" ] && S run-as "$PKG" kill -9 "$pid" >/dev/null
        if [ -n "$pid" ] && wait_until 10 eval '! app_pids | grep -qx "$pid"'; then
            if wait_otv 60 "$old" && forward "$PORT" && wait_until 20 server_up; then
                if wait_until 20 eval 'case "$(status_field lastProblem)" in *unexpected*) true ;; *) false ;; esac'; then
                    pass "after kill -9 during a share: status lastProblem=$(status_field lastProblem), problems7d=$(status_field problems7d)"
                else
                    fail "after kill -9 during a share: status lastProblem is '$(status_field lastProblem)' (expected '... unexpected')"
                fi
                if report_has 'Stopped unexpectedly during a meeting'; then
                    if grep -qF "$K1" "$HTTP_BODY"; then fail "Problem report contains the session id"; else pass "Problem report lists the unexpected stop (no session id)"; fi
                else
                    fail "Problem report has no 'Stopped unexpectedly during a meeting' entry"
                fi
                if wait_until 20 resumed_is_main && sleep 6 && ui_dump restart \
                    && ! ui_check "$OUT/ui-restart.xml" "Office TV restarted after a problem" | grep -q missing; then
                    pass "home screen in front with 'Office TV restarted after a problem'"
                else
                    warn "restart banner not seen (resumed: ${RESUMED:-nothing}; needs the one-time setup on Android 10+)"
                fi
                screenshot 05-after-problem
                save_env
            else
                warn "background service did not come back within 60 s after kill -9 during a share; diagnostics not checked"
            fi
        else
            warn "could not kill the app process during a share (run-as); diagnostics not checked"
        fi
        # Whatever happened above, end that share: a share left hidden would keep the TV busy (2 min) and make
        # the power checks below skip bringing Office TV to the front, as they should during a meeting.
        api_cmd "{\"cmd\":\"cast\",\"args\":{\"action\":\"stop\",\"session\":\"$K1\"}}" cast-stop-kill
        wait_until 15 eval '! resumed_is_cast' || warn "the kill test's share screen is still in front"
    else
        warn "share for the kill test did not open: ok=$CMD_OK \"$CMD_MSG\""
    fi
fi

# ---------------------------------------------------------------- keep screen on
if [ "$(status_field keepAwake)" = true ]; then pass "keep screen on is the default"; else fail "status.keepAwake is not true by default"; fi
if S dumpsys power | grep -i 'officetv' | grep -qi 'wake'; then pass "screen wake lock held"; else warn "no officetv wake lock in 'dumpsys power'"; fi

# ---------------------------------------------------------------- power: standby, wake-up, power-on (4.9)
# Office TV must be what is on screen whenever the TV is switched on (AutoOpen). KEYCODE_SLEEP/WAKEUP stand in for
# the remote's power key (standby), a QUICKBOOT_POWERON broadcast for a power-on, and HOME right after the wake-up
# for TVs whose system shows its own launcher on wake-up. Vendor behaviour (quick-start images, standby cleaners,
# power-on input, a late BOOT_COMPLETED) cannot be reproduced on emulators: a real-TV pilot covers that.
EXPECT_AUTO=1
[ "$SDK" -ge 29 ] && [ "$GRANT" = none ] && EXPECT_AUTO=0
AUTO_WANT=ok
[ "$EXPECT_AUTO" = 0 ] && AUTO_WANT=blocked-setup
A11Y_ON=0
case $GRANT in a11y | both) A11Y_ON=1 ;; esac
WAKE_AT=0

# expect_front <label> [seconds]: after a wake-up or power-on with another app on top, Office TV's home screen
# comes to the front (FAIL if not); with nothing granted on Android 10+ it cannot (PASS if the launcher stays).
expect_front() {
    local secs=${2:-10}
    if [ "$EXPECT_AUTO" = 1 ]; then
        if wait_until "$secs" resumed_is_main; then pass "$1: Office TV came to the front"; return 0; fi
        fail "$1: Office TV not on screen after $secs s (resumed: ${RESUMED:-nothing})"
        S dumpsys activity activities > "$OUT/dumpsys-activities-power-$(date +%s).txt"
        screenshot "power-not-front-$(date +%s)"
        return 1
    fi
    sleep "$secs"
    if resumed_is_ours; then
        warn "$1: Office TV came to the front although nothing is granted (Android $SDK allowed it)"
    else
        pass "$1: the launcher stays (nothing granted, Android $SDK blocks it): ${RESUMED:-nothing}"
    fi
    return 1
}
# auto_result <mark> <seconds>: waits for the checked "home=auto-open why=.. result=.." line after the mark (AUTO_LINE).
auto_result() {
    local end=$(( $(date +%s) + $2 ))
    while :; do
        AUTO_LINE=$(otv_since "$1" 'home=auto-open why=[a-z0-9 ]+ result=(ok|blocked-setup|lost-race)')
        [ -n "$AUTO_LINE" ] && return 0
        [ "$(date +%s)" -ge "$end" ] && return 1
        sleep 1
    done
}
# after_wake_window: a launcher shown up to 20 s after a wake-up or power-on is answered by bringing Office TV
# back (by design), so wait that out before putting the launcher on top on purpose.
after_wake_window() {
    local left=$(( WAKE_AT + 22 - $(date +%s) ))
    [ "$left" -gt 0 ] && sleep "$left"
    return 0
}
# boot_broadcast: what a TV with a quick-boot image sends at power-on (explicit, so it reaches only Office TV).
boot_broadcast() {
    S am broadcast -a android.intent.action.QUICKBOOT_POWERON -n "$PKG/.BootReceiver" >> "$OUT/power.log"
    WAKE_AT=$(date +%s)
}

http GET /api/status >/dev/null
cp "$HTTP_BODY" "$OUT/http/status-power.json"
hm=$(jget "$HTTP_BODY" homeApp)
if grep -q '"autoOpen"' "$HTTP_BODY" && { [ "$hm" = true ] || [ "$hm" = false ]; }; then
    pass "status has autoOpen='$(jget "$HTTP_BODY" autoOpen)' and homeApp=$hm (4.9)"
else
    fail "status lacks the autoOpen / homeApp fields: $(head -c 300 "$HTTP_BODY")"
fi
[ "$hm" = true ] && warn "homeApp=true on a debug build (the HomeScreen alias is not turned on by debug builds)"
no_lock_screen
POWER=1
if [ "${SDK:-0}" -lt 26 ]; then
    # Android 5-7 emulator images lose adb after standby (every command then hangs until the job times out), so the
    # standby checks run on the Android 8+ images only; the decision logic is the same and has its own unit test.
    info "power: standby checks skipped on the Android $SDK emulator image (adb does not survive standby there)"
    POWER=0
fi

# 1. Standby with the launcher on top, then wake-up: Office TV comes to the front and the result is recorded.
go_home || warn "power: could not put the launcher on top (resumed: ${RESUMED:-nothing})"
m=$(log_lines)
if [ "$POWER" = 1 ] && ! tv_sleep; then
    info "power: the emulator did not go to standby (wakefulness: $(wakefulness)); power checks skipped"
    POWER=0
    wake_and_unlock
fi
if [ "$POWER" = 1 ]; then
    sleep 2
    tv_wake || fail "power: the emulator did not wake up (wakefulness: $(wakefulness))"
    expect_front "standby, launcher on top: SLEEP then WAKEUP"
    if auto_result "$m" 20; then
        case $AUTO_LINE in
            *"result=$AUTO_WANT"*) pass "standby: checked result logged: '$AUTO_LINE'" ;;
            *) fail "standby: expected result=$AUTO_WANT, logged '$AUTO_LINE'" ;;
        esac
    else
        fail "standby: no 'home=auto-open ... result=' line within 20 s of the wake-up"
    fi
    st=$(status_field autoOpen)
    if [ "$st" = "$AUTO_WANT" ]; then pass "status.autoOpen=$st"; else fail "status.autoOpen='$st', expected $AUTO_WANT"; fi
    screenshot 05-after-wake
fi

# 2. Standby with Office TV on top: the home screen is back after the wake-up, with the same TV code.
if [ "$POWER" = 1 ]; then
    resumed_is_main || { S am start -n "$MAIN_ACT" >/dev/null; wait_until 10 resumed_is_main; }
    refresh_code
    c0=$CODE
    m=$(log_lines)
    if tv_sleep; then
        sleep 2
        tv_wake
        if wait_until 10 resumed_is_main; then pass "standby, Office TV on top: home screen back after WAKEUP"; else fail "standby, Office TV on top: resumed ${RESUMED:-nothing} after WAKEUP"; fi
        sleep 3
        refresh_code
        if [ "$CODE" = "$c0" ] && ! log_from "$m" | grep -q 'OTV_TEST code='; then
            pass "standby: TV code unchanged ($CODE)"
        else
            fail "standby: TV code changed ($c0 -> $CODE): $(log_from "$m" | grep -oE 'OTV_TEST code=.*' | head -n 2 | tr '\n' ' ')"
        fi
    else
        warn "standby with Office TV on top: the emulator did not go to standby"
    fi
    # Back on the home screen stays there (4.9; 4.6-4.8 left for the TV's launcher).
    if resumed_is_main; then
        S input keyevent 4 >/dev/null
        sleep 2
        if resumed_is_main; then pass "Back on the home screen keeps Office TV on screen"; else fail "Back on the home screen left Office TV (resumed: ${RESUMED:-nothing})"; fi
    fi
fi

# 3. Wake-up, then HOME at once (TVs that show their launcher on wake-up; Android 10-11 also hold back starts from
#    the background for up to 5 s after HOME): the launcher watcher (Accessibility) and the retries at +1/+3/+7 s
#    must still win, so this check allows 15 s.
if [ "$POWER" = 1 ]; then
    after_wake_window
    go_home || warn "power: could not put the launcher on top (resumed: ${RESUMED:-nothing})"
    m=$(log_lines)
    if tv_sleep; then
        sleep 2
        S 'input keyevent 224; sleep 0.3; input keyevent 3' >/dev/null
        WAKE_AT=$(date +%s)
        wait_until 10 screen_awake
        [ "$SDK" -ge 26 ] && S wm dismiss-keyguard >/dev/null
        if [ "$A11Y_ON" = 1 ]; then
            expect_front "wake-up then HOME (Accessibility)" 15
        elif [ "$EXPECT_AUTO" = 1 ]; then
            if wait_until 15 resumed_is_main; then pass "wake-up then HOME: Office TV came to the front (retries)"; else warn "wake-up then HOME: the launcher stayed (resumed: ${RESUMED:-nothing}; without Accessibility only the retries can win)"; fi
        else
            expect_front "wake-up then HOME" 10
        fi
        l=$(otv_since "$m" 'home=launcher shown.*')
        [ -n "$l" ] && info "launcher watcher: $l"
        auto_result "$m" 15 && info "wake-up then HOME: $AUTO_LINE"
    else
        warn "wake-up then HOME: the emulator did not go to standby"
    fi
fi

# 4. Power-on (QUICKBOOT_POWERON broadcast) with the launcher on top: Office TV comes to the front.
after_wake_window
go_home || warn "power: could not put the launcher on top (resumed: ${RESUMED:-nothing})"
m=$(log_lines)
boot_broadcast
expect_front "power-on broadcast (QUICKBOOT_POWERON), launcher on top" 15
if auto_result "$m" 20; then
    case $AUTO_LINE in
        # The boot trigger, or the launcher watcher answering the launcher that took the screen at power-on first.
        *"why=boot result=$AUTO_WANT"*|*"why=launcher shown result=$AUTO_WANT"*) pass "power-on: checked result logged: '$AUTO_LINE'" ;;
        *) fail "power-on: expected why=boot (or launcher shown) result=$AUTO_WANT, logged '$AUTO_LINE'" ;;
    esac
else
    fail "power-on: no 'home=auto-open why=boot result=' line within 20 s"
fi

# 5. Never switch a sleeping TV on: a power-on broadcast in standby, and the background service restarting in
#    standby (power back at night, START_STICKY, the watchdog), leave the screen off.
if [ "$POWER" = 1 ]; then
    after_wake_window
    go_home >/dev/null
    if tv_sleep; then
        m=$(log_lines)
        boot_broadcast
        sleep 5
        if screen_asleep; then pass "power-on broadcast in standby: the screen stays off"; else fail "power-on broadcast in standby switched the screen on (wakefulness: $(wakefulness))"; fi
        if log_from "$m" | grep -q 'OTV_TEST home=auto-open why=boot skip-asleep'; then
            pass "power-on broadcast in standby: Office TV did not open (skip-asleep)"
        else
            warn "no 'home=auto-open why=boot skip-asleep' line after the power-on broadcast in standby"
        fi
        RESTARTED=0
        old=$OTV_PID
        pid=$(app_pids | head -n 1)
        if [ -n "$pid" ]; then
            S run-as "$PKG" kill -9 "$pid" >/dev/null
            if wait_otv 45 "$old"; then
                RESTARTED=1
                sleep 3
                if screen_asleep; then pass "background service restarted in standby: the screen stays off"; else fail "the background service restarting in standby switched the screen on (wakefulness: $(wakefulness))"; fi
            else
                info "background service not back within 45 s in standby (wakefulness: $(wakefulness))"
                screen_asleep || fail "the screen turned on while the app was restarting in standby"
            fi
        else
            info "app process not found; restart-in-standby check skipped"
        fi
        tv_wake
        if [ "$RESTARTED" = 1 ] || [ -z "$pid" ]; then
            expect_front "WAKEUP after the standby checks" 15
        elif wait_until 15 resumed_is_main; then
            pass "WAKEUP after the standby checks: Office TV came to the front"
        else
            warn "WAKEUP after the app was killed in standby: Office TV not on screen (resumed: ${RESUMED:-nothing}); the service was not back yet"
        fi
        # The test API of the restarted app.
        if ! server_up; then
            if ! wait_otv 30 "$old"; then
                launch_app >/dev/null
                wait_app_on_screen 30 >/dev/null
            fi
            need_api "$old" "after the standby restart"
        fi
        refresh_code
        save_env
    else
        warn "never wake a sleeping TV: the emulator did not go to standby"
        wake_and_unlock
    fi
fi

# 6. "Other TV apps" right after a wake-up (inside the 20 s launcher window): no bounce-back in this wake period,
#    and Office TV comes back after the next standby/wake-up. The debug API runs the button's own code path
#    (HomeScreen.leaveForTvApps), so the check does not depend on where the button is on this screen.
if [ "$POWER" = 1 ] && [ "$EXPECT_AUTO" = 1 ]; then
    resumed_is_main || { S am start -n "$MAIN_ACT" >/dev/null; wait_until 10 resumed_is_main; }
    if tv_sleep; then
        sleep 2
        tv_wake
        wait_until 10 resumed_is_main || warn "'Other TV apps': home screen not back after the wake-up (resumed: ${RESUMED:-nothing})"
    fi
    http POST /api/other-tv-apps '{}' >/dev/null
    if wait_until 5 resumed_not_ours; then
        pass "'Other TV apps' leaves Office TV: $RESUMED"
        sleep 10
        if resumed_is_ours; then
            fail "'Other TV apps': Office TV came back by itself within 10 s ($RESUMED)"
        else
            pass "'Other TV apps': no bounce-back within 10 s (${RESUMED:-nothing} on top)"
        fi
        if [ "$(status_field leftOnPurpose)" = true ]; then pass "'Other TV apps' is remembered for this wake period"; else warn "status.leftOnPurpose is not true after 'Other TV apps'"; fi
        if tv_sleep; then
            sleep 2
            tv_wake
            expect_front "next standby/wake-up after 'Other TV apps'"
        else
            warn "'Other TV apps': the emulator did not go to standby for the next wake-up"
        fi
    else
        fail "'Other TV apps' did not leave Office TV (resumed: ${RESUMED:-nothing})"
    fi
fi
wake_and_unlock
resumed_is_ours || { S am start -n "$MAIN_ACT" >/dev/null; wait_until 10 resumed_is_main; }
crash_scan "power"

# ---------------------------------------------------------------- process death
crash_scan "before restarts"
old=$OTV_PID
pid=$(app_pids | head -n 1)
if [ -z "$pid" ]; then
    warn "could not find the app process; kill test skipped"
else
    S run-as "$PKG" kill -9 "$pid" >/dev/null
    if wait_until 10 eval '! app_pids | grep -qx "$pid"'; then
        # START_STICKY, the accessibility binding or ServiceJob should bring it back without a user.
        if wait_otv 60 "$old" && forward "$PORT" && wait_until 20 server_up; then
            pass "background service came back by itself after the app process was killed"
        else
            warn "background service did not come back by itself within 60 s after the app process was killed"
        fi
    else
        warn "could not kill the app process (run-as); kill test skipped"
    fi
fi

refresh_code
CODE_BEFORE=$CODE
old=$(otv_last | cut -d' ' -f1)
S am force-stop "$PKG" >/dev/null
if wait_until 15 server_down; then pass "force-stop stopped the app"; else info "test API still answered after force-stop"; fi
[ "$GRANT" = a11y ] || [ "$GRANT" = both ] && grant_a11y  # Android disables a force-stopped app's service
launch_app || fail "launcher could not start the app after force-stop"
wait_app_on_screen 30 || fail "home screen not shown after force-stop (resumed: ${RESUMED:-nothing})"
need_api "$old" "after force-stop + start"
refresh_code
if printf '%s' "$CODE" | grep -qE '^[0-9]{4}$'; then pass "TV shows a 4-digit code after restart ($CODE)"; else fail "no 4-digit code after restart ('$CODE')"; fi
# Office TV 4.9: the code survives restarts; it changes only 2 minutes after a meeting, on "New TV code", or when
# another TV has it (both possible here: the relay tests just ended a share, and CI emulators share the brokers).
if [ "$CODE" = "$CODE_BEFORE" ]; then
    pass "TV code kept after restart ($CODE)"
elif grep -qE "OTV_TEST code=$CODE reason=(after-meeting|taken)" "$LOGCAT_FILE"; then
    info "TV code changed after restart ($CODE_BEFORE -> $CODE): $(grep -oE "OTV_TEST code=$CODE reason=[a-z-]+" "$LOGCAT_FILE" | tail -n 1)"
else
    fail "TV code changed after restart ($CODE_BEFORE -> $CODE) without a meeting end or another TV"
fi
if [ "$(status_field tvId)" = "$TV_ID" ]; then pass "tvId kept after restart"; else fail "tvId changed after restart"; fi
case $GRANT in
    a11y | both) wait_until 20 a11y_on && pass "accessibility connected again after restart" || warn "accessibility not connected after restart" ;;
esac
sleep 2
screenshot 04-after-restart
save_env
KEEP_FORWARD=1

crash_scan "smoke test"
finish
