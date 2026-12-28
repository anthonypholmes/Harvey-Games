import Combine
import SwiftUI

/// What the buttons and the track share.
@MainActor
final class GameModel: ObservableObject {
    enum Mode { case build, ride }
    /// Which screen he is on. `game` is the track, building or riding.
    enum Place { case home, tracks, game, garage, studio }
    struct Naming: Equatable {
        let key: String, standard: String, now: String
    }
    /// One track in the picker.
    struct Card: Identifiable {
        let slot: Slot
        let theme: ThemeID
        let used: Bool
        let best: Double?
        var picture: CGImage?
        var id: Slot { slot }
    }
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

    /// Something for a grown-up, open on top. Only in the Store build.
    enum Desk: Equatable { case locked, menu, microphone }

    @Published private(set) var place = Place.home
    /// Nothing is locked. Always true in the Original build.
    @Published private(set) var everything: Bool
    @Published private(set) var desk: Desk?
    /// Spikes are sweeping across to the next screen.
    @Published private(set) var wiping = false
    /// What he is picking a track for.
    @Published private(set) var errand = Mode.ride
    @Published private(set) var cards: [Card] = []
    @Published private(set) var paused = false
    @Published private(set) var countdown: Int?
    @Published private(set) var inSettings = false
    @Published private(set) var inGuide = false
    /// What he is typing a new name for.
    @Published private(set) var naming: Naming?
    /// He came to ride, not to try out something he is building.
    @Published private(set) var rodeFromTracks = false
    /// The start screen has made its entrance.
    var opened = false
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
    /// He is a bird at the moment.
    @Published private(set) var flying = false
    /// Until he has flown once, a sign says how.
    @Published private(set) var canFly: Bool
    @Published private(set) var garage: Garage
    /// The sound he is looking at in the studio.
    @Published private(set) var studioSound = Sound.crash
    /// The cart he is painting, if he is.
    @Published private(set) var paintingCart: String?
    /// Something he hasn't bought yet, tried on in the garage.
    @Published private(set) var tryingOn: (any GarageItem)?
    @Published private(set) var saveFailed = false
    /// 0 to 1.
    @Published var effectsVolume: Double {
        didSet {
            sound.volume = effectsVolume
            settings.set(effectsVolume, forKey: "effectsVolume")
        }
    }
    @Published var musicVolume: Double {
        didSet {
            sound.music.volume = musicVolume
            settings.set(musicVolume, forKey: "musicVolume")
            if (musicVolume == 0) != (oldValue == 0) { playMusic() }
        }
    }

    /// His best ride on this track as it is now.
    @Published private(set) var ghost: Ghost?
    @Published private(set) var racing: Bool

    private(set) var level: Level
    let sound = SoundEngine()
    let voice: VoiceRecorder
    let scene = GameScene(size: CGSize(width: 1194, height: 834))
    let titleScene = TitleScene(size: CGSize(width: 1194, height: 834))
    #if STORE
    let shop: Shop
    private var watching: AnyCancellable?
    #endif
    private let store: LevelStore
    private let settings: UserDefaults
    private var unsaved = false
    private var garageUnsaved = false
    private var newStars = 0

    /// `everything` is for tests. Otherwise it depends on the build, and on what has been bought.
    init(store: LevelStore = LevelStore(), settings: UserDefaults = .standard, everything: Bool? = nil) {
        #if STORE
        shop = everything == nil ? Shop(settings: settings) : Shop(settings: settings, till: .shut)
        self.everything = everything ?? shop.everything
        #else
        self.everything = true
        #endif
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
        // Before there were volumes there were two off switches, called this.
        let muted = settings.bool(forKey: "muted"), musicOff = settings.bool(forKey: "musicOff")
        effectsVolume = settings.object(forKey: "effectsVolume") as? Double ?? (muted ? 0 : 1)
        musicVolume = settings.object(forKey: "musicVolume") as? Double ?? (muted || musicOff ? 0 : 1)
        racing = !settings.bool(forKey: "noGhost")
        canFly = settings.bool(forKey: "canFly")
        sound.volume = effectsVolume
        sound.music.volume = musicVolume
        scene.model = self
        scene.show(level, resetCamera: true)
        scene.wear(Outfit(garage))
        titleScene.show(theme, Outfit(garage))
        inGuide = !settings.bool(forKey: "seenGuide") && !store.hasBeenPlayed
        #if STORE
        if everything == nil { watching = shop.$everything.dropFirst().sink { [weak self] in self?.everything = $0 } }
        #endif
    }

