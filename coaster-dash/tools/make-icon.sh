#!/bin/sh
# Redraws the app icons and launch logos of both builds after a change to the cart, tile or logo pictures.
set -e
cd "$(dirname "$0")/.."
build=$(mktemp -d)
make() {
    swiftc -parse-as-library CoasterDash/Core/*.swift CoasterDash/Art/*.swift "$1/Edition.swift" "$1/Logo.swift" tools/make-icon.swift -o "$build/$1"
    "$build/$1" "$1/Assets.xcassets/AppIcon.appiconset/AppIcon.png" "$1/Assets.xcassets/LaunchLogo.imageset"
}
make OnlyOriginal & original=$!
make OnlyStore
wait $original
