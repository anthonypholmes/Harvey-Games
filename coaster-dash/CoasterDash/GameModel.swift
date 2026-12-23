import SwiftUI

/// What the buttons and the track share.
@MainActor
final class GameModel: ObservableObject {
    enum Mode { case build, ride }
    enum Tool: Equatable { case tile(Tile), decoration(Int) }
    enum Palette: String, CaseIterable { case track = "Track", stunts = "Stunts", blocks = "Blocks", decorations = "Things", surprises = "Surprises" }
    struct Result: Equatable {
        let stars, total: Int
        /// Stars for the garage from this ride: new ones plus the finishing bonus.
        let earned: Int
        let seconds: Double
        /// His best before this ride, if he has finished this track before.
        let best: Double?
    }

    @Published private(set) var mode = Mode.build
    @Published private(set) var tool = Tool.tile(.block)
    @Published var palette = Palette.track
    /// What blocks and ramps are made of from now on.
    @Published private(set) var material = 0
    @Published private(set) var past: [Level] = []
    @Published private(set) var future: [Level] = []
    @Published private(set) var zoomedOut = false
    @Published private(set) var slot: Slot
    @Published private(set) var themeID: ThemeID
    @Published private(set) var starsCollected = 0
    @Published private(set) var starTotal = 0
    @Published private(set) var result: Result?
    @Published var choosingTrack = false
    @Published private(set) var garage: Garage
    @Published private(set) var inGarage = false
    /// Making his own sounds, and which one he is looking at.
    @Published private(set) var inStudio = false
    @Published private(set) var studioSound = Sound.crash
    /// The cart he is painting, if he is.
    @Published private(set) var paintingCart: String?
    /// Something he hasn't bought yet, tried on in the garage.
    @Published private(set) var tryingOn: (any GarageItem)?
    @Published private(set) var saveFailed = false
    @Published var muted: Bool {
        didSet {
            sound.muted = muted
            settings.set(muted, forKey: "muted")
            playMusic()
        }
    }

    /// Turns off just the music. `muted` turns off everything.
    @Published var musicOff: Bool {
        didSet {
            settings.set(musicOff, forKey: "musicOff")
            playMusic()
        }
    }

    /// His best ride on this track as it is now.
    @Published private(set) var ghost: Ghost?
    @Published private(set) var racing: Bool

    private(set) var level: Level
    let sound = SoundEngine()
    let voice: VoiceRecorder
    let scene = GameScene(size: CGSize(width: 1194, height: 834))
    private let store: LevelStore
    private let settings: UserDefaults
    private var unsaved = false
    private var garageUnsaved = false
    private var newStars = 0

    init(store: LevelStore = LevelStore(), settings: UserDefaults = .standard) {
        self.store = store
        voice = VoiceRecorder(folder: store.folder, sound: sound)
        self.settings = settings
        let slot = settings.string(forKey: "slot").flatMap(Slot.init) ?? .starterCoaster
        let level = store.load(slot)
        self.slot = slot
        self.level = level
        garage = store.loadGarage()
        themeID = level.theme
        starTotal = level.starCount
        muted = settings.bool(forKey: "muted")
        musicOff = settings.bool(forKey: "musicOff")
        racing = !settings.bool(forKey: "noGhost")
        sound.muted = muted
        scene.model = self
        scene.show(level, resetCamera: true)
        scene.wear(Outfit(garage))
    }

    var theme: Theme { .of(themeID) }

    /// Starts the tune for this track's look, or stops it. Not in the studio, where it would be in the way.
    func playMusic() { sound.music.play(muted || musicOff || inStudio ? nil : themeID) }

    // MARK: Buttons