    var theme: Theme { .of(themeID) }

    /// Starts the tune for this track's look, or stops it. Not in the studio, where it would be in the way.
    func playMusic() { sound.music.play(musicVolume == 0 || place == .studio ? nil : themeID) }

    // MARK: Going places

    /// Sweeps to another screen. `change` happens while everything is covered.
    private func go(_ next: Place, _ change: @escaping () -> Void = {}) {
        guard !wiping else { return }
        sound.play(.tap)
        wiping = true
        Task {
            try? await Task.sleep(nanoseconds: UInt64((SpikeWipe.time + 0.03) * 1_000_000_000))
            change()
            place = next
            playMusic()
            // A moment for the new screen to be drawn before it is uncovered.
            try? await Task.sleep(nanoseconds: 90_000_000)
            wiping = false
        }
    }

    func goHome() {
        go(.home) { [self] in
            stopRiding()
            tryingOn = nil
            titleScene.show(theme, Outfit(garage))
        }
    }

    func openTracks(_ errand: Mode) {
        go(.tracks) { [self] in
            stopRiding()
            self.errand = errand
            dealCards()
        }
    }

    /// Rides or builds on the track he picked.
    func start(_ slot: Slot) {
        guard !isLocked(track: slot) else { return openDesk(.locked) }
        go(.game) { [self] in
            choose(slot)
            if errand == .ride { ride(fromTracks: true) }
        }
    }

    /// The built-in track after this one.
    var next: Slot? {
        guard let index = Slot.builtIn.firstIndex(of: slot), index + 1 < Slot.builtIn.count, !isLocked(track: Slot.builtIn[index + 1]) else { return nil }
        return Slot.builtIn[index + 1]
    }

    func rideNext() {
        guard let next else { return }
        go(.game) { [self] in
            stopRiding()
            choose(next)
            ride(fromTracks: true)
        }
    }

    private var pictures: [Slot: (level: Level, image: CGImage)] = [:]
    private var dealing: Task<Void, Never>?

    /// Reads every track and draws its picture, away from the main thread. Pictures of tracks that haven't changed are kept.
    private func dealCards() {
        save()
        dealing?.cancel()
        let store = store, known = pictures, named = Set(Slot.mine.filter { garage.name($0.rawValue) != nil })
        dealing = Task {
            let levels = await Task.detached(priority: .userInitiated) {
                Slot.allCases.map { slot -> (level: Level, card: Card) in
                    let level = store.load(slot)
                    let best = store.loadGhost(slot).flatMap { $0.track == level.fingerprint ? $0.seconds : nil }
                    let kept = known[slot].flatMap { $0.level == level ? $0.image : nil }
                    return (level, Card(slot: slot, theme: level.theme, used: level != slot.original || named.contains(slot), best: best, picture: kept))
                }
            }.value
            guard !Task.isCancelled else { return }
            cards = levels.map(\.card)
            var hills: TrackPicture.Hills = [:]
            for (index, one) in levels.enumerated() where one.card.picture == nil && (one.card.used || one.card.slot.isStarter || one.card.slot == slot) {
                let (image, drawn) = await Task.detached(priority: .userInitiated) { [hills] () -> (CGImage, TrackPicture.Hills) in
                    var hills = hills
                    return (TrackPicture.draw(one.level, hills: &hills), hills)
                }.value
                guard !Task.isCancelled else { return }
                hills = drawn
                pictures[one.card.slot] = (one.level, image)
                cards[index].picture = image
            }
        }
    }

    /// He pressed the home button, or something else came up over the app.
    func leaveApp() {
        scene.endStroke()
        save()
        if voice.state == .recording { voice.cancel() }
        _ = hold()
        sound.stopRepeating()
        sound.music.stop()
    }

    func openSettings() {
        sound.play(.tap)
        inSettings = true
    }

    func closeSettings() {
        sound.play(.tap)
        inSettings = false
    }

    func openDesk(_ desk: Desk) {
        sound.play(.tap)
        inSettings = false
        self.desk = desk
    }

    func closeDesk() {
        sound.play(.tap)
        desk = nil
    }

