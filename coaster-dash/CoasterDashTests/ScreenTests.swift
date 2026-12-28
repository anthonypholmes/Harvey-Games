import SwiftUI
import XCTest
@testable import CoasterDash

/// Goes through every screen the way he would. With TEST_RUNNER_SHOTS set to a folder it also saves a picture of
/// each one on every size of iPad.
@MainActor
final class ScreenTests: XCTestCase {
    private var folder: URL!
    private var window: UIWindow!

    override func setUp() async throws { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() async throws {
        window?.isHidden = true
        try? FileManager.default.removeItem(at: folder)
    }

    private func newModel(guide: Bool = false, everything: Bool = true) throws -> GameModel {
        let settings = UserDefaults(suiteName: folder.lastPathComponent + UUID().uuidString)!
        settings.set(true, forKey: "muted")
        if !guide { settings.set(true, forKey: "seenGuide") }
        return GameModel(store: LevelStore(folder: folder), settings: settings, everything: everything)
    }

    private func wait(_ seconds: Double) async throws { try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)) }

    /// Until the spikes have swept past, then a moment for things to settle.
    private func arrive(_ model: GameModel, _ settle: Double = 0.8) async throws {
        for _ in 0..<100 where model.wiping { try await wait(0.1) }
        XCTAssertFalse(model.wiping)
        try await wait(settle)
    }

    func testTheGuideIsOnlyForNewPlayers() throws {
        XCTAssertTrue(try newModel(guide: true).inGuide)
        try LevelStore(folder: folder).save(Garage())
        XCTAssertFalse(try newModel(guide: true).inGuide, "He has played before")
    }

    func testOldOffSwitchesTurnTheVolumeDown() throws {
        let model = try newModel()
        XCTAssertEqual(model.effectsVolume, 0)
        XCTAssertEqual(model.musicVolume, 0)
    }

    func testNamingHisTracksAndCartsChangesNothingElse() throws {
        let store = LevelStore(folder: folder)
        try store.save(StarterLevels.stuntShow, to: .track1)
        // A garage file from before there were names.
        try #"{"stars":7,"owned":["dino"],"wearing":{"cart":"mine2"},"found":{}}"#.write(to: folder.appendingPathComponent("garage.json"), atomically: true, encoding: .utf8)
        let model = try newModel()
        XCTAssertEqual(model.garage.stars, 7)
        model.rename(.happyHills)
        XCTAssertNil(model.naming, "Built-in tracks keep their names")
        model.rename(.track1)
        XCTAssertEqual(model.naming?.standard, "My Track 1")
        model.finishNaming("  Dino   Mountain of Doom!! ")
        XCTAssertNil(model.naming)
        model.renameCart()
        XCTAssertEqual(model.naming?.standard, "My Cart 2")
        model.finishNaming("Zoomer")

        let again = try newModel()
        XCTAssertEqual(again.garage.name(of: .track1), "Dino Mountain of")
        XCTAssertEqual(again.garage.name(of: .track2), "My Track 2")
        XCTAssertEqual(GarageKind.cart.shelf(again.garage).prefix(3).map(\.name), ["My Cart 1", "Zoomer", "My Cart 3"])
        XCTAssertEqual(again.garage.stars, 7)
        XCTAssertEqual(again.garage.owned, ["dino"])
        XCTAssertEqual(store.load(.track1), StarterLevels.stuntShow)
        again.rename(.track1)
        again.finishNaming(" ")
        XCTAssertEqual(again.garage.name(of: .track1), "My Track 1", "Rubbing it out brings the old name back")
    }

    func testPausingHoldsTheRideStill() async throws {
        let model = try newModel()
        model.play()
        for frame in 0..<120 { model.scene.update(100 + Double(frame) / 60) }
        let world = try XCTUnwrap(model.scene.children.first { $0.children.contains { $0 is CartNode } }), place = world.position
        model.pause()
        XCTAssertTrue(model.paused)
        for frame in 0..<60 { model.scene.update(102 + Double(frame) / 60) }
        XCTAssertEqual(world.position, place)
        model.resume()
        XCTAssertFalse(model.paused)
        XCTAssertTrue(model.scene.held, "Not until it has counted down")
        try await wait(2.2)
        XCTAssertFalse(model.scene.held)
        for frame in 0..<30 { model.scene.update(110 + Double(frame) / 60) }
        XCTAssertNotEqual(world.position, place)
        model.pause()
        model.edit()
        XCTAssertFalse(model.paused)
        XCTAssertFalse(model.scene.held)
        XCTAssertEqual(model.mode, .build)
    }

    /// How long each page takes to appear: he shouldn't be left looking at the spikes.
    func testPagesOpenQuickly() async throws {
        let model = try newModel()
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        for (name, page) in [("home", AnyView(HomeView(model: model))), ("tracks", AnyView(TracksView(model: model))), ("garage", AnyView(GarageView(model: model))),
                             ("studio", AnyView(StudioView(model: model, voice: model.voice))), ("builder", AnyView(BuildBar(model: model)))] {
            for go in 1...2 {
                let start = CACurrentMediaTime()
                window = UIWindow(windowScene: scene)
                window.rootViewController = UIHostingController(rootView: page)
                window.makeKeyAndVisible()
                window.layoutIfNeeded()
                CATransaction.flush()
                let took = CACurrentMediaTime() - start
                print("SMOOTH opening \(name), time \(go): \(Int(took * 1000)) ms")
                // Generous, because tests run unoptimised and sometimes on a busy Mac.
                if go == 2 { XCTAssertLessThan(took, 1, name) }
                window.isHidden = true
            }
        }
    }

    func testFlyingAndHoppingOff() async throws {
        let shots = ProcessInfo.processInfo.environment["SHOTS"]
        var level = Level()
        level.paint(.bird, 9, 2)
        level.paint(.bird, 12, 5)
        try LevelStore(folder: folder).save(level, to: .track1)
        try #"{"stars":7,"owned":["wizard"],"wearing":{"hat":"wizard"},"found":{}}"#.write(to: folder.appendingPathComponent("garage.json"), atomically: true, encoding: .utf8)
        let model = try newModel()
        window = UIWindow(windowScene: try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene))
        window.frame = CGRect(x: 0, y: 0, width: 1180, height: 820)
        window.rootViewController = UIHostingController(rootView: RootView(model: model))
        window.makeKeyAndVisible()
        func shoot(_ name: String) throws {
            guard let shots else { return }
            let picture = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
            try XCTUnwrap(picture.jpegData(compressionQuality: 0.9)).write(to: URL(fileURLWithPath: shots).appendingPathComponent("bird-\(name).jpg"))
        }
        model.openTracks(.build)
        try await arrive(model)
        model.start(.track1)
        try await arrive(model)
        model.palette = .stunts
        model.pick(Tile.bird)
        try await wait(0.4)
        try shoot("1build")
        model.play()
        for _ in 0..<100 where !model.flying { try await wait(0.05) }
        XCTAssertTrue(model.flying)
        try await wait(0.25)
        try shoot("2on")
        XCTAssertFalse(model.canFly)
        model.scene.tapToJump()
        try await wait(0.5)
        XCTAssertTrue(model.canFly, "He knows how now")
        try shoot("3up")
        model.scene.letGo()
        try await wait(0.5)
        try shoot("4glide")
        model.hopOff()
        XCTAssertFalse(model.flying)
        try await wait(0.25)
        try shoot("5off")
        model.edit()
        XCTAssertFalse(model.flying)
    }

    func testEveryScreen() async throws {
        let shots = ProcessInfo.processInfo.environment["SHOTS"]
        let sizes: [(String, CGFloat, CGFloat)] = shots == nil ? [("mini", 1133, 744)]
            : [("old", 1024, 768), ("mini", 1133, 744), ("air", 1180, 820), ("pro", 1376, 1032)]
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        for (name, width, height) in sizes {
            try? FileManager.default.removeItem(at: folder)
            var mine = StarterLevels.stuntShow
            mine.theme = .jungle
            let store = LevelStore(folder: folder)
            try store.save(mine, to: .track1)
            let model = try newModel()
            window = UIWindow(windowScene: scene)
            window.frame = CGRect(x: 0, y: 0, width: width, height: height)
            window.rootViewController = UIHostingController(rootView: RootView(model: model))
            window.makeKeyAndVisible()
            func shoot(_ screen: String) throws {
                guard let shots else { return }
                let picture = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) }
                try XCTUnwrap(picture.jpegData(compressionQuality: 0.85)).write(to: URL(fileURLWithPath: shots).appendingPathComponent("\(name)-\(screen).jpg"))
            }
            try await wait(2)
            try shoot("1home")
            model.openSettings()
            try await wait(0.6)
            try shoot("2settings")
            model.openGuide()
            try await wait(0.6)
            try shoot("3guide")
            model.closeGuide()
            model.openTracks(.ride)
            try await arrive(model)
            for _ in 0..<200 where model.cards.isEmpty || model.cards.contains(where: { $0.slot.isStarter && $0.picture == nil }) { try await wait(0.1) }
            try await wait(0.5)
            XCTAssertEqual(model.place, .tracks)
            XCTAssertEqual(model.cards.count, Slot.allCases.count)
            XCTAssertEqual(model.cards.filter { $0.used && !$0.slot.isStarter }.map(\.slot), [.track1])
            try shoot("4tracks")
            model.start(.stuntShow)
            try await arrive(model, 2.2)
            XCTAssertEqual(model.place, .game)
            XCTAssertEqual(model.mode, .ride)
            XCTAssertTrue(model.rodeFromTracks)
            try shoot("5ride")
            model.pause()
            try await wait(0.6)
            try shoot("6pause")
            var ride = Ride(level: Slot.happyHills.original), events: [RideEvent] = []
            for _ in 0..<2000 { ride.advance(&events) }
            model.resume()
            model.rideFinished(ride)
            try await wait(2.2)
            try shoot("7finish")
            XCTAssertEqual(model.next, nil, "Stunt Show is the last one")
            model.openTracks(.build)
            try await arrive(model)
            XCTAssertNil(model.result)
            try shoot("8build")
            model.start(.track1)
            try await arrive(model)
            XCTAssertEqual(model.mode, .build)
            XCTAssertEqual(model.slot, .track1)
            model.rename(.track1)
            try await wait(1)
            try shoot("8name")
            model.finishNaming("Dino Mountain")
            for palette in GameModel.Palette.allCases {
                model.palette = palette
                try await wait(0.4)
                try shoot("9\(palette.rawValue)")
            }
            model.openSettings()
            try await wait(0.6)
            XCTAssertTrue(model.canStartAgain)
            try shoot("Asettings")
            model.closeSettings()
            model.goHome()
            try await arrive(model)
            model.openGarage()
            try await arrive(model)
            XCTAssertEqual(model.place, .garage)
            try shoot("Bgarage")
            model.pick(Hat.all.first { $0.id == "crown" }!)
            model.pick(GarageKind.cart.shelf(model.garage)[0])
            model.renameCart()
            model.finishNaming("Zoomer")
            try await wait(0.6)
            try shoot("Bnamed")
            model.startPainting()
            try await wait(0.8)
            try shoot("Cpaint")
            model.stopPainting()
            model.closeGarage()
            try await arrive(model)
            model.openStudio()
            try await arrive(model)
            XCTAssertEqual(model.place, .studio)
            try shoot("Dstudio")
            model.closeStudio()
            try await arrive(model)
            XCTAssertEqual(model.place, .home)
        }
    }
}
