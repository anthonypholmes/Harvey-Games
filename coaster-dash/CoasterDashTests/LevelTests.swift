import XCTest
@testable import CoasterDash

final class LevelTests: XCTestCase {
    private var folder: URL!

    override func setUp() { folder = FileManager.default.temporaryDirectory.appendingPathComponent( UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    func testTheStationCannotBePainted() {
        var level = Level()
        XCTAssertFalse(level.paint(.spikes, 3, 2))
        XCTAssertFalse(level.paint(.air, 0, 0))
        XCTAssertTrue(level.paint(.spikes, 4, 2))
        XCTAssertFalse(level.paint(.block, 120, 2))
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
        try Data("oops".utf8).write(to: folder.appendingPathComponent( "track1.json"))
        XCTAssertEqual(LevelStore(folder: folder).load(.track1), Slot.track1.original)
        let files = try FileManager.default.contentsOfDirectory(atPath: folder.path)
        XCTAssertEqual(files.count, 1)
        XCTAssertTrue(files[0].contains("unreadable"))
    }

    func testStarterTracksCanBePutBack() {
        XCTAssertEqual(Slot.builtIn.count, 6)
        for slot in Slot.builtIn { XCTAssertGreaterThan(slot.original.starCount, 0, slot.name) }
    }
}