    /// Only while he is building on it, so it is clear which track it means.
    var canStartAgain: Bool { place == .game && mode == .build && level != slot.original }

    var trackName: String { garage.name(of: slot) }

    func rename(_ slot: Slot) {
        guard !slot.isStarter else { return }
        sound.play(.tap)
        naming = Naming(key: slot.rawValue, standard: slot.name, now: garage.name(slot.rawValue) ?? "")
    }

    func renameCart() {
        let cart = outfit.cart
        guard cart.isPainted else { return }
        sound.play(.tap)
        naming = Naming(key: cart.id, standard: Painting.standardName(cart.id), now: garage.name(cart.id) ?? "")
    }

    func finishNaming(_ new: String) {
        guard let naming else { return }
        sound.play(.tap)
        self.naming = nil
        garage.name(naming.key, new)
        garageUnsaved = true
        save()
    }

    func openGuide() {
        sound.play(.tap)
        inSettings = false
        inGuide = true
    }

    func closeGuide() {
        sound.play(.tap)
        settings.set(true, forKey: "seenGuide")
        inGuide = false
    }

    // MARK: Riding

    func pause() {
        // Once he is over the line there is nothing to wait for.
        guard hold() else { return }
        sound.play(.tap)
    }

    private func hold() -> Bool {
        guard mode == .ride, !paused, result == nil, scene.canPause else { return false }
        counting?.cancel()
        countdown = nil
        paused = true
        scene.held = true
        sound.stopRepeating()
        return true
    }

    private var counting: Task<Void, Never>?

    func resume() {
        guard paused, !inSettings, desk == nil else { return }
        paused = false
        counting = Task {
            for count in [3, 2, 1] {
                countdown = count
                sound.play(.tap)
                try? await Task.sleep(nanoseconds: 550_000_000)
                guard !Task.isCancelled else { return }
            }
            countdown = nil
            scene.held = false
        }
    }

    private func forgetPause() {
        counting?.cancel()
        countdown = nil
        paused = false
    }

    func play() { ride(fromTracks: false) }

    private func ride(fromTracks: Bool) {
        guard mode == .build else { return }
        rodeFromTracks = fromTracks
        forgetPause()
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
        sound.play(.tap)
        stopRiding()
    }

    private func stopRiding() {
        guard mode == .ride else { return }
        save()
        forgetPause()
        result = nil
        mode = .build
        scene.startBuilding()
    }

    func replay() {
        forgetPause()
        result = nil
        starsCollected = 0
        newStars = 0
        sound.play(.tap)
        scene.startRide()
    }

    // MARK: Building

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
        guard !isLocked(tile) else { return openDesk(.locked) }
        tool = .tile(tile)
        sound.play(.tap)
    }

    func pick(material: Int) {
        guard !isLocked(material: material) else { return openDesk(.locked) }
        self.material = material
        // Stay on ramps if that is what he is painting.
        if case .tile(let tile) = tool, tile.isRamp {} else { tool = .tile(.block) }
        sound.play(.tap)
    }

    func pick(decoration: Int) {
        guard !isLocked(decoration: decoration) else { return openDesk(.locked) }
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
        let all = ThemeID.allCases, now = all.firstIndex(of: themeID)!
        themeID = (1...all.count).map { all[(now + $0) % all.count] }.first { !isLocked($0) } ?? themeID
        level.theme = themeID
        unsaved = true
        save()
        sound.play(.checkpoint)
        playMusic()
        scene.show(level, resetCamera: false)
    }

    func choose(_ newSlot: Slot) {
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
        go(.garage) { [self] in stopRiding() }
    }

    func openStudio() { go(.studio) }

    /// Looks at a sound in the studio, and plays it.
    func pick(_ sound: Sound) {
        guard voice.state != .recording, voice.state != .asking else { return }
        voice.cancel()
        studioSound = sound
        self.sound.hear(sound)
    }

    func closeStudio() {
        voice.cancel()
        goHome()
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
        tryingOn = nil
        save()
        goHome()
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

    func flew(_ flying: Bool) { if self.flying != flying { self.flying = flying } }

    func learnedToFly() {
        guard !canFly else { return }
        canFly = true
        settings.set(true, forKey: "canFly")
    }

    func hopOff() { scene.hopOff() }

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
