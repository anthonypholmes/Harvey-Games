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

/// Keeps each track, and the garage, in its own small file on the iPad.
struct LevelStore {
    let folder: URL

    init(folder: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Tracks")) {
        self.folder = folder
    }

    func load(_ slot: Slot) -> Level { read(slot.rawValue) ?? slot.original }

    func save(_ level: Level, to slot: Slot) throws { try write(level, slot.rawValue) }

    func loadGarage() -> Garage { read("garage") ?? Garage() }

    func save(_ garage: Garage) throws { try write(garage, "garage") }

    private func file(_ name: String) -> URL { folder.appendingPathComponent(name + ".json") }

    private func read<T: Decodable>(_ name: String) -> T? {
        guard let data = try? Data(contentsOf: file(name)) else { return nil }
        if let value = try? JSONDecoder().decode(T.self, from: data) { return value }
        // Keep a file that can't be read, rather than saving over the only copy.
        try? FileManager.default.moveItem(at: file(name), to: file("\(name)-unreadable-\(UUID().uuidString)"))
        return nil
    }

    private func write<T: Encodable>(_ value: T, _ name: String) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try JSONEncoder().encode(value).write(to: file(name), options: .atomic)
    }
}
