#!/bin/sh
# Redraws the header and search pictures for the App Store page into StorePictures, or into the folder given.
# Add --guides after the folder to see the part that Apple never crops.
set -e
cd "$(dirname "$0")/.."
folder=${1:-StorePictures}
[ $# -gt 0 ] && shift
build=$(mktemp -d)
swiftc -parse-as-library CoasterDash/Core/*.swift CoasterDash/Art/*.swift OnlyStore/Edition.swift OnlyStore/Logo.swift tools/make-banners.swift -o "$build/banners"
"$build/banners" "$folder" "$@"
