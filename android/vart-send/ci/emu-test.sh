#!/bin/bash
# Проверка установки APK из VArt Send: ставит Send, кладёт тестовый APK в Загрузки и просит Send его установить.
OUT="$1"; mkdir -p "$OUT"
shot(){ sleep "${2:-3}"; adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
tap_text(){ adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
  b=$(grep -oE "text=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" "$OUT/ui.xml" | head -1 | grep -oE "\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]")
  [ -z "$b" ] && { echo "no button $1"; return 1; }
  set -- $(echo "$b" | tr '[],' '   '); adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); echo "tapped $b"; }
adb shell settings put global window_animation_scale 0
adb install -r -g send-test.apk || { echo INSTALL SEND FAILED; exit 0; }
adb shell am start -W -n com.orgva.send/.MainActivity
shot 01-send 15
adb push browser-test.apk /sdcard/Download/b.apk
adb shell appops set com.orgva.send REQUEST_INSTALL_PACKAGES allow
adb shell am start -n com.orgva.send/.MainActivity --es test_install /sdcard/Download/b.apk
shot 02-confirm 8
tap_text "Install|INSTALL|Установить|УСТАНОВИТЬ|Update|UPDATE"
shot 03-after-install 12
adb shell pm list packages | grep -E "orgva" > "$OUT/packages.txt"
# пустой файл: должна быть понятная ошибка, а не «не удалось обработать пакет»
adb shell "printf '' > /sdcard/Download/empty.apk"
adb shell am start -n com.orgva.send/.MainActivity --es test_install /sdcard/Download/empty.apk
shot 04-empty 4
adb logcat -d -s AndroidRuntime:E PackageInstaller:I InstallReceiver:I > "$OUT/logcat.txt" 2>&1
cat "$OUT/packages.txt"
