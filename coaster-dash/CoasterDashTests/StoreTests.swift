#if STORE
import StoreKit
import StoreKitTest
import SwiftUI
import XCTest
@testable import CoasterDash

/// What is free, what isn't, and buying the rest from a pretend App Store. Only in the Store build.
@MainActor
final class StoreTests: XCTestCase {
    private var folder: URL!
    private var settings: UserDefaults!
    private var window: UIWindow!

    override func setUp() async throws {
        folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        settings = UserDefaults(suiteName: folder.lastPathComponent)!
        settings.set(true, forKey: "muted")
        settings.set(true, forKey: "seenGuide")
    }

    override func tearDown() async throws {
        window?.isHidden = true
        settings.removePersistentDomain(forName: folder.lastPathComponent)
        try? FileManager.default.removeItem(at: folder)
    }

    private func newModel(everything: Bool? = false) -> GameModel { GameModel(store: LevelStore(folder: folder), settings: settings, everything: everything) }

    private func wait(_ seconds: Double) async throws { try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)) }

    private func until(_ what: String, _ isTrue: () -> Bool) async throws {
        for _ in 0..<100 where !isTrue() { try await wait(0.05) }
        XCTAssertTrue(isTrue(), what)
    }

    func testTheNameIsTheSameEverywhere() {
        XCTAssertEqual(Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String, Edition.name)
    }

    func testLockedPiecesOpenTheBoardInsteadOfBeingPicked() {
        let model = newModel()
        for tile in Tile.toolbar + [.loop, .melon, .present] { XCTAssertFalse(model.isLocked(tile), tile.name) }
        model.pick(Tile.star)
        for tile in [Tile.bird, .warpOrange, .cannon, .lift, .dino] {
            model.pick(tile)
            XCTAssertEqual(model.desk, .locked, tile.name)
            XCTAssertEqual(model.tool, .tile(.star), tile.name)
            model.closeDesk()
        }
        model.pick(material: 18)
        XCTAssertEqual(model.desk, .locked)
        XCTAssertEqual(model.material, 0)
        model.closeDesk()
        model.pick(decoration: 10)
        XCTAssertEqual(model.desk, .locked)
        model.closeDesk()
        model.pick(material: 5)
        model.pick(decoration: 1)
        XCTAssertNil(model.desk)
    }

    func testOnlyTheFreeLooksComeRound() {
        let model = newModel()
        var seen: Set<ThemeID> = []
        for _ in 0..<8 { model.nextTheme(); seen.insert(model.themeID) }
        XCTAssertEqual(seen, Edition.freeLooks)
    }

    func testTracksHeHasBuiltOnStayOpen() async throws {
        let store = LevelStore(folder: folder)
        try store.save(StarterLevels.stuntShow, to: .track1)
        try store.save(StarterLevels.neonRush, to: .track7)
        var changed = StarterLevels.moonRocket
        changed.paint(.star, 20, 6)
        try store.save(changed, to: .moonRocket)
        let model = newModel()
        model.openTracks(.build)
        try await until("The tracks are dealt") { model.cards.count == Slot.allCases.count && !model.wiping }
        for slot in [Slot.track1, .track7, .moonRocket, .starterCoaster, .happyHills, .gravityTrick] { XCTAssertFalse(model.isLocked(track: slot), slot.name) }
        for slot in [Slot.track2, .stuntShow, .neonRush] { XCTAssertTrue(model.isLocked(track: slot), slot.name) }
        model.start(.neonRush)
        XCTAssertEqual(model.desk, .locked)
        XCTAssertEqual(model.place, .tracks)
        model.closeDesk()
        model.start(.track1)
        try await until("He is building") { model.place == .game && !model.wiping }
        XCTAssertEqual(model.level, StarterLevels.stuntShow, "Locked pieces already in a track are still there")
        XCTAssertNil(model.next)
    }

    /// A pretend App Store that does as it is told.
    private actor Counter {
        var price: String? = "£3.99"
        var outcome = Till.Outcome.paid, breaks = false, account: Bool?, onThisIPad: Bool?, syncs = 0
        func set(outcome: Till.Outcome) { self.outcome = outcome }
        func set(account: Bool?) { self.account = account }
        func set(onThisIPad: Bool?) { self.onThisIPad = onThisIPad }
        func close() { price = nil }
        func fail() { breaks = true }
        func buy() throws -> Till.Outcome {
            if breaks { throw StoreKitError.unknown }
            if outcome == .paid { onThisIPad = true; account = true }
            return outcome
        }
        func sync() throws {
            syncs += 1
            if breaks { throw StoreKitError.userCancelled }
            onThisIPad = account
        }
    }

    private func till(_ counter: Counter, changes: AsyncStream<Void> = AsyncStream { $0.finish() }) -> Till {
        Till(price: { await counter.price }, buy: { try await counter.buy() }, owned: { await counter.onThisIPad }, sync: { try await counter.sync() }, changes: { changes })
    }

    func testBuyingOpensEverythingAndIsRemembered() async throws {
        let counter = Counter(), shop = Shop(settings: settings, till: till(counter))
        await shop.buy()
        XCTAssertFalse(shop.everything, "Nothing can be bought before its price has been shown")
        await shop.open()
        XCTAssertEqual(shop.price, "£3.99")
        await shop.buy()
        XCTAssertEqual(shop.state, .ready)
        XCTAssertTrue(shop.everything)
        XCTAssertTrue(Shop(settings: settings, till: .shut).everything, "Still open next time, with no internet")
    }

    func testRestoringOnAnotherIPad() async throws {
        let counter = Counter(), shop = Shop(settings: settings, till: till(counter))
        await shop.restore()
        XCTAssertEqual(shop.state, .nothingToRestore)
        XCTAssertFalse(shop.everything)
        await counter.set(account: true)
        await shop.restore()
        XCTAssertEqual(shop.state, .ready)
        XCTAssertTrue(shop.everything)
        let syncs = await counter.syncs
        await shop.restore()
        let after = await counter.syncs
        XCTAssertEqual(syncs, after, "No password when it is already known to be bought")
    }

    func testWaitingForAParentThenARefund() async throws {
        let counter = Counter(), (changes, tell) = pipe()
        await counter.set(outcome: .waiting)
        let shop = Shop(settings: settings, till: till(counter, changes: changes))
        await shop.open()
        await shop.buy()
        XCTAssertEqual(shop.state, .waiting)
        XCTAssertFalse(shop.everything)
        await counter.set(onThisIPad: true)
        tell.yield()
        try await until("It opens by itself once a parent agrees") { shop.everything && shop.state == .ready }
        await counter.set(onThisIPad: false)
        tell.yield()
        try await until("A refund closes it") { !shop.everything }
        XCTAssertFalse(settings.bool(forKey: "everything"))
    }

    private func pipe() -> (AsyncStream<Void>, AsyncStream<Void>.Continuation) {
        var tell: AsyncStream<Void>.Continuation!
        return (AsyncStream { tell = $0 }, tell)
    }

    func testNothingOpensWhenItGoesWrong() async throws {
        for outcome in [Till.Outcome.cancelled, .unproven] {
            let counter = Counter(), shop = Shop(settings: settings, till: till(counter))
            await counter.set(outcome: outcome)
            await shop.open()
            await shop.buy()
            XCTAssertEqual(shop.state, outcome == .cancelled ? .ready : .failed)
            XCTAssertFalse(shop.everything)
        }
        let counter = Counter(), shop = Shop(settings: settings, till: till(counter))
        await shop.open()
        await counter.fail()
        await shop.buy()
        XCTAssertEqual(shop.state, .failed)
        await shop.restore()
        XCTAssertEqual(shop.state, .ready, "They closed the password box")
        XCTAssertFalse(shop.everything)
        let shut = Counter(), offline = Shop(settings: settings, till: till(shut))
        await shut.close()
        await offline.open()
        XCTAssertEqual(offline.state, .noStore)
    }

    func testWhatIsBoughtOpensInTheGame() async throws {
        settings.set(true, forKey: "everything")
        let model = GameModel(store: LevelStore(folder: folder), settings: settings, everything: nil)
        model.pick(Tile.bird)
        XCTAssertEqual(model.tool, .tile(.bird))
        XCTAssertNil(model.desk)
    }

    /// The real StoreKit against Xcode's pretend shop, which doesn't reach some simulators (iOS 26.3 and 26.5 among them).
    func testAppleSellsIt() async throws {
        let session = try SKTestSession(configurationFileNamed: "TryOut")
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        // Where the pretend shop doesn't work, the real one may answer instead and ask for an Apple Account. Only the pretend one says this.
        let name = try? await Product.products(for: [Edition.everythingID]).first?.displayName
        try XCTSkipUnless(name == "Pretend full game", "This simulator can't use Xcode's pretend shop")
        let shop = Shop(settings: settings)
        await shop.open()
        await shop.buy()
        XCTAssertTrue(shop.everything)
        try session.refundTransaction(identifier: try XCTUnwrap(session.allTransactions().first).identifier)
        try await until("A refund closes it") { !shop.everything }
    }

    /// With TEST_RUNNER_SHOTS set to a folder it saves a picture of each board.
    func testTheBoards() async throws {
        let shots = ProcessInfo.processInfo.environment["SHOTS"]
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        try LevelStore(folder: folder).save(StarterLevels.happyHills, to: .track1)
        let model = newModel()
        window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 1133, height: 744)
        window.rootViewController = UIHostingController(rootView: RootView(model: model))
        window.makeKeyAndVisible()
        func shoot(_ name: String) throws {
            guard let shots else { return }
            let picture = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
            try XCTUnwrap(picture.jpegData(compressionQuality: 0.85)).write(to: URL(fileURLWithPath: shots).appendingPathComponent("store-\(name).jpg"))
        }
        try await wait(2)
        try shoot("1home")
        model.openTracks(.build)
        try await until("Tracks") { model.place == .tracks && !model.wiping && model.cards.filter { $0.slot.isStarter }.allSatisfy { $0.picture != nil } && !model.cards.isEmpty }
        try await wait(0.6)
        try shoot("2tracks")
        model.start(.track1)
        try await until("Builder") { model.place == .game && !model.wiping }
        for palette in GameModel.Palette.allCases {
            model.palette = palette
            try await wait(0.4)
            try shoot("3\(palette.rawValue)")
        }
        model.openDesk(.locked)
        try await wait(0.6)
        try shoot("4locked")
        model.closeDesk()
        model.openSettings()
        try await wait(0.6)
        try shoot("5settings")
        model.openDesk(.menu)
        try await wait(0.6)
        try shoot("6sum")
        XCTAssertFalse(model.inSettings)
        // Past the sum, which only a person can do.
        model.closeDesk()
        try await wait(0.4)
        for (name, view) in [("7menu", AnyView(DeskView(model: model, desk: .menu, passed: true))), ("8shop", AnyView(DeskView(model: model, desk: .locked, passed: true)))] {
            window.rootViewController = UIHostingController(rootView: view.frame(maxWidth: .infinity, maxHeight: .infinity).background(Backdrop()))
            try await wait(1.5)
            try shoot(name)
        }
    }
}
#endif
