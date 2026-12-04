#!/bin/sh
# Makes the 6 App Store screenshots from tools/screenshots.html. Needs Google Chrome on the Mac.
# Run from the project folder:
#   sh tools/make-screenshots.sh            iPad 13-inch, 2064 x 2752, in docs/screenshots/
#   sh tools/make-screenshots.sh iphone     iPhone 6.9-inch, 1320 x 2868, in docs/screenshots/iphone/
#   sh tools/make-screenshots.sh iphone63   iPhone 6.3-inch, 1206 x 2622, in docs/screenshots/iphone-6.3/
#   sh tools/make-screenshots.sh all        all three sets
#   sh tools/make-screenshots.sh sheet      the overview pictures: docs/screenshots/contact-sheet.png and thumbnails.png
#   sh tools/make-screenshots.sh unlock     the in-app purchase's review picture (docs/screenshots/iap-unlock.png)
# The game screens in them are captures made first by:  node tools/store-captures.mjs  (and --ipad)
# Run that again after any change to how the game looks. The App Store refuses see-through pictures, so each is flattened.
set -e
cd "$(dirname "$0")/.."
if [ "$1" = "all" ]; then sh "$0" iphone; sh "$0" iphone63; sh "$0"; exit 0; fi
PORT=8799
OUT="docs/screenshots"
TMP="$(mktemp -d)"
mkdir -p "$OUT"
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 2
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
if [ "$1" = "unlock" ]; then
  # The picture App Store Connect asks for with the in-app purchase: the "Unlock the full game" screen.
  "$CHROME" --headless --disable-gpu --hide-scrollbars --mute-audio \
    --user-data-dir="$TMP/profile" --force-device-scale-factor=2 --window-size=1032,1376 --virtual-time-budget=15000 \
    --screenshot="$TMP/shot.png" "http://127.0.0.1:$PORT/tools/unlock-shot.html" >/dev/null 2>&1
  sips -s format bmp "$TMP/shot.png" --out "$TMP/shot.bmp" >/dev/null
  sips -s format png "$TMP/shot.bmp" --out "$OUT/iap-unlock.png" >/dev/null
  echo "$OUT/iap-unlock.png  $(sips -g pixelWidth -g pixelHeight "$OUT/iap-unlock.png" | awk '/pixel/{printf "%s ", $2}')"
  exit 0
fi
if [ "$1" = "sheet" ]; then
  for V in sheet:2200,1360:contact-sheet thumbs:440,440:thumbnails; do
    VIEW="${V%%:*}"; REST="${V#*:}"; WIN="${REST%%:*}"; FILE="${REST#*:}"
    "$CHROME" --headless --disable-gpu --hide-scrollbars --user-data-dir="$TMP/profile" --force-device-scale-factor=2 --window-size=$WIN \
      --virtual-time-budget=5000 --screenshot="$OUT/$FILE.png" "http://127.0.0.1:$PORT/tools/screenshots-sheet.html?view=$VIEW" >/dev/null 2>&1
    echo "$OUT/$FILE.png"
  done
  exit 0
fi
SIZE="--force-device-scale-factor=2 --window-size=1032,1376"
QUERY="size=ipad"
if [ "$1" = "iphone" ]; then
  SIZE="--force-device-scale-factor=3 --window-size=440,956"; QUERY="size=phone"; OUT="docs/screenshots/iphone"
fi
if [ "$1" = "iphone63" ]; then
  SIZE="--force-device-scale-factor=3 --window-size=402,874"; QUERY="size=phone63"; OUT="docs/screenshots/iphone-6.3"
fi
mkdir -p "$OUT"
i=1
for NAME in clubhouse help maths words rewards unlock; do
  "$CHROME" --headless --disable-gpu --hide-scrollbars --mute-audio \
    --user-data-dir="$TMP/profile" $SIZE --virtual-time-budget=15000 \
    --screenshot="$TMP/shot.png" "http://127.0.0.1:$PORT/tools/screenshots.html?shot=$i&$QUERY" >/dev/null 2>&1
  sips -s format bmp "$TMP/shot.png" --out "$TMP/shot.bmp" >/dev/null
  sips -s format png "$TMP/shot.bmp" --out "$OUT/$i-$NAME.png" >/dev/null
  echo "$OUT/$i-$NAME.png  $(sips -g pixelWidth -g pixelHeight "$OUT/$i-$NAME.png" | awk '/pixel/{printf "%s ", $2}')"
  i=$((i + 1))
done
