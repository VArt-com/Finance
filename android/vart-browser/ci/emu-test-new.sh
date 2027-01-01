#!/bin/bash
# Проверка новых функций VArt Browser 1.1 в эмуляторе.
OUT="$(cd "$1" && pwd)"; TV="$2"
A=com.orgva.browser/.MainActivity
shot(){ sleep "${2:-3}"; timeout 20 adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
key(){ for k in "$@"; do timeout 10 adb shell input keyevent "$k"; sleep 0.4; done; }
open(){ timeout 40 adb shell am start -W -n $A -a android.intent.action.VIEW -d "$1" >/dev/null; }
tap_text(){ timeout 30 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
  b=$(grep -oE "text=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" "$OUT/ui.xml" | head -1 | grep -oE "\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]")
  [ -z "$b" ] && { echo "no button $1"; return 1; }
  set -- $(echo "$b" | tr '[],' '   '); adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); echo "tapped $1"; }
xc(){ c="$1"; shift; timeout 30 adb shell am start -n $A --es cmd "$c" "$@" >/dev/null; }
adb logcat -c
adb shell am force-stop com.orgva.browser
timeout 40 adb shell am start -W -n $A --es lang ru
sleep 8
WIKI="https://ru.wikipedia.org/wiki/%D0%9B%D1%83%D0%BD%D0%B0"

mkdir -p /tmp/srv && cp app-test.apk /tmp/srv/vb-test.apk && cp android/vart-browser/ci/t-link.html android/vart-browser/ci/t-fs.html /tmp/srv/ && echo ok > /tmp/srv/clicked.html
(cd /tmp/srv && timeout 860 python3 -m http.server 8765 > "$OUT/srv.log" 2>&1 </dev/null &)
sleep 2
echo STEP cursor
if [ "$TV" = "true" ]; then
# удержание ОК на ссылке не должно открывать её, короткое нажатие — должно
open "http://10.0.2.2:8765/t-link.html"
sleep 8
timeout 10 adb shell input keyevent --longpress DPAD_CENTER
shot 40-long-press 3
grep -c "clicked.html" "$OUT/srv.log" > "$OUT/click-after-long.txt"; echo "clicks after long press: $(cat $OUT/click-after-long.txt)"
key BACK
sleep 1
key DPAD_CENTER
sleep 4
echo "clicks after short press: $(grep -c clicked.html $OUT/srv.log)" | tee "$OUT/click-after-short.txt"
# полноэкранное видео: стрелка прячется через 3 секунды и появляется от пульта
open "http://10.0.2.2:8765/t-fs.html"
sleep 8
key DPAD_CENTER
shot 41-fs-start 1
sleep 5
shot 42-fs-hidden 0
key DPAD_RIGHT
shot 43-fs-shown 1
key BACK
fi
echo STEP kids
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

echo STEP voice
# голосовые команды (то же, что делает распознанная фраза)
xc voice --es text "вниз"
shot 23-voice-down 3
xc voice --es text "домой"
shot 24-voice-home 4
xc voice --es text "'открой ru.wikipedia.org'"
shot 25-voice-open 12

echo STEP sleep
# таймер сна (5 секунд)
xc sleep --ei ms 5000
shot 26-sleep 9
key BACK

echo STEP link
# связь с ТВ: браузер слушает код, «телефон» (скрипт) шлёт страницу
mkdir -p /tmp/lt && cp android/vart-browser/ci/link-test.mjs /tmp/lt/ && (cd /tmp/lt && [ -d node_modules/ws ] || timeout 120 npm i -s ws@8 >/dev/null 2>&1 </dev/null)
C1=$(( RANDOM % 900000 + 100000 )); C2=$(( RANDOM % 900000 + 100000 ))
xc listen --es code "$C1"
sleep 8
timeout 100 node /tmp/lt/link-test.mjs push "$C1" "$WIKI" | tee "$OUT/link-push.txt"
shot 27-tv-got 3
tap_text "Открыть|ОТКРЫТЬ" && shot 28-tv-opened 12
# браузер как телефон: шлёт страницу «телевизору» (скрипту)
(timeout 100 node /tmp/lt/link-test.mjs listen "$C2" > "$OUT/link-listen.txt" 2>&1 </dev/null &)
sleep 4
xc tvsend --es code "$C2" --es url "https://ru.wikipedia.org/wiki/Android"
sleep 10
cat "$OUT/link-listen.txt"

echo STEP pin
# ярлык на главный экран
if [ "$TV" != "true" ]; then
  open "$WIKI"; sleep 12
  xc pin
  shot 29-pin-dialog 4
  tap_text "Add automatically|ADD AUTOMATICALLY|Add|ADD|Добавить|ДОБАВИТЬ" && sleep 3
  timeout 30 adb shell dumpsys shortcut | grep -oE "site-[0-9a-f]+" | sort -u > "$OUT/shortcuts.txt"; cat "$OUT/shortcuts.txt"
  adb shell input keyevent HOME; shot 30-home-screen 3
fi

echo STEP apk
# установка скачанного APK (как в Chrome): браузер качает APK и ставит его через системный установщик
adb shell appops set com.orgva.browser REQUEST_INSTALL_PACKAGES allow
T0=$(timeout 30 adb shell dumpsys package com.orgva.browser | grep -m1 lastUpdateTime)
open "http://10.0.2.2:8765/vb-test.apk"
shot 31-apk-dialog 20
tap_text "Установить|УСТАНОВИТЬ"
shot 32-apk-confirm 8
tap_text "Update|UPDATE|Install|INSTALL|Обновить|ОБНОВИТЬ|Установить|УСТАНОВИТЬ"
sleep 15
T1=$(timeout 30 adb shell dumpsys package com.orgva.browser | grep -m1 lastUpdateTime)
echo "before: $T0 / after: $T1" | tee "$OUT/apk-update.txt"
shot 33-apk-after 2
timeout 30 adb logcat -d -s VArtB:I AndroidRuntime:E > "$OUT/logcat-new.txt" 2>&1
grep -E "kids|voice|sleep|tv link|pin shortcut|download done|install|cursor|long press" "$OUT/logcat-new.txt" | tail -40
echo done
