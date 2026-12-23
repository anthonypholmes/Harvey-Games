import Foundation

/// The five tracks he can pick. The first two start out as the built-in levels.
enum Slot: String, CaseIterable, Identifiable {
    case starterCoaster, gravityTrick, track1, track2, track3

    var id: String { rawValue }

    var name: String {
        switch self {
        case .starterCoaster: return "Starter Coaster"
        case .gravityTrick: return "Gravity Trick"
        case .track1: return "My Track 1"
        case .track2: return "My Track 2"
        case .track3: return "My Track 3"
        }
    }

    var isStarter: Bool { self == .starterCoaster || self == .gravityTrick }

    /// What "start again" goes back to.
    var original: Level {
        switch self {
        case .starterCoaster: return StarterLevels.starterCoaster
        case .gravityTrick: return StarterLevels.gravityTrick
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
