#!/bin/bash
# Проверка VArt Files в эмуляторе: доступ к файлам, папки, копирование, ZIP, корзина, поиск, просмотр,
# APK, доступ по Wi‑Fi, выбор файла для другого приложения. Скриншоты — в $OUT.
OUT="$1"; TV="$2"; mkdir -p "$OUT"
P=com.orgva.files
A=$P/.MainActivity
R=/storage/emulated/0/VF-Test
log(){ echo "== $*"; }
shot(){ sleep "${2:-2}"; timeout 20 adb exec-out screencap -p > "$OUT/$1.png"; echo "shot $1"; }
key(){ for k in "$@"; do timeout 10 adb shell input keyevent "$k"; sleep 0.5; done; }
js(){ printf '%s' "$1" > /tmp/vf-cmd.js; timeout 20 adb push /tmp/vf-cmd.js /sdcard/vf-cmd.js >/dev/null 2>&1; timeout 30 adb shell am start -n $A --es jsfile /sdcard/vf-cmd.js >/dev/null 2>&1; sleep "${2:-2}"; }
state(){ js "JSON.stringify(VF.state())" 2; timeout 10 adb logcat -d -s VArtF:I | grep "test js result" | tail -1; }
tap_text(){ timeout 30 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; timeout 10 adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
  b=$(grep -oE "text=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]\"" "$OUT/ui.xml" | head -1 | grep -oE "\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]")
  [ -z "$b" ] && { echo "no button $1"; return 1; }
  set -- $(echo "$b" | tr '[],' '   '); timeout 10 adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); echo "tapped"; }
lsd(){ timeout 15 adb shell ls -la "$1" 2>&1 | head -30; }
anr(){ timeout 10 adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; tap_text "Wait|WAIT|Ждать|ЖДАТЬ" >/dev/null 2>&1 && echo "closed a not-responding dialog"; }

adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global vartfiles_test 1
adb shell settings put global verifier_verify_adb_installs 0
adb shell settings put global package_verifier_enable 0
adb logcat -c

log "test files"
python3 android/vart-files/ci/make-test-files.py /tmp/vft
command -v ffmpeg >/dev/null && timeout 60 ffmpeg -loglevel error -y -f lavfi -i testsrc=duration=6:size=640x360:rate=25 -f lavfi -i sine=frequency=440:duration=6 -pix_fmt yuv420p -c:v libx264 -c:a aac -shortest /tmp/vft/clip.mp4 </dev/null && echo "video made"
for i in $(seq 1 30); do timeout 10 adb shell ls /sdcard/Download >/dev/null 2>&1 && break; sleep 3; done
sleep 10
for i in 1 2 3; do
  timeout 60 adb shell mkdir -p $R
  timeout 120 adb push /tmp/vft/. $R/ >/dev/null 2>&1 && timeout 30 adb push app-test.apk /sdcard/Download/VArt-Files-test.apk >/dev/null 2>&1 && { echo pushed; break; }
  echo "push retry $i"; sleep 10
done
lsd $R

