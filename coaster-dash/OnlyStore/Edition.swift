import Foundation

/// The App Store version: free to start with, and one purchase that opens everything.
/// This folder is only in the Store build. Everything likely to change is in this file.
enum Edition {
    static let isStore = true
    /// Said aloud by VoiceOver. The name under the icon is INFOPLIST_KEY_CFBundleDisplayName in the target's build
    /// settings, and the picture of it is in `Logo.swift` here.
    static let name = "Coaster Capers"
    /// The whoopee cushion surprise. Without it, that surprise is a silly horn. Apple may ask for a higher age rating with it.
    static let parps = false

    static let privacyPolicy = URL(string: "https://holmeshouse.co.uk/coaster-privacy.html")!

    /// Has to match the in-app purchase in App Store Connect. The price is set there too, never here.
    static let everythingID = "uk.co.holmeshouse.coaster.everything"

    // MARK: What is free

    static let freeTracks: Set<Slot> = [.starterCoaster, .happyHills, .gravityTrick]
    /// How many tracks of their own someone can have.
    static let freeOwnTracks = 2
    /// Everything in the Track box, and one or two things from the others to try.
    static let freePieces = Set(Tile.toolbar).union([.loop, .melon, .present])
    /// 0 is the look's own ground, and 1 to 8 are the plain colours.
    static let freeMaterials = Set(0...8)
    /// Tree, flower, bush, fence and cloud.
    static let freeDecorations: Set<Int> = [1, 4, 6, 13, 15]
    static let freeLooks: Set<ThemeID> = [.park, .neon]
}
