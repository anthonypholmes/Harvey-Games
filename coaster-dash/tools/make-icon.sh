#!/bin/sh
# Redraws the app icon after a change to the cart or tile pictures.
set -e
cd "$(dirname "$0")/.."
build=$(mktemp -d)
swiftc -parse-as-library CoasterDash/Core/Tile.swift CoasterDash/Core/Level.swift CoasterDash/Art/*.swift tools/make-icon.swift -o "$build/make-icon"
"$build/make-icon" CoasterDash/Assets.xcassets/AppIcon.appiconset/AppIcon.png
