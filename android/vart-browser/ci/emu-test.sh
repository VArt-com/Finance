#!/bin/bash
# Проверка VArt Browser в эмуляторе: ставит APK, открывает страницы, жмёт кнопки пульта, делает скриншоты.
OUT="$1"; TV="$2"; mkdir -p "$OUT"
A=com.orgva.browser/.MainActivity
shot(){ sleep "${2:-3}"; timeout 20 adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
key(){ for k in "$@"; do timeout 10 adb shell input keyevent "$k"; sleep 0.4; done; }
cmd(){ timeout 30 adb shell am start -n $A --es cmd "$1" >/dev/null; }
open(){ timeout 40 adb shell am start -W -n $A -a android.intent.action.VIEW -d "$1" >/dev/null; }
adb shell settings put global window_animation_scale 0
adb install -r -g app-test.apk || { echo INSTALL FAILED; exit 0; }
timeout 60 adb shell am start -W -n $A --ez force_tv "$TV" --es lang ru
shot 01-home 12
key DPAD_DOWN DPAD_DOWN DPAD_RIGHT
shot 02-home-focus 2
open "https://www.ynet.co.il/"
shot 03-ynet 30
key DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_RIGHT
shot 04-ynet-cursor 2
key DPAD_CENTER
shot 04b-after-click 15
open "https://www.kp.ru/"
shot 05-kp 30
cmd tabs
shot 06-tabs 3
key BACK
open "https://ru.wikipedia.org/wiki/%D0%A2%D0%B5%D0%BB%D0%B5%D0%B2%D0%B8%D0%B7%D0%BE%D1%80"
sleep 20
cmd reader
shot 07-reader 4
key DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN
shot 07b-reader-scroll 2
key BACK
cmd night
shot 08-night 4
cmd night
cmd qr
shot 09-qr 5
key BACK
cmd translate
shot 10-translate 20
cmd incog
shot 11-incognito 8
cmd menu
shot 12-menu 3
key BACK
open "https://m.youtube.com/"
shot 13-youtube 20
adb shell am force-stop com.orgva.browser
timeout 60 adb shell am start -W -n $A --es lang he
shot 14-restart-he 12
timeout 30 adb logcat -d -s VArtB:I AndroidRuntime:E chromium:W > "$OUT/logcat.txt" 2>&1

# ================= новые функции 1.1 (отдельно, с ограничением по времени) =================
timeout 900 bash android/vart-browser/ci/emu-test-new.sh "$OUT" "$TV" < /dev/null || echo "NEW TESTS EXIT $?"
pkill -f "http.server 8765" 2>/dev/null; pkill -f link-test.mjs 2>/dev/null
echo done
