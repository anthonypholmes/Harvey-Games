import SwiftUI

/// What the buttons and the track share.
@MainActor
final class GameModel: ObservableObject {
    enum Mode { case build, ride }
    struct Result: Equatable { let stars, total: Int }

    @Published private(set) var mode = Mode.build
    @Published var tool = Tile.block
    @Published private(set) var slot: Slot
    @Published private(set) var themeID: ThemeID
    @Published private(set) var starsCollected = 0
    @Published private(set) var starTotal = 0
    @Published private(set) var result: Result?
    @Published var choosingTrack = false
    @Published private(set) var saveFailed = false
    @Published var muted: Bool {
        didSet {
            sound.muted = muted
            settings.set(muted, forKey: "muted")
        }
    }

    private(set) var level: Level
    let sound = SoundEngine()
    let scene = GameScene(size: CGSize(width: 1194, height: 834))
    private let store: LevelStore
    private let settings: UserDefaults
    private var unsaved = false

    init(store: LevelStore = LevelStore(), settings: UserDefaults = .standard) {
        self.store = store
        self.settings = settings
        let slot = settings.string(forKey: "slot").flatMap(Slot.init) ?? .starterCoaster
        let level = store.load(slot)
        self.slot = slot
        self.level = level
        themeID = level.theme
        starTotal = level.starCount
        muted = settings.bool(forKey: "muted")
        sound.muted = muted
        scene.model = self
        scene.show(level, resetCamera: true)
    }

    var theme: Theme { .of(themeID) }

    // MARK: Buttons

    func play() {
        guard mode == .build else { return }
        scene.endStroke()
        save()
        result = nil
        starsCollected = 0
        mode = .ride
        sound.play(.tap)
        scene.startRide()
    }

    func edit() {
        guard mode == .ride else { return }
        result = nil
        mode = .build
        sound.play(.tap)
        scene.startBuilding()
    }

    func replay() {
        result = nil
        starsCollected = 0
        sound.play(.tap)
        scene.startRide()
    }

    func nextTheme() {
        let all = ThemeID.allCases
        themeID = all[(all.firstIndex(of: themeID)! + 1) % all.count]
        level.theme = themeID
        unsaved = true
        save()
        sound.play(.checkpoint)
        scene.show(level, resetCamera: false)
    }

    func choose(_ newSlot: Slot) {
        choosingTrack = false
        guard newSlot != slot else { return }
        save()
        slot = newSlot
        settings.set(newSlot.rawValue, forKey: "slot")
        load(store.load(newSlot))
    }

    /// Clears one of his own tracks, or puts a starter track back how it was.
    func startAgain() {
        load(slot.original)
        unsaved = true
        save()
        sound.play(.erase)
    }

    /// For the little pictures in the track picker.
    func preview(_ slot: Slot) -> Level { slot == self.slot ? level : store.load(slot) }

    private func load(_ newLevel: Level) {
        level = newLevel
        themeID = newLevel.theme
        starTotal = newLevel.starCount
        scene.show(newLevel, resetCamera: true)
    }

    // MARK: From the track

    func paint(_ tile: Tile, _ column: Int, _ row: Int) -> Bool {
        guard level.paint(tile, column, row) else { return false }
        unsaved = true
        return true
    }

    /// Undoes a stroke that turned out to be a two-finger scroll.
    func putBack(_ old: Level) { level = old }

    func strokeEnded() {
        starTotal = level.starCount
        save()
    }

    func rideCollected(_ stars: Int) { starsCollected = stars }

    func rideFinished(stars: Int) { result = Result(stars: stars, total: starTotal) }

    func save() {
        guard unsaved else { return }
        do {
            try store.save(level, to: slot)
            unsaved = false
            saveFailed = false
        } catch {
            saveFailed = true
        }
    }
}
