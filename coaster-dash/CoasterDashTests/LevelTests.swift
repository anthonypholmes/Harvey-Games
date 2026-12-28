import XCTest
@testable import CoasterDash

final class LevelTests: XCTestCase {
    private var folder: URL!

    override func setUp() { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    func testTheStationCannotBePainted() {
        var level = Level()
        XCTAssertFalse(level.paint(.spikes, 3, 2))
        XCTAssertFalse(level.paint(.air, 0, 0))
        XCTAssertTrue(level.paint(.spikes, 4, 2))
        XCTAssertFalse(level.paint(.block, Level.columns, 2))
    }

    func testSavedTracksComeBackTheSame() throws {
        let store = LevelStore(folder: folder)
        var level = Level(theme: .jungle)
        for (offset, tile) in Tile.allCases.enumerated() { level.paint(tile, 10 + offset, 5) }
        try store.save(level, to: .track2)
        XCTAssertEqual(store.load(.track2), level)
        XCTAssertEqual(store.load(.track1), Slot.track1.original)
    }

    func testAnUnreadableFileIsKeptAndTheOriginalLoads() throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Data("oops".utf8).write(to: folder.appendingPathComponent("track1.json"))
        XCTAssertEqual(LevelStore(folder: folder).load(.track1), Slot.track1.original)
        let files = try FileManager.default.contentsOfDirectory(atPath: folder.path)
        XCTAssertEqual(files.count, 1)
        XCTAssertTrue(files[0].contains("unreadable"))
    }

    func testStarterTracksCanBePutBack() {
        XCTAssertEqual(Slot.builtIn.count, 7)
        for slot in Slot.builtIn { XCTAssertGreaterThan(slot.original.starCount, 0, slot.name) }
    }

    func testMaterialsAndDecorationsAreSaved() throws {
        let store = LevelStore(folder: folder)
        var level = Level()
        level.paint(.block, 10, 2, material: 12)
        level.paint(.rampUp, 200, 20, material: 18)
        level.paint(.star, 12, 2, material: 12)
        level.decorate(10, 30, 2)
        XCTAssertEqual(level.material(12, 2), 0, "Only blocks and ramps are made of something")
        try store.save(level, to: .track12)
        XCTAssertEqual(store.load(.track12), level)
    }

    /// The first version saved 120 x 12 tiles and nothing else.
    func testTracksFromTheFirstVersionStillLoad() throws {
        var grid = Array(repeating: Array(repeating: 0, count: 120), count: 12)
        for column in 0..<120 { grid[0][column] = 1; grid[1][column] = 1 }
        grid[1][50] = 0
        grid[11][119] = 8
        let old: [String: Any] = ["version": 1, "theme": "neon", "tiles": grid]
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try JSONSerialization.data(withJSONObject: old).write(to: folder.appendingPathComponent("track1.json"))
        let level = LevelStore(folder: folder).load(.track1)
        var expected = Level(theme: .neon)
        expected.paint(.air, 50, 1)
        expected.paint(.star, 119, 11)
        XCTAssertEqual(level, expected)
    }

    /// Catches slips when a new material or decoration is added.
    func testMaterialAndDecorationNumbersAreNotReused() {
        for ids in [Material.all.map(\.id), Decoration.all.map(\.id)] {
            XCTAssertEqual(Set(ids).count, ids.count)
            XCTAssertTrue(ids.allSatisfy { $0 > 0 })
        }
    }

    func testADecorationIsFoundFromAnySquareItCovers() {
        var level = Level()
        level.decorate(10, 30, 2) // A castle, 4 squares each way.
        for (column, row) in [(30, 2), (28, 2), (32, 5)] {
            XCTAssertEqual(Decoration.place(in: level, column, row)?.column, 30, "\(column), \(row)")
        }
        XCTAssertNil(Decoration.place(in: level, 30, 6))
        XCTAssertNil(Decoration.place(in: level, 34, 2))
    }

    func testABigPieceIsFoundFromAnySquareItCovers() {
        var level = Level()
        level.paint(.loop, 30, 2)
        level.paint(.block, 50, 12)
        level.paint(.loop, 50, 11)
        for (column, row) in [(28, 4), (30, 6), (32, 4)] { XCTAssertEqual(level.bigPiece(column, row)?.column, 30, "\(column), \(row)") }
        XCTAssertNil(level.bigPiece(33, 4))
        XCTAssertNil(level.bigPiece(30, 7))
        XCTAssertEqual(level.bigPiece(50, 8)?.row, 11, "Hanging")
        XCTAssertNil(level.bigPiece(50, 13))
    }

    func testPortalsPairThemselvesUp() {
        var level = Level(), placed: [Tile] = []
        while let next = level.nextWarp {
            level.paint(next, 10 + placed.count * 4, 2)
            placed.append(next)
        }
        XCTAssertEqual(placed, Tile.warps.flatMap { [$0, $0] })
        level.paint(.air, 18, 2) // The first blue one.
        XCTAssertEqual(level.nextWarp, .warpBlue, "Finds the one left on its own")
        XCTAssertEqual(level.partner(ofWarpAt: Level.index(10, 2)), Level.index(14, 2))
        XCTAssertNil(level.partner(ofWarpAt: Level.index(22, 2)))
        XCTAssertEqual(level.bigPiece(10, 3)?.row, 2)
    }

    func testTracksWithTunnelsStillLoad() throws {
        var level = Level()
        for column in 20...25 { level.paint(.tunnel, column, 2) }
        let again = try JSONDecoder().decode(Level.self, from: JSONEncoder().encode(level))
        XCTAssertEqual(again, level)
        XCTAssertEqual(again[22, 2], .tunnel)
        XCTAssertFalse(Tile.stunts.contains(.tunnel), "Not in the toolbar any more")
    }

    @MainActor
    func testUndoAndRedo() {
        let settings = UserDefaults(suiteName: folder.lastPathComponent)!
        defer { settings.removePersistentDomain(forName: folder.lastPathComponent) }
        settings.set(true, forKey: "muted")
        settings.set("track3", forKey: "slot")
        let store = LevelStore(folder: folder), model = GameModel(store: store, settings: settings, everything: true)
        let blank = model.level
        model.pick(material: 12)
        XCTAssertTrue(model.paint(.block, 10, 2))
        model.strokeEnded(from: blank)
        let built = model.level
        model.undo()
        XCTAssertEqual(model.level, blank)
        XCTAssertEqual(store.load(.track3), blank)
        model.redo()
        XCTAssertEqual(model.level, built)
        model.startAgain()
        XCTAssertEqual(model.level, blank)
        model.undo()
        XCTAssertEqual(store.load(.track3), built, "Clearing a track can be undone")
    }
}
