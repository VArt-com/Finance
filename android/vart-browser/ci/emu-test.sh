#!/bin/bash
# Проверка VArt Browser в эмуляторе: ставит APK, открывает страницы, жмёт кнопки пульта, делает скриншоты.
OUT="$1"; TV="$2"; mkdir -p "$OUT"
A=com.orgva.browser/.MainActivity
shot(){ sleep "${2:-3}"; adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
key(){ for k in "$@"; do adb shell input keyevent "$k"; sleep 0.4; done; }
cmd(){ adb shell am start -n $A --es cmd "$1" >/dev/null; }
open(){ adb shell am start -W -n $A -a android.intent.action.VIEW -d "$1" >/dev/null; }
adb shell settings put global window_animation_scale 0
adb install -r -g app-test.apk || { echo INSTALL FAILED; exit 0; }
adb shell am start -W -n $A --ez force_tv "$TV" --es lang ru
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
adb shell am start -W -n $A --es lang he
shot 14-restart-he 12
adb logcat -d -s VArtB:I AndroidRuntime:E chromium:W > "$OUT/logcat.txt" 2>&1

# ================= новые функции 1.1 =================
tap_text(){ adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
  b=$(grep -oE "text=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" "$OUT/ui.xml" | head -1 | grep -oE "\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]")
  [ -z "$b" ] && { echo "no button $1"; return 1; }
  set -- $(echo "$b" | tr '[],' '   '); adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); echo "tapped $1"; }
xc(){ c="$1"; shift; adb shell am start -n $A --es cmd "$c" "$@" >/dev/null; }
adb logcat -c
adb shell am force-stop com.orgva.browser
adb shell am start -W -n $A --es lang ru
sleep 8
WIKI="https://ru.wikipedia.org/wiki/%D0%9B%D1%83%D0%BD%D0%B0"

# детский режим
xc kids_on --es sites "wikipedia.org"
sleep 3
open "https://www.ynet.co.il/"
shot 20-kids-blocked 15
open "$WIKI"
shot 21-kids-allowed 15
key MENU
shot 22-kids-menu 3
key BACK
xc kids_off

# голосовые команды (то же, что делает распознанная фраза)
xc voice --es text "вниз"
shot 23-voice-down 3
xc voice --es text "домой"
shot 24-voice-home 4
xc voice --es text "открой ru.wikipedia.org"
shot 25-voice-open 12

# таймер сна (5 секунд)
xc sleep --ei ms 5000
shot 26-sleep 9
key BACK

# связь с ТВ: браузер слушает код, «телефон» (скрипт) шлёт страницу
mkdir -p /tmp/lt && cp android/vart-browser/ci/link-test.mjs /tmp/lt/ && (cd /tmp/lt && [ -d node_modules/ws ] || npm i -s ws@8 >/dev/null 2>&1)
C1=$(( RANDOM % 900000 + 100000 )); C2=$(( RANDOM % 900000 + 100000 ))
xc listen --es code "$C1"
sleep 8
node /tmp/lt/link-test.mjs push "$C1" "$WIKI" | tee "$OUT/link-push.txt"
shot 27-tv-got 3
tap_text "Открыть|ОТКРЫТЬ" && shot 28-tv-opened 12
# браузер как телефон: шлёт страницу «телевизору» (скрипту)
(node /tmp/lt/link-test.mjs listen "$C2" > "$OUT/link-listen.txt" 2>&1 &)
sleep 4
xc tvsend --es code "$C2" --es url "https://ru.wikipedia.org/wiki/Android"
sleep 10
cat "$OUT/link-listen.txt"

# ярлык на главный экран
if [ "$TV" != "true" ]; then
  open "$WIKI"; sleep 12
  xc pin
  shot 29-pin-dialog 4
  tap_text "Add automatically|ADD AUTOMATICALLY|Add|ADD|Добавить|ДОБАВИТЬ" && sleep 3
  adb shell dumpsys shortcut | grep -oE "site-[0-9a-f]+" | sort -u > "$OUT/shortcuts.txt"; cat "$OUT/shortcuts.txt"
  adb shell input keyevent HOME; shot 30-home-screen 3
fi

# установка скачанного APK (как в Chrome): браузер качает APK и ставит его через системный установщик
mkdir -p /tmp/srv && cp app-test.apk /tmp/srv/vb-test.apk
(cd /tmp/srv && python3 -m http.server 8765 >/dev/null 2>&1 &)
sleep 2
adb shell appops set com.orgva.browser REQUEST_INSTALL_PACKAGES allow
T0=$(adb shell dumpsys package com.orgva.browser | grep -m1 lastUpdateTime)
open "http://10.0.2.2:8765/vb-test.apk"
shot 31-apk-dialog 20
tap_text "Установить|УСТАНОВИТЬ"
shot 32-apk-confirm 8
tap_text "Update|UPDATE|Install|INSTALL|Обновить|ОБНОВИТЬ|Установить|УСТАНОВИТЬ"
sleep 15
T1=$(adb shell dumpsys package com.orgva.browser | grep -m1 lastUpdateTime)
echo "before: $T0 / after: $T1" | tee "$OUT/apk-update.txt"
shot 33-apk-after 2
adb logcat -d -s VArtB:I AndroidRuntime:E > "$OUT/logcat-new.txt" 2>&1
grep -E "kids|voice|sleep|tv link|pin shortcut|download done|install" "$OUT/logcat-new.txt" | tail -40
echo done
