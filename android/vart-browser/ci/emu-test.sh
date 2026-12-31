#!/bin/bash
# Проверка VArt Browser в эмуляторе: ставит APK, открывает страницы, жмёт кнопки пульта, делает скриншоты.
OUT="$1"; TV="$2"; mkdir -p "$OUT"
A=com.orgva.browser/.MainActivity
shot(){ sleep "${2:-3}"; adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
key(){ for k in "$@"; do adb shell input keyevent "$k"; sleep 0.4; done; }
adb shell settings put global window_animation_scale 0
adb install -r -g app-test.apk || { echo INSTALL FAILED; exit 0; }
adb shell am start -W -n $A --ez force_tv "$TV" --es lang ru
shot 01-home 12
key DPAD_DOWN DPAD_DOWN DPAD_RIGHT
shot 02-home-focus 2
adb shell am start -W -n $A -a android.intent.action.VIEW -d "https://www.ynet.co.il/"
shot 03-ynet 30
key DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_RIGHT
shot 04-ynet-cursor 2
key DPAD_CENTER
shot 04b-after-click 12
adb shell am start -W -n $A -a android.intent.action.VIEW -d "https://www.kp.ru/"
shot 05-kp 30
adb shell am start -W -n $A -a android.intent.action.VIEW -d "https://www.google.com/search?q=%D0%BA%D1%83%D0%BF%D0%B8%D1%82%D1%8C+%D1%82%D0%B5%D0%BB%D0%B5%D0%B2%D0%B8%D0%B7%D0%BE%D1%80"
shot 06-google 15
adb shell am start -W -n $A -a android.intent.action.VIEW -d "https://m.youtube.com/"
shot 07-youtube 25
key MENU
shot 08-menu 3
key BACK
key BACK BACK BACK BACK
shot 09-back-home 4
adb shell am force-stop com.orgva.browser
adb shell am start -W -n $A --es lang he
shot 10-home-he 10
adb logcat -d -s VArtB:I AndroidRuntime:E chromium:W > "$OUT/logcat.txt" 2>&1
adb shell dumpsys package com.orgva.browser | grep -E "versionName|LEANBACK|category" > "$OUT/package.txt" 2>&1
echo done
