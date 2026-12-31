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
D=/sdcard/Android/data/com.orgva.send/files
adb shell mkdir -p $D
adb push browser-test.apk $D/b.apk
adb shell appops set com.orgva.send REQUEST_INSTALL_PACKAGES allow
adb shell am start -n com.orgva.send/.MainActivity --es test_install $D/b.apk
shot 02-confirm 6
tap_text "Install|INSTALL|Установить|УСТАНОВИТЬ|Update|UPDATE"
shot 03-after-install 12
adb shell pm list packages | grep -E "orgva" > "$OUT/packages.txt"
# пустой файл: должна быть понятная ошибка, а не «не удалось обработать пакет»
adb shell "printf '' > $D/empty.apk"
adb shell am start -n com.orgva.send/.MainActivity --es test_install $D/empty.apk
shot 04-empty 1
# выбор файла: копия должна прийти странице с настоящим размером
tap_desc(){ adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml "$OUT/ui2.xml" >/dev/null 2>&1
  b=$(grep -oE "content-desc=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" "$OUT/ui2.xml" | head -1 | grep -oE "\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]")
  [ -z "$b" ] && { echo "no desc $1"; return 1; }
  set -- $(echo "$b" | tr '[],' '   '); adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); echo "tapped $b"; }
adb push browser-test.apk /sdcard/Download/vart-test.apk
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/vart-test.apk >/dev/null
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null 2>&1
adb logcat -d -s AndroidRuntime:E VArtSend:I > "$OUT/logcat-install.txt" 2>&1
adb logcat -c
adb shell am start -n com.orgva.send/.MainActivity --ez test_pick true
sleep 5
WH=$(adb shell wm size | grep -oE "[0-9]+x[0-9]+" | tail -1); W=${WH%x*}; H=${WH#*x}
adb shell input tap $((W/2)) $((H/2))
shot 05-picker 5
tap_text "vart-test.apk|vart-test" || { tap_desc "Show roots|Показать корневые папки"; sleep 2; tap_text "Downloads|Загрузки"; sleep 3; shot 05b-downloads 1; tap_text "vart-test.apk|vart-test"; }
shot 06-picked 8
adb logcat -d -s VArtSend:I | grep -E "picked|PICKTEST" > "$OUT/pick.txt"
cat "$OUT/pick.txt"
# установка браузера из файла, который лежит в самом приложении (как после приёма на ТВ)
adb shell am start -n com.orgva.send/.MainActivity --es test_install cache:pick/0/vart-test.apk
shot 07-confirm2 6
tap_text "Install|INSTALL|Установить|УСТАНОВИТЬ|Update|UPDATE"
shot 08-after-install2 12
adb shell pm list packages | grep -E "orgva" > "$OUT/packages2.txt"; cat "$OUT/packages2.txt"
adb logcat -d -s AndroidRuntime:E VArtSend:I > "$OUT/logcat.txt" 2>&1
cat "$OUT/packages.txt"
