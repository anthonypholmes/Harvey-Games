# Spike Dash and Coaster Capers

An iPad game: build a roller coaster out of big tiles, press Play, and tap to jump. It is a native Swift app (SwiftUI and SpriteKit), separate from the Meadow Clubhouse app. No ads, no accounts, and nothing he makes leaves the iPad.

One Xcode project makes two separate apps from the same code. Both can be on the same iPad, and neither can see the other's tracks.

| | Original | Store |
| --- | --- | --- |
| Name | Spike Dash | Coaster Capers |
| Scheme in Xcode | Original - Spike Dash | Store - Coaster Capers |
| Bundle ID | `uk.co.holmeshouse.coasterdash` | `uk.co.holmeshouse.coaster` |
| To buy | Nothing. Everything is open. | One purchase opens everything: `uk.co.holmeshouse.coaster.everything` |
| Its own files | `OnlyOriginal` | `OnlyStore` |

It was first called Coaster Dash, so the folders and the Xcode project still are. Never change the Original's bundle ID: it is how the iPad knows the tracks and stars already on it belong to this app. The Store one can be changed until its first upload to App Store Connect, and never after.

## Run it

1. Open `coaster-dash/CoasterDash.xcodeproj` in Xcode.
2. At the top, pick **Original - Spike Dash** or **Store - Coaster Capers**, then an iPad or an iPad simulator, and press ▶.

When the Store one is run from Xcode, it uses the pretend shop in `CoasterDashTests/TryOut.storekit`, so buying costs nothing. **Debug → StoreKit → Manage Transactions** in Xcode takes a purchase back again. The pretend shop doesn't reach every simulator (Xcode 26.3 with the iPadOS 26.3 simulator says the App Store can't be reached), so try buying on a real iPad.

It plays in landscape and is built for iPadOS 15 or newer, though only newer versions have been tried. TestFlight itself needs iPadOS 16 (checked December 2026), so put it on an older iPad straight from Xcode with a cable.

## Send the Store version to Apple

Do this part once:

