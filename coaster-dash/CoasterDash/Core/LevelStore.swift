import Foundation

/// The tracks he can pick: the built-in ones, easiest first, then three of his own.
/// The case names are the file names, so never rename them.
enum Slot: String, CaseIterable, Identifiable {
    case starterCoaster, happyHills, gravityTrick, jungleBounce, moonRocket, neonRush
    case track1, track2, track3

    var id: String { rawValue }

    var name: String {
        switch self {
        case .starterCoaster: return "Starter Coaster"
        case .happyHills: return "Happy Hills"
        case .gravityTrick: return "Gravity Trick"
        case .jungleBounce: return "Jungle Bounce"
        case .moonRocket: return "Moon Rocket"
        case .neonRush: return "Neon Rush"
        case .track1: return "My Track 1"
        case .track2: return "My Track 2"
        case .track3: return "My Track 3"
        }
    }

    static let mine: [Slot] = [.track1, .track2, .track3]
    static let builtIn = allCases.filter { !mine.contains($0) }

    var isStarter: Bool { !Self.mine.contains(self) }

    /// What "start again" goes back to.
    var original: Level {
        switch self {
        case .starterCoaster: return StarterLevels.starterCoaster
        case .happyHills: return StarterLevels.happyHills
        case .gravityTrick: return StarterLevels.gravityTrick
        case .jungleBounce: return StarterLevels.jungleBounce
        case .moonRocket: return StarterLevels.moonRocket
        case .neonRush: return StarterLevels.neonRush
        case .track1: return Level(theme: .park)
        case .track2: return Level(theme: .neon)
        case .track3: return Level(theme: .jungle)
        }
    }
}

/// Keeps each track in its own small file on the iPad.
struct LevelStore {
    let folder: URL

    init(folder: URL = URL.applicationSupportDirectory.appending(path: "Tracks")) {
        self.folder = folder
    }

    private func file(_ slot: Slot) -> URL { folder.appending(path: slot.rawValue + ".json") }

    func load(_ slot: Slot) -> Level {
        guard let data = try? Data(contentsOf: file(slot)) else { return slot.original }
        if let level = try? JSONDecoder().decode(Level.self, from: data) { return level }
        // Keep a file that can't be read, rather than saving over the only copy.
        let spare = folder.appending(path: "\(slot.rawValue)-unreadable-\(UUID().uuidString).json")
        try? FileManager.default.moveItem(at: file(slot), to: spare)
        return slot.original
    }

    func save(_ level: Level, to slot: Slot) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try JSONEncoder().encode(level).write(to: file(slot), options: .atomic)
    }
}
