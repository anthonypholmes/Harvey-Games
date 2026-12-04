#!/bin/sh
# Makes the two App Store pictures from tools/store-art.html (needs Google Chrome on the Mac):
#   docs/screenshots/store-header.png  3840 x 1646  the product page header
#   docs/screenshots/store-search.png  3840 x 2560  the search results picture
# Run from the project folder:  sh tools/make-store-art.sh
# The storybook version (to A/B test against these), from tools/store-art-storybook.html:
#   sh tools/make-store-art.sh storybook   docs/screenshots/store-header-storybook.png and store-search-storybook.png
# The App Store refuses see-through pictures, so each is flattened at the end.
set -e
cd "$(dirname "$0")/.."
OUT="docs/screenshots"
TMP="$(mktemp -d)"
if [ "$1" = "storybook" ]; then
  # this page borrows the game's drawings from the Clubhouse page, so it needs a web server, not a file
  PORT=8796
  python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT
  sleep 2
  for ART in header:823 search:1280; do
    NAME="${ART%%:*}"; H="${ART##*:}"
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars --mute-audio \
      --user-data-dir="$TMP/profile" --force-device-scale-factor=2 --window-size=1920,$H --virtual-time-budget=15000 \
      --screenshot="$TMP/$NAME.png" "http://127.0.0.1:$PORT/tools/store-art-storybook.html?art=$NAME" >/dev/null 2>&1
    sips -s format bmp "$TMP/$NAME.png" --out "$TMP/$NAME.bmp" >/dev/null
    sips -s format png "$TMP/$NAME.bmp" --out "$OUT/store-$NAME-storybook.png" >/dev/null
    echo "$OUT/store-$NAME-storybook.png  $(sips -g pixelWidth -g pixelHeight -g hasAlpha "$OUT/store-$NAME-storybook.png" | awk '/pixel|Alpha/{printf "%s ", $2}')"
  done
  exit 0
fi
for ART in header:823 search:1280; do
  NAME="${ART%%:*}"; H="${ART##*:}"
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --hide-scrollbars \
    --user-data-dir="$TMP/profile" --force-device-scale-factor=2 --window-size=1920,$H --virtual-time-budget=5000 \
    --allow-file-access-from-files --screenshot="$TMP/$NAME.png" "file://$PWD/tools/store-art.html?art=$NAME" >/dev/null 2>&1
  sips -s format bmp "$TMP/$NAME.png" --out "$TMP/$NAME.bmp" >/dev/null
  sips -s format png "$TMP/$NAME.bmp" --out "$OUT/store-$NAME.png" >/dev/null
  echo "$OUT/store-$NAME.png  $(sips -g pixelWidth -g pixelHeight -g hasAlpha "$OUT/store-$NAME.png" | awk '/pixel|Alpha/{printf "%s ", $2}')"
done