log "install"
for i in $(seq 1 40); do [ "$(timeout 10 adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ] && timeout 10 adb shell pm path android >/dev/null 2>&1 && break; sleep 3; done
ok=0
for i in 1 2 3; do timeout 150 adb install -r app-test.apk && { ok=1; break; }; echo "install retry $i"; anr; timeout 20 adb exec-out screencap -p > "$OUT/00-install-$i.png"; sleep 5; done
[ $ok = 1 ] || { echo INSTALL FAILED; exit 0; }
echo "all-files screen:"; timeout 15 adb shell cmd package query-activities --brief -a android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION -d package:$P 2>&1 | tail -3
echo "unknown sources screen:"; timeout 15 adb shell cmd package query-activities --brief -a android.settings.MANAGE_UNKNOWN_APP_SOURCES -d package:$P 2>&1 | tail -3

log "first start: permission screen"
timeout 60 adb shell am start -W -n $A >/dev/null
sleep 6; anr
timeout 30 adb shell am start -n $A >/dev/null; sleep 2
shot 01-perm 1
key DPAD_CENTER
shot 02-perm-dialog 3
focus=$(timeout 10 adb shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus); echo "focus after button: $focus"
if echo "$focus" | grep -qiE "AllFiles|ManageExternal|ManageApp|settings"; then
  echo "All files access screen opened"
  if [ "$TV" = "true" ]; then key DPAD_CENTER; else tap_text "Allow access to manage all files|Разрешить доступ к управлению всеми файлами" || key DPAD_CENTER; fi
  shot 02a-allfiles 2
  echo "appops after switch:"; timeout 10 adb shell appops get $P MANAGE_EXTERNAL_STORAGE
  key BACK; sleep 3
  echo "after back:"; timeout 10 adb shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus
else
  # нет экрана «Все файлы»: обычное окно Android — ОК на «Разрешить»
  for i in 1 2 3 4; do timeout 10 adb shell dumpsys window 2>/dev/null | grep -m1 mCurrentFocus | grep -qi permission || break; if [ "$TV" = "true" ]; then key DPAD_CENTER; else tap_text "Allow|ALLOW|Разрешить|РАЗРЕШИТЬ|While using the app" || key DPAD_CENTER; fi; sleep 3; done
  timeout 10 adb shell dumpsys package $P | grep -E "READ_EXTERNAL|WRITE_EXTERNAL|READ_MEDIA" | head -6
fi
shot 02b-after-perm 2
# остальные проверки — с полным доступом
timeout 10 adb shell appops get $P MANAGE_EXTERNAL_STORAGE | grep -q allow || { echo "all-files not on yet, turning on via appops"; timeout 10 adb shell appops set $P MANAGE_EXTERNAL_STORAGE allow; }
timeout 30 adb shell am start -n $A >/dev/null; sleep 2
js "VF.onResume()" 3
shot 03-home 10
state
key DPAD_DOWN DPAD_DOWN DPAD_RIGHT
shot 04-home-focus 1

log "folder"
anr
js "VF.go('dir','$R')" 3
shot 05-dir-grid 2
key DPAD_RIGHT DPAD_DOWN
shot 06-dir-focus 1
anr
timeout 10 adb shell input keyevent --longpress DPAD_CENTER
shot 07-longpress-menu 2
state
key BACK
js "toggleView()" 2
shot 08-dir-list 1
js "toggleView()" 1

log "photos viewer"
js "VF.go('dir','$R/Фото')" 3
shot 09-photos 4
js "VF.open('$R/Фото/photo_1.png')" 3
shot 10-image 2
key DPAD_RIGHT
shot 11-image-next 2
key BACK

log "copy + paste"
js "VF.go('dir','$R/Docs')" 2
js "setClip('copy',[itemByPath('$R/Docs/notes.txt')]); VF.go('dir','$R/Музыка')" 3
shot 12-clipbar 1
js "paste()" 4
shot 13-pasted 1
lsd "$R/Музыка"

log "rename"
anr
js "askRename(itemByPath('$R/Музыка/notes.txt'))" 2
shot 14-rename 1
timeout 10 adb shell input keyevent KEYCODE_MOVE_END
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do timeout 5 adb shell input keyevent KEYCODE_DEL; done
timeout 10 adb shell input text "renamed.txt"
if [ "$TV" = "true" ]; then js "document.querySelector('.layer .btn.yel').click()" 1; else key ENTER; fi
sleep 2
lsd "$R/Музыка"

log "zip + unzip"
js "VF.go('dir','$R')" 2
js "askZip([itemByPath('$R/Docs'), itemByPath('$R/readme.md')])" 2
shot 15-zip-name 1
if [ "$TV" = "true" ]; then key ENTER; sleep 2; shot 15b-zip-keyboard 1; js "document.querySelector('.layer .btn.yel').click()" 1; else key ENTER; fi
sleep 4
lsd $R
js "doUnzip(itemByPath('$R/archive.zip'))" 5
shot 16-unzipped 2
lsd "$R/archive"

log "trash"
js "VF.go('dir','$R')" 2
js "askDelete([itemByPath('$R/readme.md')])" 2
shot 17-delete-dialog 1
key ENTER
sleep 3
lsd $R
timeout 10 adb shell ls -R /storage/emulated/0/.VArtTrash | head -10
js "VF.go('trash')" 3
shot 18-trash 1
js "trashMenu(S.items[0])" 2
shot 19-trash-menu 1
key ENTER
sleep 3
echo "after restore:"; lsd $R | grep readme

log "text, audio, video"
js "VF.open('$R/Docs/notes.txt')" 3
shot 20-text 1
key BACK
js "VF.go('dir','$R/Музыка'); VF.open('$R/Музыка/melody_1.wav')" 4
shot 21-audio 2
key BACK
if timeout 5 adb shell ls $R/clip.mp4 >/dev/null 2>&1; then
  js "VF.go('dir','$R'); VF.open('$R/clip.mp4')" 6
  shot 22-video 2
  key BACK
fi

log "search, storage, apk"
js "VF.go('search',{root:'/storage/emulated/0',q:'photo'})" 6
shot 23-search 1
js "VF.go('search',{root:'/storage/emulated/0',q:'',cat:'img',browse:true})" 6
shot 24-cat-photos 1
js "VF.go('storage')" 8
shot 25-storage 2
js "VF.go('apk')" 6
shot 26-apk 2
js "apkSheet(S.items[0])" 3
shot 27-apk-sheet 1
key BACK

log "wifi access"
js "VF.go('net')" 2
shot 28-net-off 1
key DPAD_CENTER
sleep 3
shot 29-net-on 1
js "S.net && S.net.url" 2
URL=$(timeout 10 adb logcat -d -s VArtF:I | grep "test js result" | tail -1 | grep -oE 'http://[^"]+')
echo "url: $URL"
TOK=$(echo "$URL" | sed -E 's/.*k=//'); PORT=$(echo "$URL" | sed -E 's/.*:([0-9]+)\/.*/\1/')
if [ -n "$TOK" ]; then
  timeout 10 adb forward tcp:18833 tcp:$PORT
  echo "no token: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:18833/api/roots)"
  echo "page: $(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:18833/?k=$TOK")"
  curl -s "http://127.0.0.1:18833/api/list?k=$TOK&p=$R" | head -c 400; echo
  echo "hello from the computer" > /tmp/up.txt
  curl -s -X PUT --data-binary @/tmp/up.txt "http://127.0.0.1:18833/up?k=$TOK&d=/storage/emulated/0/Download&n=up%20test.txt"; echo
  echo "download: $(curl -s "http://127.0.0.1:18833/dl?k=$TOK&p=/storage/emulated/0/Download/up%20test.txt")"
  echo "range: $(curl -s -H 'Range: bytes=0-4' "http://127.0.0.1:18833/dl?k=$TOK&p=/storage/emulated/0/Download/up%20test.txt")"
  echo "escape: $(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:18833/dl?k=$TOK&p=/data/system/packages.xml")"
  sleep 2
  shot 30-net-got 1
