import SwiftUI

/// What the buttons and the track share.
@MainActor
final class GameModel: ObservableObject {
    enum Mode { case build, ride }
    struct Result: Equatable {
        let stars, total: Int
        /// Stars for the garage from this ride: new ones plus the finishing bonus.
        let earned: Int
    }

    @Published private(set) var mode = Mode.build
    @Published var tool = Tile.block
    @Published private(set) var slot: Slot
    @Published private(set) var themeID: ThemeID
    @Published private(set) var starsCollected = 0
    @Published private(set) var starTotal = 0
    @Published private(set) var result: Result?
    @Published var choosingTrack = false
    @Published private(set) var garage: Garage
    @Published private(set) var inGarage = false
    /// Something he hasn't bought yet, tried on in the garage.
    @Published private(set) var tryingOn: (any GarageItem)?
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
    private var garageUnsaved = false
    private var newStars = 0

    init(store: LevelStore = LevelStore(), settings: UserDefaults = .standard) {
        self.store = store
        self.settings = settings
        let slot = settings.string(forKey: "slot").flatMap(Slot.init) ?? .starterCoaster
        let level = store.load(slot)
        self.slot = slot
        self.level = level
        garage = store.loadGarage()
        themeID = level.theme
        starTotal = level.starCount
        muted = settings.bool(forKey: "muted")
        sound.muted = muted
        scene.model = self
        scene.show(level, resetCamera: true)
        scene.wear(Outfit(garage))
    }

    var theme: Theme { .of(themeID) }

    // MARK: Buttons

    func play() {
        guard mode == .build else { return }
        scene.endStroke()
        save()
        result = nil
        starsCollected = 0
        newStars = 0
        mode = .ride
        sound.play(.tap)
        scene.startRide()
    }

    func edit() {
        guard mode == .ride else { return }
        save()
        result = nil
        mode = .build
        sound.play(.tap)
        scene.startBuilding()
    }

    func replay() {
        result = nil
        starsCollected = 0
        newStars = 0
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

    // MARK: Garage

    /// What the cart looks like in the garage, with anything he is trying on.
    var outfit: Outfit {
        var outfit = Outfit(garage)
        if let tryingOn { outfit.put(on: tryingOn) }
        return outfit
    }

    func openGarage() {
        edit()
        sound.play(.tap)
        inGarage = true
    }

    func closeGarage() {
        inGarage = false
        tryingOn = nil
        save()
    }

    /// Puts on something he has, or tries on something he hasn't.
    func pick(_ item: any GarageItem) {
        sound.play(.tap)
        if garage.has(item) { wear(item) } else { tryingOn = item }
    }

    func buy() {
        guard let item = tryingOn, garage.buy(item.key, price: item.price) else { return }
        sound.play(.fanfare)
        wear(item)
    }

    private func wear(_ item: any GarageItem) {
        tryingOn = nil
        garage.wear(item.id, as: type(of: item).kind.rawValue)
        garageUnsaved = true
        save()
        scene.wear(Outfit(garage))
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

    /// Returns true if the star is a new one for the garage.
    func rideFound(_ square: Int) -> Bool {
        guard garage.find(square, on: slot) else { return false }
        newStars += 1
        garageUnsaved = true
        return true
    }

    func rideFinished(stars: Int, squares: Int) {
        let bonus = garage.finish(oldStars: stars - newStars, squares: squares)
        garageUnsaved = true
        save()
        result = Result(stars: stars, total: starTotal, earned: newStars + bonus)
    }

    func save() {
        guard unsaved || garageUnsaved else { return }
        do {
            if unsaved { try store.save(level, to: slot) }
            unsaved = false
            if garageUnsaved { try store.save(garage) }
            garageUnsaved = false
            saveFailed = false
        } catch {
            saveFailed = true
        }
    }
}