    func play() {
        guard mode == .build else { return }
        scene.endStroke()
        save()
        result = nil
        starsCollected = 0
        newStars = 0
        mode = .ride
        ghost = store.loadGhost(slot).flatMap { $0.works(on: level) ? $0 : nil }
        sound.getReady()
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

    func toggleGhost() {
        racing.toggle()
        settings.set(!racing, forKey: "noGhost")
        sound.play(.tap)
        scene.showGhost(racing)
    }

    var paintsBlocks: Bool {
        guard case .tile(let tile) = tool else { return false }
        return tile == .block || tile.isRamp
    }

    func pick(_ tile: Tile) {
        tool = .tile(tile)
        sound.play(.tap)
    }

    func pick(material: Int) {
        self.material = material
        // Stay on ramps if that is what he is painting.
        if case .tile(let tile) = tool, tile.isRamp {} else { tool = .tile(.block) }
        sound.play(.tap)
    }

    func pick(decoration: Int) {
        tool = .decoration(decoration)
        sound.play(.tap)
    }

    func toggleZoom() {
        zoomedOut.toggle()
        scene.zoom(out: zoomedOut)
        sound.play(.tap)
    }

    func undo() { step(back: true) }
    func redo() { step(back: false) }

    private func step(back: Bool) {
        scene.endStroke()
        guard let other = back ? past.popLast() : future.popLast() else { return }
        if back { future.append(level) } else { past.append(level) }
        load(other, resetCamera: false)
        unsaved = true
        save()
        sound.play(back ? .undo : .place)
    }

    private func remember(_ old: Level) {
        past.append(old)
        if past.count > 100 { past.removeFirst() }
        future = []
    }

    func nextTheme() {
        remember(level)
        let all = ThemeID.allCases
        themeID = all[(all.firstIndex(of: themeID)! + 1) % all.count]
        level.theme = themeID
        unsaved = true
        save()
        sound.play(.checkpoint)
        playMusic()
        scene.show(level, resetCamera: false)
    }

    func choose(_ newSlot: Slot) {
        choosingTrack = false
        guard newSlot != slot else { return }
        save()
        slot = newSlot
        settings.set(newSlot.rawValue, forKey: "slot")
        load(store.load(newSlot), resetCamera: true)
        (past, future) = ([], [])
    }

    /// Clears one of his own tracks, or puts a starter track back how it was.
    func startAgain() {
        remember(level)
        load(slot.original, resetCamera: true)
        unsaved = true
        save()
        sound.play(.erase)
    }

    /// For the little pictures in the track picker.
    func preview(_ slot: Slot) -> Level { slot == self.slot ? level : store.load(slot) }

    private func load(_ newLevel: Level, resetCamera: Bool) {
        level = newLevel
        themeID = newLevel.theme
        starTotal = newLevel.starCount
        playMusic()
        scene.show(newLevel, resetCamera: resetCamera)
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

    func openStudio() {
        sound.play(.tap)
        inStudio = true
        playMusic()
    }

    /// Looks at a sound in the studio, and plays it.
    func pick(_ sound: Sound) {
        guard voice.state != .recording, voice.state != .asking else { return }
        voice.cancel()
        studioSound = sound
        self.sound.hear(sound)
    }

    func closeStudio() {
        voice.cancel()
        sound.play(.tap)
        inStudio = false
        playMusic()
    }

    func startPainting() {
        sound.play(.tap)
        paintingCart = outfit.cart.id
    }

    func paint(_ painting: Painting) {
        guard let paintingCart else { return }
        garage.paint(paintingCart, painting)
        garageUnsaved = true
        save()
    }

    func stopPainting() {
        sound.play(.checkpoint)
        paintingCart = nil
        scene.wear(Outfit(garage))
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
        sound.play(.buy)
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
        guard level.paint(tile, column, row, material: material) else { return false }
        unsaved = true
        return true
    }

    func decorate(_ decoration: Int, _ column: Int, _ row: Int) -> Bool {
        guard level.decorate(decoration, column, row) else { return false }
        unsaved = true
        return true
    }

    /// Undoes a stroke that turned out to be a two-finger scroll.
    func putBack(_ old: Level) { level = old }

    func strokeEnded(from old: Level) {
        if old != level { remember(old) }
        starTotal = level.starCount
        save()
    }

    func rideCollected(_ stars: Int) { starsCollected = stars }

    /// Returns true if the star is a new one for the garage.
    func rideFound(_ column: Int, _ row: Int) -> Bool {
        guard garage.find(column, row, on: slot) else { return false }
        newStars += 1
        garageUnsaved = true
        return true
    }

    func rideFinished(_ ride: Ride) {
        let stars = ride.stars.count, squares = Int(ride.x - 1.5)
        let now = Ghost(ride), before = ghost
        if before?.isBeaten(by: now) ?? true {
            ghost = now
            do { try store.save(now, for: slot) } catch { saveFailed = true }
        }
        let bonus = garage.finish(oldStars: stars - newStars, squares: squares)
        garageUnsaved = true
        save()
        result = Result(stars: stars, total: starTotal, earned: newStars + bonus, seconds: now.seconds, best: before?.seconds)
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
