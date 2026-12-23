import XCTest
@testable import CoasterDash

final class RideTests: XCTestCase {
    /// Rides without tapping, except at the given positions, until something ends it.
    private func ride(_ level: Level, tapAt taps: [Double] = [], until stop: (Ride, [RideEvent]) -> Bool = { _, events in
        events.contains(.finish) || events.contains(.crash)
    }) -> (ride: Ride, events: [RideEvent]) {
        var ride = Ride(level: level), events: [RideEvent] = [], taps = taps
        for _ in 0..<(240 * 60) where !stop(ride, events) {
            if let next = taps.first, ride.x >= next { ride.press(); taps.removeFirst() }
            ride.advance(&events)
        }
        return (ride, events)
    }

    private func track(_ tiles: (Tile, Int, Int)...) -> Level {
        var level = Level()
        for (tile, column, row) in tiles { level.paint(tile, column, row) }
        return level
    }

    func testFlatTrackRollsToTheEnd() {
        let result = ride(Level())
        XCTAssertEqual(result.events, [.finish])
        XCTAssertEqual(result.ride.y, 2 + Ride.size / 2, accuracy: 0.001)
    }

    func testJumpClearsSpikesAndWalkingIntoThemCrashes() {
        let level = track((.spikes, 20, 2), (.finish, 30, 2))
        XCTAssertEqual(ride(level).events, [.crash])
        XCTAssertEqual(ride(level, tapAt: [18.9]).events, [.jump, .land, .finish])
    }

    func testSideOfABlockCrashesAndTopIsSafe() {
        let level = track((.block, 20, 2), (.finish, 30, 2))
        XCTAssertEqual(ride(level).events, [.crash])
        XCTAssertEqual(ride(level, tapAt: [18.5]).events.last, .finish)
    }

    func testEarlyTapStillJumpsOnLanding() {
        let result = ride(Level(), tapAt: [10, 13.2]) { _, events in events.filter { $0 == .jump }.count == 2 }
        XCTAssertEqual(result.events, [.jump, .land, .jump])
    }

    func testLateTapJustOffAnEdgeStillJumps() {
        var level = track((.finish, 30, 2))
        for column in 20...21 { for row in 0...1 { level.paint(.air, column, row) } }
        // The back wheel leaves the edge at 20.43.
        XCTAssertEqual(ride(level, tapAt: [20.6]).events, [.jump, .land, .finish])
    }

    func testCrashRestartsQuicklyAtTheStation() {
        let result = ride(track((.spikes, 20, 2))) { _, events in events.contains(.respawn) }
        XCTAssertEqual(result.events, [.crash, .respawn])
        XCTAssertEqual(result.ride.x, 1.5)
    }

    func testCheckpointKeepsPlaceStarsAndGravity() {
        var level = track((.star, 10, 2), (.star, 34, 9), (.portal, 14, 2), (.checkpoint, 30, 9), (.spikes, 40, 9))
        for column in 12...60 { level.paint(.block, column, 10) }
        let result = ride(level) { _, events in events.contains(.respawn) }
        XCTAssertEqual(result.ride.x, 30, accuracy: 0.1)
        XCTAssertTrue(result.ride.upsideDown)
        XCTAssertEqual(result.ride.stars, [Level.index(10, 2)])
    }

    func testCheckpointInFrontOfSomethingImpossibleLetsHimOut() {
        let level = track((.checkpoint, 30, 2), (.block, 31, 2), (.block, 31, 3), (.block, 31, 4), (.block, 31, 5))
        let result = ride(level) { ride, events in events.last == .respawn && ride.x < 2 }
        XCTAssertEqual(result.ride.x, 1.5)
    }

    func testPadsAndSlimeLaunchHigherThanAJump() {
        func peak(_ level: Level, _ taps: [Double]) -> Double {
            var top = 0.0
            _ = ride(level, tapAt: taps) { ride, _ in top = max(top, ride.y); return ride.x > 26 }
            return top
        }
        let jump = peak(Level(), [20]), slime = peak(track((.slime, 20, 2)), []), pad = peak(track((.jumpPad, 20, 2)), [])
        XCTAssertGreaterThan(slime, jump + 0.7)
        XCTAssertGreaterThan(pad, slime + 0.7)
    }

    func testTilesPaintedIntoTheFloorDoNotMakeAHole() {
        let boost = ride(track((.boost, 20, 1), (.boost, 21, 1)))
        XCTAssertEqual(boost.events, [.boost, .finish])
        XCTAssertEqual(ride(track((.jumpPad, 20, 1))).events, [.pad, .land, .finish])
        XCTAssertEqual(ride(track((.slime, 20, 1))).events, [.slime, .land, .finish])
    }

    func testFallingOffEitherWayCrashesGently() {
        var pit = Level()
        for column in 20...30 { for row in 0...1 { pit.paint(.air, column, row) } }
        XCTAssertEqual(ride(pit).events, [.crash])
        XCTAssertEqual(ride(track((.portal, 20, 2))).events, [.flip(upsideDown: true), .crash])
    }

    func testAWideRowOfPortalsFlipsOnce() {
        var level = track((.portal, 20, 2), (.portal, 21, 2), (.portal, 20, 3), (.portal, 21, 3))
        for column in 18...40 { level.paint(.block, column, 10) }
        let result = ride(level) { ride, _ in ride.x > 30 }
        XCTAssertEqual(result.events, [.flip(upsideDown: true), .land])
    }

    func testStarterCoasterCanBeFinishedWithEveryStar() { checkFair(StarterLevels.starterCoaster) }
    func testGravityTrickCanBeFinishedWithEveryStar() { checkFair(StarterLevels.gravityTrick) }

    private func checkFair(_ level: Level) {
        let solved = TrackSolver(level)
        XCTAssertTrue(solved.canFinish)
        XCTAssertEqual(solved.reachableStars.count, level.starCount)
        XCTAssertGreaterThan(solved.tightestJump, 0.25, "A tap is too exact near column \(solved.tightestJumpColumn)")
    }
}