fi
key BACK

log "pick mode (other app asks for a file)"
timeout 30 adb shell am start -a android.intent.action.GET_CONTENT -t "'*/*'" -c android.intent.category.OPENABLE -n $P/.PickActivity >/dev/null
shot 31-pick 5
key BACK
sleep 1

log "share into VArt Files"
timeout 30 adb shell am start -n $A -a android.intent.action.SEND -t text/plain --eu android.intent.extra.STREAM "file://$R/Docs/list.json" >/dev/null
shot 32-incoming 3

log "VArt Send inside"
js "receiveHere('$R')" 12
shot 33-send 1
key BACK
sleep 2

log "hebrew + settings"
js "P.lang='he'; saveP(); setLang(); VF.go('home')" 3
shot 34-home-he 2
js "P.lang='auto'; saveP(); setLang(); VF.go('settings')" 3
shot 35-settings 1

log "russian shots for the site"
js "S.clip=null; INFO.incoming=0; A.clearIncoming(); document.getElementById('banner').hidden=true; P.lang='ru'; saveP(); setLang(); VF.go('dir','$R/Фото')" 4
shot 40-ru-photos 2
js "VF.go('home')" 5
shot 41-ru-home 2
key DPAD_DOWN DPAD_DOWN
shot 41b-ru-home-tiles 2
js "VF.go('dir','$R')" 3
shot 42-ru-dir 2
js "P.lang='auto'; saveP(); setLang(); VF.go('home')" 2

log "install apk (updates itself)"
timeout 10 adb shell appops set $P REQUEST_INSTALL_PACKAGES allow
T0=$(timeout 30 adb shell dumpsys package $P | grep -m1 lastUpdateTime)
js "doInstall('/storage/emulated/0/Download/VArt-Files-test.apk')" 6
shot 36-install-confirm 2
tap_text "Update|UPDATE|Install|INSTALL|Обновить|ОБНОВИТЬ|Установить|УСТАНОВИТЬ"
sleep 15
T1=$(timeout 30 adb shell dumpsys package $P | grep -m1 lastUpdateTime)
echo "before: $T0 / after: $T1" | tee "$OUT/apk-update.txt"

timeout 30 adb logcat -d -s VArtF:* AndroidRuntime:E > "$OUT/logcat.txt" 2>&1
echo "--- errors:"; grep -E "console:|FATAL|Exception|op failed" "$OUT/logcat.txt" | head -40
echo done
