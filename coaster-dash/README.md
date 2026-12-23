# Coaster Dash

An iPad game: build a roller coaster out of big tiles, press PLAY, and tap to jump. It is a native Swift app (SwiftUI and SpriteKit), separate from the Meadow Clubhouse app. No ads, no accounts, no internet, and nothing leaves the iPad.

## Run it

1. Open `coaster-dash/CoasterDash.xcodeproj` in Xcode.
2. Pick an iPad, or an iPad simulator, at the top and press ▶.

It needs iPadOS 16 or newer and plays in landscape.

## Send it to TestFlight

Do this part once:

1. In Xcode, press ▶ with your real iPad picked. This also registers the app's ID, `uk.co.holmeshouse.coasterdash`, with your Apple team.
2. In [App Store Connect](https://appstoreconnect.apple.com/apps), choose **+ → New App**: iPadOS (iOS), that bundle ID, a name, and any SKU such as `coasterdash`.

Then for every build:

1. Pick **Any iOS Device (arm64)** at the top, then **Product → Archive**.
2. In the window that opens, choose **Distribute App → TestFlight Internal Only** (or **App Store Connect** to share it outside your team).
3. When App Store Connect has finished processing it, add testers under the app's **TestFlight** tab.

Each upload needs a higher build number: **CoasterDash target → General → Build**.

## Where things are

| Folder | What it does |
| --- | --- |
| `CoasterDash/Core` | The grid, the ride rules, the two starter tracks and saving. No drawing. |
| `CoasterDash/Art` | Every picture and colour, drawn in code. |
| `CoasterDash/Scene` | The moving game: track, cart, camera, painting, confetti. |
| `CoasterDash/UI` | Buttons, toolbar, track picker and the "You did it!" panel. |
| `CoasterDash/SoundEngine.swift` | Every sound, made in code. |

To change how it feels, edit the numbers at the top of `Core/Ride.swift` (speed, jump height, how forgiving taps are), then run the tests with ⌘U. They play both starter tracks in every possible way and fail if either can't be finished, a star can't be reached, or a jump needs a tap that is too exact.

`tools/make-icon.sh` redraws the app icon.

## Rules worth knowing

- **Station:** the first four columns can't be edited, so a ride never starts with a crash.
- **Flags:** Finish and Save work at any height, so a big bounce can't miss them. The end of the track counts as a finish too.
- **Save flags:** he comes back where he next landed after the flag, with the same gravity and stars. Three very quick crashes in a row send him back to the start, so he can't get stuck.
- **Tiles in the floor:** a jump pad, boost or slime painted into the ground works from there and doesn't leave a hole.
- **Slots:** three tracks of his own, plus the two starters. Starters can be edited and put back.
- **Ramps** are not in this version. Tile number 2 is kept free for them.
