import XCTest
@testable import CoasterDash

final class GarageTests: XCTestCase {
    private var folder: URL!
    override func setUp() { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    private let star = (8, 2)

    func testAStarPaysOnlyTheFirstTime() {
        var garage = Garage()
        let before = garage.stars
        XCTAssertTrue(garage.find(star.0, star.1, on: .starterCoaster))
        XCTAssertFalse(garage.find(star.0, star.1, on: .starterCoaster))
        XCTAssertEqual(garage.stars, before + 1)
        XCTAssertEqual(garage.foundCount(on: .starterCoaster), 1)
        XCTAssertEqual(garage.foundCount(on: .happyHills), 0)
    }

    func testStarsHePaintedHimselfAreNotNew() {
        var garage = Garage()
        XCTAssertFalse(garage.find(5, 5, on: .starterCoaster))
        XCTAssertFalse(garage.find(star.0, star.1, on: .track1))
        XCTAssertEqual(garage, Garage())
    }

    func testTheFinishingBonusGrowsWithTheTrackAndHasALimit() {
        XCTAssertEqual(Garage.bonus(oldStars: 0, squares: 100), 3)
        XCTAssertEqual(Garage.bonus(oldStars: 1, squares: 100), 4)
        XCTAssertEqual(Garage.bonus(oldStars: 50, squares: 118), 6)
        XCTAssertEqual(Garage.bonus(oldStars: 50, squares: 35), 2)
        XCTAssertEqual(Garage.bonus(oldStars: 50, squares: 10), 0, "A tiny track full of stars isn't worth farming")
        XCTAssertEqual(Garage.bonus(oldStars: -2, squares: 100), 3)
    }

    func testBuyingTakesTheStarsOnce() {
        var garage = Garage()
        XCTAssertFalse(garage.buy("hat/crown", price: garage.stars + 1))
        XCTAssertTrue(garage.buy("hat/party", price: 8))
        XCTAssertEqual(garage.stars, 2)
        XCTAssertFalse(garage.buy("hat/party", price: 1))
        XCTAssertEqual(garage.stars, 2)
        XCTAssertEqual(garage.owned, ["hat/party"])
    }

    func testTheGarageIsSaved() throws {
        let store = LevelStore(folder: folder)
        XCTAssertEqual(store.loadGarage(), Garage())
        var garage = Garage()
        _ = garage.find(star.0, star.1, on: .starterCoaster)
        _ = garage.buy("hat/party", price: 8)
        garage.wear("party", as: "hat")
        try store.save(garage)
        XCTAssertEqual(store.loadGarage(), garage)
        XCTAssertEqual(Outfit(store.loadGarage()).hat.id, "party")
    }

    func testAnUnknownItemFallsBackToThePlainOne() {
        var garage = Garage()
        garage.wear("from a newer version", as: "hat")
        XCTAssertEqual(Outfit(garage).hat.id, "none")
    }

    /// Catches slips when a new item is added to GarageItems.swift.
    func testTheItemsMakeSense() {
        for kind in GarageKind.allCases {
            let items = kind.items
            XCTAssertEqual(Set(items.map(\.id)).count, items.count, "Two \(kind.name) share an id")
            XCTAssertEqual(items.first?.price, 0, "The first of the \(kind.name) must be free")
            XCTAssertTrue(items.allSatisfy { $0.price >= 0 && !$0.name.isEmpty })
        }
        XCTAssertTrue(GarageKind.allCases.contains { $0.items.contains { (1...Garage().stars).contains($0.price) } },
                      "He should be able to buy something on his first visit")
    }

    @MainActor
    func testRidingTryingOnAndBuyingInTheGame() throws {
        let settings = UserDefaults(suiteName: folder.lastPathComponent)!
        defer { settings.removePersistentDomain(forName: folder.lastPathComponent) }
        settings.set(true, forKey: "muted")
        let store = LevelStore(folder: folder)
        let model = GameModel(store: store, settings: settings, everything: true)
        model.play()
        XCTAssertTrue(model.rideFound(star.0, star.1))
        var track = Level()
        for column in 8...10 { track.paint(.star, column, 2) }
        track.paint(.finish, 102, 2)
        var ride = Ride(level: track), events: [RideEvent] = []
        while ride.phase != .finished { ride.advance(&events) }
        model.rideFinished(ride)
        XCTAssertEqual(model.result?.earned, 1 + 3 + 2)
        XCTAssertNil(model.result?.best)
        XCTAssertEqual(store.loadGhost(model.slot), Ghost(ride))
        XCTAssertEqual(store.loadGarage().stars, 16)

        model.edit()
        XCTAssertEqual(model.mode, .build)
        let crown = Hat.all.first { $0.id == "crown" }!, party = Hat.all.first { $0.id == "party" }!
        model.pick(crown)
        XCTAssertEqual(model.outfit.hat.id, "crown")
        model.buy()
        XCTAssertFalse(model.garage.has(crown), "Too expensive")
        model.closeGarage()
        XCTAssertEqual(model.outfit.hat.id, "none", "Trying on doesn't last")
        model.pick(party)
        model.buy()
        XCTAssertNil(model.tryingOn)
        XCTAssertEqual(store.loadGarage().stars, 8)
        XCTAssertEqual(Outfit(store.loadGarage()).hat.id, "party")
    }

    func testAPaintedCartIsSavedAndWorn() throws {
        let store = LevelStore(folder: folder)
        var stroke = Painting.Stroke(color: 0xFF4D4D, width: 0.08)
        stroke.add(0.2, 0.5)
        stroke.add(0.2001, 0.5)
        stroke.add(0.6, 0.7)
        XCTAssertEqual(stroke.points, [0.2, 0.5, 0.6, 0.7], "Points on top of each other are skipped")
        var garage = Garage()
        garage.paint("mine2", Painting(box: 0x2F8CFF, strokes: [stroke]))
        garage.wear("mine2", as: "cart")
        try store.save(garage)
        XCTAssertEqual(store.loadGarage().painting("mine2"), Painting(box: 0x2F8CFF, strokes: [stroke]))
        XCTAssertEqual(store.loadGarage().painting("mine1"), Painting())
        XCTAssertTrue(Outfit(store.loadGarage()).cart.isPainted)
        XCTAssertTrue(garage.has(Outfit(garage).cart))
    }

    func testAGarageFromBeforePaintingStillLoads() throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let old = #"{"stars":41,"owned":["hat/party"],"wearing":{"hat":"party"},"found":{"happyHills":["11,4"]}}"#
        try Data(old.utf8).write(to: folder.appendingPathComponent("garage.json"))
        let garage = LevelStore(folder: folder).loadGarage()
        XCTAssertEqual(garage.stars, 41)
        XCTAssertEqual(garage.foundCount(on: .happyHills), 1)
    }
}