1. Pick the **Store - Coaster Capers** scheme and press ▶ with a real iPad picked. This also registers the app's ID with your Apple team.
2. In [App Store Connect](https://appstoreconnect.apple.com/apps), choose **+ → New App**: iOS, the bundle ID `uk.co.holmeshouse.coaster`, the name, and any SKU.
3. In the new app, add an in-app purchase: **Non-Consumable**, product ID `uk.co.holmeshouse.coaster.everything`. Set its price there (£3.99) and turn on Family Sharing. The first one has to be sent for review together with a version of the app.

Then for every build:

1. Pick the Store scheme and **Any iOS Device (arm64)** at the top, then **Product → Archive**.
2. In the window that opens, choose **Distribute App → App Store Connect**.

Each upload needs a higher build number: **CoasterDashStore target → General → Build**.

From April 2027 Apple only takes apps made with Xcode 27, which needs a Mac with Apple silicon (checked December 2026). Built that way, iPadOS 27 also ignores `UIRequiresFullScreen`, so the game will have to cope with being resized.

The screenshots for the App Store are in `StorePictures`. `CoasterDashTests/StorePictures.swift` takes them again:

```bash
TEST_RUNNER_STORE_PICTURES=/tmp/pictures xcodebuild test -scheme "Store - Coaster Capers" -destination "platform=iOS Simulator,name=iPad Air 11-inch (M3)" -only-testing:CoasterDashStoreTests/StorePictures
```

## What is free in the Store version

It is all in `OnlyStore/Edition.swift`: the free tracks, pieces, blocks, things and looks, the product ID, the privacy policy address, and whether the whoopee cushion is a cushion or a horn. The price is only in App Store Connect.

- Tapping anything with a padlock opens a board with no price on it. The way on from there is a sum for a grown-up, and only then the price and the buttons to buy or restore.
- **Settings → Grown-Ups** has the same sum in front of it. Behind it are the full game (buying and restoring), the privacy policy, clearing a track and removing recordings.
- Tracks with locked pieces in them still load, ride and save. Any track he has built on stays open even after a refund.
- Stars are never sold, and nothing in the garage or the sound studio is locked.
- `OnlyStore/Till.swift` is the only code that talks to the App Store. It uses Apple's StoreKit and nothing else.

## Where things are

| Folder | What it does |
| --- | --- |
| `CoasterDash/Core` | The grid, the ride rules, the built-in tracks, his stars and saving. No drawing. |
| `CoasterDash/Art` | Every picture and colour, drawn in code. |
| `CoasterDash/Scene` | The moving game: track, cart, camera, painting, confetti. |
| `CoasterDash/UI` | Everything he taps: start screen, track picker, builder, garage, sound studio, settings, pause and finish. |
| `CoasterDash/SoundEngine.swift` | Plays the sounds in `CoasterDash/Sounds`, made with ElevenLabs. |
| `CoasterDash/VoiceRecorder.swift` | Recording his own version of any sound. |

To change how it feels, edit the numbers at the top of `Core/Ride.swift` (speed, jump height, how forgiving taps are), then run the tests with ⌘U. They play every built-in track in every possible way and fail if one can't be finished, a star can't be reached, or a jump needs a tap that is too exact.

`tools/make-banners.sh` redraws the two wide pictures for the top of the App Store page and the search results, also in `StorePictures`. Add `StorePictures --guides` to see the part Apple never crops.

`tools/make-icon.sh` redraws the app icons and the logos on the launch screens. The logos are in `OnlyOriginal/Logo.swift` and `OnlyStore/Logo.swift`, and their letters in `Art/LogoArt.swift`.

`ScreenTests` walks through every screen. Set `TEST_RUNNER_SHOTS` to a folder when running `xcodebuild` and it also saves a picture of each one on four sizes of iPad.

## Add blocks or decorations

Blocks are in `Art/Material.swift` and decorations are in `Art/Decoration.swift`. Add one entry to the end of the list with a new number and it shows up in the toolbar. The numbers are what gets saved in his tracks, so never change or reuse one.

## Add something to the garage

Add one entry to the carts, faces, hats or trails list in `Art/GarageItems.swift`: an id, a name, a price in stars and how to draw it. It shows up in the garage by itself. Never change an id once he might own it.

My Cart 1 to 3 are always free and he paints them himself. A painting is saved as a list of strokes in `garage.json` (`Core/Painting.swift`), and drawn by `CartArt`.

## Rules worth knowing

- **Getting around:** `GameModel.place` says which screen he is on, and every move between screens goes through `go`, which sweeps the spikes across. The sweep (`SpikeWipeView`) uses Core Animation, because the SwiftUI one was sometimes left part of the way across on his iPad. The spikes are really off the screen as soon as they start to leave, so they have nowhere to get stuck. Play leads to a ride, Build to the builder, and a ride started from Play offers the next track at the end.
- **One look:** headings are in Title Case, buttons and sentences are not. Use `Page` for a whole screen, `.board` for anything that opens on top, and `ChunkyStyle` (or `WordButton` and `IconButton`) for buttons. The colours are at the top of `UI/Buttons.swift`. Bigger iPads show everything bigger.
- **Names:** the pencil lets him name his own tracks and painted carts, up to 16 letters. Names are kept in `garage.json`, apart from the tracks, so renaming never touches a track, its best time or his stars. Rubbing the name out brings back "My Track 1".
- **Pause:** holds the ride exactly where it is, then counts down 3, 2, 1. Leaving the app during a ride pauses it.
- **Settings:** music and effects volume. Clearing a track, putting one back and removing his recordings are behind a times-table question for a grown-up. Clearing is only offered while building on that track.
- **How to Play:** four pictures, shown once on a new iPad and never to someone who already has saved tracks. It can be opened again from settings.
- **Surprises:** ten silly things that only change how the ride looks and sounds. On a ride they all look like the same mystery box (except the watermelon, which blows up), so nobody but the builder knows what is coming. Each goes off once a ride.
- **Sound Studio:** the microphone button on the start screen shows every sound in the game as a picture. He can hear each one, record up to three seconds of his own, or go back to the original. Each recording is one file, such as `crash-voice.caf`, kept only on the iPad and left out of backups. The app asks for the microphone the first time he taps record, and without it the game's own sounds play.
- **When the engine stops:** recording, calls and headphones all stop the sound engine. A player that was going then still says it is playing and ignores being told to play, so `SoundEngine.start` stops every player before starting again. `SoundTests` listens to what comes out, but only a real iPad shows what a real recording does.
- **Adding a sound:** put the file (WAV, 44.1 kHz, mono) in `CoasterDash/Sounds`, and add a case to `Sound` in `SoundEngine.swift`. It shows up in the studio by itself. Never rename a case, because his recordings are saved under it.
- **Music:** one tune for each look, listed in `Music.swift`. Each file has half a second of extra music at both ends so that it can go round without a gap, so a new one needs its exact length in frames there too.
- **Portals:** he puts them down one at a time and they pair up by colour, up to six pairs. Going into one brings him out of its partner, still riding to the right. One without a partner is faded and does nothing. One that sends him backwards lets him past after three goes, so he can't go round for ever.
- **Smooth movement:** the ride moves 240 times a second and the screen draws 60 or 120, so everything is drawn part of the way between two ticks. `SmoothTests` fails if movement gets uneven again. Running from Xcode uses the fast (Release) build, and tests use Debug.
- **Stunts:** loops always carry him round and collect the stars on the way, wherever they are. Lifts only ever hold him up, so they can't crash him. Cannons fire by themselves. Tunnels are no longer in the toolbar, but tracks that already have them keep them.
- **Bird:** riding into one turns him into a bird. Holding anywhere goes up, letting go glides down, and the Hop off button drops him back into his cart. He stays a bird until he hops off, crashes or finishes, and a Save flag brings him back as one. Walls, spikes and gaps still count. The numbers are `flyUp`, `glideDown` and `flyPull` in `Core/Ride.swift`. His best rides on tracks with a bird also remember when he let go.
- **Blocks and decorations:** only for looks. Every block rides the same, and the cart passes in front of decorations. All of them are free; stars only buy things in the garage.
- **Size:** tracks are 240 squares long and 24 tall. Tracks saved when it was 120 by 12 still load. It can grow again but must never shrink.
- **Station:** the first four columns can't be edited, so a ride never starts with a crash.
- **Flags:** Finish and Save work at any height, so a big bounce can't miss them. The end of the track counts as a finish too.
- **Save flags:** he comes back where he next landed after the flag, with the same gravity and stars. Three very quick crashes in a row send him back to the start, so he can't get stuck.
- **Tiles in the floor:** a jump pad, boost or slime painted into the ground works from there and doesn't leave a hole.
- **Ramps:** paint Up and Down corner to corner to make a hill. They work with or without blocks underneath, and upside down on a ceiling. Rolling off the top of a ramp into thin air throws the cart, further with a boost. The tall end of a ramp is a wall.
- **Tracks:** seven built in, easiest first (Starter Coaster, Happy Hills, Gravity Trick, Jungle Bounce, Moon Rocket, Neon Rush, and Stunt Show for the stunts), and twelve of his own. Built-in tracks can be edited and put back.
- **Racing himself:** his fastest finish on each track is saved as `<track>-ghost.json` and rides along as a see-through cart marked BEST. Changing the track starts a new race; changing only its looks doesn't.
- **Stars for the garage:** he starts with 10. Every star on a built-in track pays 1 the first time he touches it, even if he then crashes. Finishing any full-length track pays 3, plus up to 3 for stars that weren't new; a track shorter than 30 squares pays nothing. Stars he paints himself only count towards that bonus.
