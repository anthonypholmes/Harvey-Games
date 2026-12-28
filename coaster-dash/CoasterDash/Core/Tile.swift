/// Everything that can sit in one square of the grid.
/// The numbers are what gets saved, so never renumber them.
enum Tile: Int, CaseIterable {
    case air = 0
    case block = 1
    /// Ramps climb away from, or drop towards, whatever they are attached to.
    case rampUp = 2
    case spikes = 3
    case jumpPad = 4
    case boost = 5
    case slime = 6
    case portal = 7
    case star = 8
    case finish = 9
    case checkpoint = 10
    case rampDown = 11
    case loop = 12
    /// One square of tunnel, two high. Any number in a row join up. Portals took its place in the toolbar, but
    /// tracks that already have tunnels keep them.
    case tunnel = 13
    /// A platform that goes up and down while he rides.
    case lift = 14
    case cannon = 15
    // Surprises. They never change the ride, only how silly it looks and sounds.
    case present = 16
    case giant = 17
    case tiny = 18
    case whoopee = 19
    case disco = 20
    case ducks = 21
    case bubbles = 22
    case rocketShow = 23
    case melon = 24
    case dino = 25
    // Teleport portals, two of each colour: into one and out of the other.
    case warpOrange = 26
    case warpBlue = 27
    case warpGreen = 28
    case warpPink = 29
    case warpYellow = 30
    case warpRed = 31
    /// Turns him into a bird, until he hops off or crashes.
    case bird = 32

    /// The toolbar, in order. The eraser is `air`.
    static let toolbar: [Tile] = [.block, .rampUp, .rampDown, .spikes, .jumpPad, .boost, .slime, .portal, .star, .checkpoint, .finish, .air]
    static let surprises: [Tile] = [.melon, .dino, .present, .giant, .tiny, .whoopee, .disco, .ducks, .bubbles, .rocketShow]
    static let stunts: [Tile] = [.bird, .loop, .warpOrange, .lift, .cannon]
    static let warps: [Tile] = [.warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed]

    var name: String {
        switch self {
        case .air: return "Eraser"
        case .block: return "Block"
        case .rampUp: return "Up"
        case .rampDown: return "Down"
        case .spikes: return "Spikes"
        case .jumpPad: return "Jump"
        case .boost: return "Boost"
        case .slime: return "Slime"
        case .portal: return "Flip"
        case .star: return "Star"
        case .finish: return "Finish"
        case .checkpoint: return "Save"
        case .loop: return "Loop"
        case .tunnel: return "Tunnel"
        case .lift: return "Lift"
        case .cannon: return "Cannon"
        case .present: return "Present"
        case .giant: return "Giant"
        case .tiny: return "Tiny"
        case .whoopee: return Edition.parps ? "Parp" : "Honk"
        case .disco: return "Disco"
        case .ducks: return "Ducks"
        case .bubbles: return "Bubbles"
        case .rocketShow: return "Fireworks"
        case .melon: return "Melon"
        case .dino: return "Dino"
        case .warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed: return "Portal"
        case .bird: return "Bird"
        }
    }

    var isSurprise: Bool { rawValue >= Tile.present.rawValue && rawValue <= Tile.dino.rawValue }

    var isWarp: Bool { Self.warps.contains(self) }

    /// Pieces with a picture bigger than one square.
    var isBig: Bool { self == .loop || self == .tunnel || self == .cannon || isWarp }

    var isRamp: Bool { self == .rampUp || self == .rampDown }

    /// Tiles that still work when they are painted into the floor instead of on top of it.
    var canSink: Bool { [.jumpPad, .boost, .slime, .loop, .cannon, .bird].contains(self) || isSurprise || isWarp }
}
