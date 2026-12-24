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

    /// A hill of ramps from column 20: up `height`, two flat, and down again.
    private func hill(_ height: Int) -> Level {
        var level = track((.finish, 50, 2))
        for step in 0..<height {
            for (column, ramp) in [(20 + step, Tile.rampUp), (21 + 2 * height - step, .rampDown)] {
                for row in 2..<(2 + height) { level.paint(row < 2 + step ? .block : row == 2 + step ? ramp : .air, column, row) }
            }
        }
        for column in (20 + height)...(21 + height) { for row in 2..<(2 + height) { level.paint(.block, column, row) } }
        return level
    }

    func testCartRollsOverHillsWithoutLeavingTheRail() {
        for height in 1...6 {
            var top = 0.0
            let result = ride(hill(height)) { ride, events in top = max(top, ride.feet); return !events.isEmpty }
            XCTAssertEqual(result.events, [.finish], "height \(height)")
            XCTAssertEqual(top, Double(2 + height), accuracy: 0.05)
            XCTAssertEqual(result.ride.feet, 2, accuracy: 0.001)
        }
    }

    func testFastCartStaysOnHillsToo() {
        for column in 14...18 {
            var level = hill(4)
            level.paint(.boost, column, 2)
            XCTAssertEqual(ride(level).events, [.boost, .finish], "boost at \(column)")
        }
    }

    func testPointedHillAndValley() {
        let level = track((.rampUp, 20, 2), (.rampDown, 21, 2), (.rampUp, 22, 2), (.rampDown, 23, 2), (.finish, 30, 2))
        XCTAssertEqual(ride(level).events, [.finish])
    }

    func testRampsPaintedWithNothingUnderneathStillWork() {
        let level = track((.rampUp, 20, 2), (.rampUp, 21, 3), (.rampDown, 22, 3), (.rampDown, 23, 2), (.finish, 30, 2))
        XCTAssertEqual(ride(level).events, [.finish])
    }

    func testCanJumpFromAndLandOnRamps() {
        for start in stride(from: 16.0, through: 32, by: 0.25) {
            let events = ride(hill(4), tapAt: [start]).events
            XCTAssertEqual(events, [.jump, .land, .finish], "tap at \(start)")
        }
    }

    func testRampThrowsTheCartOffItsTop() {
        var top = 0.0
        let result = ride(track((.rampUp, 20, 2), (.finish, 30, 2))) { ride, events in top = max(top, ride.feet); return events.contains(.finish) }
        XCTAssertEqual(result.events, [.land, .finish])
        XCTAssertGreaterThan(top, 3.2)
    }

    func testTallEndOfARampIsAWall() {
        XCTAssertEqual(ride(track((.rampDown, 20, 2), (.finish, 30, 2))).events, [.crash])
        XCTAssertEqual(ride(track((.rampUp, 20, 2), (.rampUp, 21, 3), (.block, 22, 4), (.block, 22, 5), (.block, 22, 3))).events.first, .crash)
    }

    func testHillsWorkUpsideDown() {
        var level = track((.portal, 14, 2), (.rampUp, 24, 9), (.block, 25, 9), (.rampDown, 26, 9), (.finish, 40, 2))
        for column in 12...45 { level.paint(.block, column, 10) }
        XCTAssertEqual(ride(level).events, [.flip(upsideDown: true), .land, .finish])
    }

    func testStarterCoasterIsFair() { checkFair(StarterLevels.starterCoaster) }
    func testHappyHillsIsFair() { checkFair(StarterLevels.happyHills) }
    func testGravityTrickIsFair() { checkFair(StarterLevels.gravityTrick) }
    func testJungleBounceIsFair() { checkFair(StarterLevels.jungleBounce) }
    func testMoonRocketIsFair() { checkFair(StarterLevels.moonRocket) }
    func testNeonRushIsFair() { checkFair(StarterLevels.neonRush) }

    func testStuntShowIsFair() { checkFair(StarterLevels.stuntShow) }

    func testLoopGoesAllTheWayRoundAndCarriesOn() {
        for tile in [(20, 2), (20, 1)] {
            let level = track((.loop, tile.0, tile.1), (.star, 20, 5), (.finish, 30, 2))
            var top = 0.0, steepest = 0.0, last: (x: Double, y: Double)?
            let result = ride(level) { ride, events in
                top = max(top, ride.y)
                if let last { steepest = max(steepest, abs(ride.x - last.x), abs(ride.y - last.y)) }
                last = (ride.x, ride.y)
                return events.contains(.finish) || events.contains(.crash)
            }
            XCTAssertEqual(result.events, [.loop, .star(column: 20, row: 5), .finish])
            XCTAssertEqual(top, 2 + 2 * Ride.loopRadius - Ride.size / 2, accuracy: 0.01)
            XCTAssertLessThan(steepest, 0.1, "Jumped")
        }
    }

    func testCanJumpOverALoop() {
        XCTAssertEqual(ride(track((.loop, 20, 2), (.finish, 30, 2)), tapAt: [19]).events, [.jump, .land, .finish])
    }

    func testCannonFiresOverAWideGap() {
        for row in [1, 2] {
            var level = track((.cannon, 20, row), (.finish, 40, 2))
            for column in 22...26 { for row in 0...1 { level.paint(.air, column, row) } }
            XCTAssertEqual(ride(level).events, [.load, .fire, .land, .finish], "cannon in row \(row)")
        }
    }

    func testStuntsWorkUpsideDown() {
        var level = track((.portal, 14, 2), (.loop, 24, 9), (.cannon, 32, 9), (.finish, 60, 2))
        for column in 12...62 { level.paint(.block, column, 10) }
        XCTAssertEqual(ride(level).events, [.flip(upsideDown: true), .land, .loop, .load, .fire, .land, .finish])
    }

    func testAPortalTakesHimToItsPartner() {
        // Standing, set into the floor and hanging from a ceiling.
        for (first, second) in [((20, 2), (60, 2)), ((20, 1), (60, 1)), ((20, 2), (60, 9))] {
            var level = track((.block, 60, 10), (.warpBlue, first.0, first.1), (.warpBlue, second.0, second.1), (.spikes, 40, 2), (.finish, 80, 2))
            if second.1 != 9 { level.paint(.air, 60, 10) }
            let result = ride(level), into = Level.index(first.0, first.1), out = Level.index(second.0, second.1)
            XCTAssertEqual(result.events.filter { $0 != .land }, [.warpIn(at: into), .warpOut(at: out), .finish], "\(first) to \(second)")
            XCTAssertLessThan(Double(result.ride.ticks) * Ride.tick, 9, "It is a short cut")
        }
    }

    func testPairsOfPortalsDontMixAndOneAloneDoesNothing() {
        let level = track((.warpRed, 15, 2), (.warpBlue, 20, 2), (.warpGreen, 24, 2), (.warpGreen, 40, 2), (.warpBlue, 50, 2), (.finish, 60, 2))
        XCTAssertEqual(ride(level).events, [.warpIn(at: Level.index(20, 2)), .warpOut(at: Level.index(50, 2)), .finish])
    }

    func testAPortalGoingBackwardsLetsHimPastInTheEnd() {
        let level = track((.warpPink, 20, 6), (.warpPink, 40, 2), (.finish, 60, 2))
        let result = ride(level)
        XCTAssertEqual(result.events.filter { $0 == .warpIn(at: Level.index(40, 2)) }.count, Ride.warpTrips)
        XCTAssertEqual(result.events.last, .finish)
        XCTAssertTrue(Ghost(result.ride).works(on: level))
    }

    func testPortalsWorkUpsideDown() {
        var level = track((.portal, 14, 2), (.warpOrange, 24, 9), (.warpOrange, 50, 9), (.finish, 60, 2))
        for column in 12...62 { level.paint(.block, column, 10) }
        XCTAssertEqual(ride(level).events, [.flip(upsideDown: true), .land, .warpIn(at: Level.index(24, 9)), .warpOut(at: Level.index(50, 9)), .finish])
    }

    func testCanJumpOnTheWayOutOfAPortalInMidAir() {
        let level = track((.warpOrange, 20, 2), (.warpOrange, 40, 8), (.finish, 60, 2))
        XCTAssertEqual(ride(level, tapAt: [40.51]).events.filter { $0 != .land }, [.warpIn(at: Level.index(20, 2)), .warpOut(at: Level.index(40, 8)), .jump, .finish])
    }

    func testTunnelKeepsJumpsIn() {
        var level = track((.finish, 40, 2))
        for column in 18...30 { level.paint(.tunnel, column, 2) }
        var top = 0.0
        let result = ride(level, tapAt: [22]) { ride, events in top = max(top, ride.feet); return events.contains(.finish) }
        XCTAssertEqual(result.events, [.jump, .bonk, .land, .finish])
        XCTAssertLessThanOrEqual(top + Ride.size, 4.001)
    }

    func testLiftsCarryHimAndAreNeverInTheWay() {
        var finished = 0, high = 0.0
        // Loops on the way there make him arrive when the lifts are at different heights.
        for loops in 0...4 {
            var level = track((.finish, 80, 2))
            for column in 40...70 { level.paint(.air, column, 0); level.paint(.lift, column, 1) }
            for loop in 0..<loops { level.paint(.loop, 8 + loop * 6, 2) }
            let events = ride(level) { ride, events in
                if ride.grounded, (42...68).contains(ride.x) { high = max(high, ride.feet) }
                return events.contains(.finish) || events.contains(.crash)
            }.events
            if events.last == .finish { finished += 1 }
        }
        XCTAssertGreaterThan(finished, 0)
        XCTAssertGreaterThan(high, 3.5, "Never went up")
        XCTAssertEqual(ride(track((.lift, 20, 2), (.lift, 21, 3), (.finish, 30, 2))).events, [.finish])
    }

    private func checkFair(_ level: Level) {
        let solved = TrackSolver(level)
        XCTAssertTrue(solved.canFinish)
        XCTAssertEqual(solved.reachableStars.count, level.starCount)
        XCTAssertGreaterThan(solved.kindness, 0.25, "A tap has to be too exact")
    }

    func testGhostRidesTheSameWayAgain() throws {
        // Crashes into the spikes once, then makes it, with a lift on the way so timing matters.
        let level = track((.checkpoint, 12, 2), (.spikes, 20, 2), (.lift, 30, 2), (.portal, 50, 8), (.finish, 60, 2))
        var ride = Ride(level: level), events: [RideEvent] = []
        while ride.phase != .finished {
            if events.contains(.respawn), ride.x >= 18.9, !events.contains(.jump) { ride.press() }
            ride.advance(&events)
        }
        XCTAssertTrue(events.contains(.crash))
        let ghost = try JSONDecoder().decode(Ghost.self, from: JSONEncoder().encode(Ghost(ride)))
        XCTAssertTrue(ghost.works(on: level))
        var racer = Ghost.Racer(ghost, on: level), again: [RideEvent] = []
        for _ in 0..<ghost.ticks { racer.advance(&again) }
        XCTAssertEqual(again, events)

        var painted = level
        painted.paint(.block, 30, 1, material: 5)
        painted.decorate(3, 40, 2)
        XCTAssertTrue(ghost.works(on: painted), "Only the looks changed")
        painted.paint(.spikes, 45, 2)
        XCTAssertFalse(ghost.works(on: painted))
    }

    /// Rides, holding while `hold` says so and hopping off once at `hop`.
    private func fly(_ level: Level, hop: Double = .infinity, hold: (Ride) -> Bool = { _ in false }, watch: (Ride) -> Void = { _ in }) -> (ride: Ride, events: [RideEvent]) {
        var ride = Ride(level: level), events: [RideEvent] = []
        for _ in 0..<(240 * 60) where ride.phase != .finished {
            if hold(ride) != ride.holding { if ride.holding { ride.letGo() } else { ride.press() } }
            if ride.x >= hop, ride.flying { ride.hopOff(&events) }
            ride.advance(&events)
            watch(ride)
        }
        return (ride, events)
    }

    func testABirdHoldsToRiseAndGlidesWhenHeLetsGo() {
        for row in [1, 2] {
            // A gap far too wide to jump.
            var level = track((.bird, 20, row), (.finish, 70, 2))
            for column in 26...60 { for row in 0...1 { level.paint(.air, column, row) } }
            var top = 0.0, wasFlying = false
            let result = fly(level, hold: { $0.flying && $0.y < 8 }, watch: { top = max(top, $0.y); wasFlying = $0.flying })
            XCTAssertEqual(result.events, [.bird, .finish], "bird in row \(row)")
            XCTAssertTrue(wasFlying)
            XCTAssertEqual(top, 8, accuracy: 1)
        }
        // Letting go sinks gently to the ground and skims along it.
        let low = fly(track((.bird, 20, 2), (.finish, 60, 2)))
        XCTAssertEqual(low.events, [.bird, .finish])
        XCTAssertEqual(low.ride.y, 2 + Ride.size / 2, accuracy: 0.05)
    }

    func testABirdStaysOnTheGridAndCrashesIntoWalls() {
        var top = 0.0
        let high = fly(track((.bird, 20, 2), (.finish, 80, 2)), hold: { $0.flying }, watch: { top = max(top, $0.y) })
        XCTAssertEqual(high.events, [.bird, .finish])
        XCTAssertLessThanOrEqual(top, Double(Level.rows) - Ride.size / 2 + 0.05)
        var wall = track((.bird, 20, 2))
        for row in 2...6 { wall.paint(.block, 30, row) }
        XCTAssertEqual(ride(wall).events, [.bird, .crash])
        XCTAssertEqual(ride(track((.bird, 20, 2), (.spikes, 30, 2))).events, [.bird, .crash])
        // Up and over a hill, whether he holds or not.
        var hill = track((.bird, 10, 2), (.finish, 60, 2))
        for i in 0..<4 {
            hill.paint(.rampUp, 20 + i, 2 + i)
            hill.paint(.rampDown, 27 - i, 2 + i)
            for row in 2..<(2 + i) { hill.paint(.block, 20 + i, row); hill.paint(.block, 27 - i, row) }
        }
        XCTAssertEqual(fly(hill).events, [.bird, .finish])
    }

    func testHoppingOffTurnsHimBackIntoACart() {
        let result = fly(track((.bird, 20, 2), (.finish, 60, 2)), hop: 32, hold: { $0.flying && $0.y < 6 })
        XCTAssertEqual(result.events.prefix(3), [.bird, .hopOff, .land])
        XCTAssertFalse(result.ride.flying)
        // Straight away, while he is still touching it: it doesn't take him back.
        XCTAssertEqual(fly(track((.bird, 20, 2), (.finish, 60, 2)), hop: 20).events, [.bird, .hopOff, .land, .finish])
        // He can jump again afterwards.
        XCTAssertTrue(fly(track((.bird, 20, 2), (.finish, 60, 2)), hop: 25, hold: { $0.x > 45 }).events.contains(.jump))
    }

    func testABirdFliesTheRightWayUpEvenUpsideDown() {
        var level = track((.portal, 14, 2), (.bird, 24, 9), (.finish, 60, 2))
        for column in 12...60 { level.paint(.block, column, 10) }
        var low = 99.0
        let result = fly(level, watch: { if $0.flying { low = min(low, $0.y) } })
        XCTAssertEqual(result.events, [.flip(upsideDown: true), .land, .bird, .finish])
        XCTAssertLessThan(low, 3, "Letting go sinks down the screen")
        XCTAssertGreaterThan(fly(level, hold: { $0.flying }).ride.y, 9, "Holding stays up")
    }

    func testAFlagBringsTheBirdBackInTheAir() {
        let level = track((.bird, 20, 2), (.checkpoint, 30, 2), (.block, 40, 2), (.block, 40, 3), (.finish, 60, 2))
        var crashed = false
        let result = fly(level, hold: { ride in
            if case .crashed = ride.phase { crashed = true }
            return ride.flying && ride.y < (crashed ? 7 : ride.x < 31 ? 6 : 0)
        })
        XCTAssertEqual(result.events, [.bird, .checkpoint(column: 30), .crash, .respawn, .finish])
        XCTAssertTrue(result.ride.flying)
    }

    func testTheGhostFliesTheSameWay() throws {
        let level = track((.bird, 20, 2), (.checkpoint, 30, 2), (.block, 40, 2), (.block, 40, 3), (.bird, 70, 2), (.finish, 100, 2))
        var crashes = 0
        let result = fly(level, hop: 50, hold: { ride in
            if case .crashed = ride.phase { crashes = 1 }
            return ride.x > 18 && ride.y < (crashes == 1 ? 7 : ride.x < 31 ? 6 : 0)
        })
        XCTAssertTrue(result.events.contains(.crash))
        XCTAssertTrue(result.events.contains(.hopOff))
        let ghost = try JSONDecoder().decode(Ghost.self, from: JSONEncoder().encode(Ghost(result.ride)))
        XCTAssertTrue(ghost.works(on: level))
        var racer = Ghost.Racer(ghost, on: level), again: [RideEvent] = []
        for _ in 0..<ghost.ticks { racer.advance(&again) }
        XCTAssertEqual(again, result.events)
        XCTAssertNil(Ghost(ride(track((.finish, 30, 2))).ride).inputs, "Nothing extra on tracks without a bird")
        // One saved before there were birds.
        let old = try JSONDecoder().decode(Ghost.self, from: Data(#"{"track":1,"taps":[5],"ticks":9,"stars":0}"#.utf8))
        XCTAssertEqual(old.taps, [5])
    }

    func testFasterRideBeatsTheGhost() {
        func ghost(_ taps: [Double], _ level: Level) -> Ghost { Ghost(ride(level, tapAt: taps).ride) }
        let level = track((.loop, 20, 2), (.star, 40, 5), (.finish, 60, 2))
        let slow = ghost([], level), fast = ghost([19], level), starry = ghost([19, 39], level)
        XCTAssertTrue(slow.isBeaten(by: fast))
        XCTAssertFalse(fast.isBeaten(by: slow))
        XCTAssertTrue(fast.isBeaten(by: starry), "Just as fast, with more stars")
        XCTAssertFalse(fast.isBeaten(by: fast))
    }

    func testSurprisesGoOffOnceAndNeverChangeTheRide() {
        for tile in Tile.surprises {
            for row in [1, 2] {
                let level = track((.checkpoint, 12, 2), (tile, 20, row), (.spikes, 26, 2), (.finish, 40, 2))
                var ride = Ride(level: level), events: [RideEvent] = []
                while ride.phase != .finished {
                    if events.contains(.respawn), ride.x >= 24.9, !events.contains(.jump) { ride.press() }
                    ride.advance(&events)
                }
                XCTAssertEqual(events, [.checkpoint(column: 12), .surprise(tile, column: 20, row: row), .crash, .respawn, .jump, .land, .finish], "\(tile) in row \(row)")
                if row == 2 { XCTAssertTrue(Ghost(ride).works(on: track((.checkpoint, 12, 2), (.spikes, 26, 2), (.finish, 40, 2)))) }
            }
        }
    }
}
