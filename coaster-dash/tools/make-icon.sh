#!/bin/sh
# Redraws the app icon and launch logo after a change to the cart, tile or logo pictures.
set -e
cd "$(dirname "$0")/.."
build=$(mktemp -d)
swiftc -parse-as-library CoasterDash/Core/*.swift CoasterDash/Art/*.swift tools/make-icon.swift -o "$build/make-icon"
"$build/make-icon" CoasterDash/Assets.xcassets/AppIcon.appiconset/AppIcon.png CoasterDash/Assets.xcassets/LaunchLogo.imageset
