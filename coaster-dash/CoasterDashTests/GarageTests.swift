import XCTest
@testable import CoasterDash

final class GarageTests: XCTestCase {
    private var folder: URL!
    override func setUp() { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    private let star = StarterLevels.starterCoaster.tiles.firstIndex(of: .star)!

    func testAStarPaysOnlyTheFirstTime() {
        var garage = Garage()
        let before = garage.stars
        XCTAssertTrue(garage.find(star, on: .starterCoaster))
        XCTAssertFalse(garage.find(star, on: .starterCoaster))
        XCTAssertEqual(garage.stars, before + 1)
        XCTAssertEqual(garage.foundCount(on: .starterCoaster), 1)
        XCTAssertEqual(garage.foundCount(on: .happyHills), 0)
    }

    func testStarsHePaintedHimselfAreNotNew() {
        var garage = Garage()
        let empty = StarterLevels.starterCoaster.tiles.lastIndex(of: .air)!
        XCTAssertFalse(garage.find(empty, on: .starterCoaster))
        XCTAssertFalse(garage.find(star, on: .track1))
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
        _ = garage.find(star, on: .starterCoaster)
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
        let model = GameModel(store: store, settings: settings)
        model.play()
        XCTAssertTrue(model.rideFound(star))
        model.rideFinished(stars: 3, squares: 100)
        XCTAssertEqual(model.result?.earned, 1 + 3 + 2)
        XCTAssertEqual(store.loadGarage().stars, 16)

        model.openGarage()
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
}
