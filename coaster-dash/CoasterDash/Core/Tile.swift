/// Everything that can sit in one square of the grid.
/// The numbers are what gets saved, so never renumber them. 2 is kept free for ramps.
enum Tile: Int, CaseIterable {
    case air = 0
    case block = 1
    case spikes = 3
    case jumpPad = 4
    case boost = 5
    case slime = 6
    case portal = 7
    case star = 8
    case finish = 9
    case checkpoint = 10

    /// The toolbar, in order. The eraser is `air`.
    static let toolbar: [Tile] = [.block, .spikes, .jumpPad, .boost, .slime, .portal, .star, .checkpoint, .finish, .air]

    var name: String {
        switch self {
        case .air: return "Eraser"
        case .block: return "Block"
        case .spikes: return "Spikes"
        case .jumpPad: return "Jump"
        case .boost: return "Boost"
        case .slime: return "Slime"
        case .portal: return "Flip"
        case .star: return "Star"
        case .finish: return "Finish"
        case .checkpoint: return "Save"
        }
    }

    /// Tiles that still work when they are painted into the floor instead of on top of it.
    var canSink: Bool { self == .jumpPad || self == .boost || self == .slime }
}
