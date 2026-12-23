import Foundation

enum RideEvent: Equatable {
    case jump, land, pad, slime, boost, bonk
    case flip(upsideDown: Bool)
    case star(column: Int, row: Int)
    case checkpoint(column: Int)
    case crash, respawn, finish
}

/// The whole ride simulation. It knows nothing about the screen, so tests can run it on its own.
///
/// Distances are in tiles and times in seconds. Vertical positions are "local": measured from whichever
/// side gravity pulls towards, so riding on the ceiling is the same code as riding on the floor.
struct Ride {
    // MARK: Feel. These numbers decide how the game plays.
    static let tick = 1.0 / 240
    static let size = 0.86
    static let speed = 6.0
    static let boostedSpeed = 9.0
    static let boostTime = 0.9
    static let gravity = 50.0
    static let jumpSpeed = 15.5
    static let slimeSpeed = 18.5
    static let padSpeed = 21.5
    static let fallLimit = 24.0
    /// A tap this long before landing still counts.
    static let tapMemory = 0.16
    /// A tap this long after rolling off an edge still counts.
    static let edgeGrace = 0.11
    /// Clipping the corner of a block by less than this slides over it instead of crashing.
    static let cornerHelp = 0.34
    /// How far the wheels can be from a ramp and still be rolling on it. More than one tick of travel.
    static let rampReach = 0.1
    static let crashPause = 0.4
    static let startPause = 0.6

    enum Phase: Equatable { case waiting(Double), rolling, crashed(Double), finished }

    private struct Spawn {
        var x = 1.5
        var feet = Double(Level.groundRows)
        var upsideDown = false
        var boost = 0.0
        var stars: Set<Int> = []
        var checkpoints: Set<Int> = []
    }

    let level: Level
    // Worked out once, because the ride asks about them hundreds of times a second.
    private let solid: [Bool]
    private let sunk: [Bool]
    private let hanging: [Bool]
    private let finishColumns: Set<Int>
    private let checkpointColumns: Set<Int>

    private(set) var phase = Phase.waiting(Ride.startPause)
    private(set) var x: Double
    /// Height of the wheels above the side gravity pulls towards.
    private(set) var feet: Double
    private(set) var climb = 0.0
    private(set) var upsideDown = false
    private(set) var grounded = true
    /// 1 while rolling up a ramp, -1 while rolling down one.
    private(set) var slope = 0
    private(set) var boost = 0.0
    private(set) var stars: Set<Int> = []
    private(set) var checkpoints: Set<Int> = []

    private var tap = 0.0
    private var grace = 0.0
    private var touchingPortal = false
    private var touchingBoost = false
    private var checkpointPending = false
    private var spawn = Spawn()
    private var sinceSpawn = 0.0
    private var quickCrashes = 0

    init(level: Level) {
        self.level = level
        var solid = Array(repeating: false, count: Level.columns * Level.rows)
        var sunk = solid, hanging = solid
        var finishes = Set<Int>(), checkpoints = Set<Int>()
        for column in 0..<Level.columns {
            for row in 0..<Level.rows {
                let index = Level.index(column, row)
                solid[index] = level.isSolid(column, row)
                sunk[index] = level.isSunk(column, row)
                hanging[index] = level.hangs(column, row)
                if level[column, row] == .finish { finishes.insert(column) }
                if level[column, row] == .checkpoint { checkpoints.insert(column) }
            }
        }
        self.solid = solid
        self.sunk = sunk
        self.hanging = hanging
        finishColumns = finishes
        checkpointColumns = checkpoints
        x = spawn.x
        feet = spawn.feet
    }

    /// Centre of the cart, measured from the bottom of the grid.
    var y: Double {
        let local = feet + Self.size / 2
        return upsideDown ? Double(Level.rows) - local : local
    }

    var currentSpeed: Double { boost > 0 ? Self.boostedSpeed : Self.speed }

    mutating func press() {
        if phase == .rolling { tap = Self.tapMemory }
    }

    /// Moves the ride on by one tick and adds whatever happened to `events`.
    mutating func advance(_ events: inout [RideEvent]) {
        let dt = Self.tick
        switch phase {
        case .finished:
            return
        case .waiting(let left):
            phase = left > dt ? .waiting(left - dt) : .rolling
            return
        case .crashed(let left):
            if left > dt { phase = .crashed(left - dt) } else { respawn(&events) }
            return
        case .rolling:
            break
        }

        sinceSpawn += dt
        boost = max(0, boost - dt)
        if tap > 0 && (grounded || grace > 0) {
            climb = Self.jumpSpeed
            grounded = false
            slope = 0
            tap = 0
            grace = 0
            events.append(.jump)
        }
        tap = max(0, tap - dt)
        grace = max(0, grace - dt)

        x += currentSpeed * dt
        guard clearAhead() else { return crash(&events) }
        moveVertically(dt, &events)
        guard touchTiles(&events) else { return crash(&events) }
        if feet < -1.5 { return crash(&events) }
        passFlags(&events)
    }

    // MARK: Movement

    private func row(_ local: Int) -> Int { upsideDown ? Level.rows - 1 - local : local }

    private func isSolid(_ column: Int, _ local: Int) -> Bool {
        let row = row(local)
        return Level.contains(column, row) && solid[Level.index(column, row)]
    }

    private func cells(_ low: Double, _ high: Double) -> ClosedRange<Int> {
        let first = Int((low + 0.001).rounded(.down))
        return first...max(first, Int((high - 0.001).rounded(.down)))
    }

    /// The ramp in a square, if it is one the cart can ride with gravity the way it is now.
    private func ramp(_ column: Int, _ local: Int) -> Tile? {
        let row = row(local), tile = level[column, row]
        return tile.isRamp && hanging[Level.index(column, row)] == upsideDown ? tile : nil
    }

    /// The back of a ramp, met the wrong way up, is just a block.
    private func isBlock(_ column: Int, _ local: Int) -> Bool {
        isSolid(column, local) || (level[column, row(local)].isRamp && ramp(column, local) == nil)
    }

    private var middle: Int { Int(x.rounded(.down)) }

    /// Would this square stop the cart? The cart is a box but ramps are measured under its middle, so its
    /// corners dip into the blocks a ramp leads on to or off. Those don't count.
    private func isWall(_ column: Int, _ local: Int, feet: Double) -> Bool {
        switch ramp(column, local) {
        case .rampUp:
            return feet < Double(local) - 0.001 && ramp(column - 1, local - 1) != .rampUp
        case .rampDown:
            return column > middle && ramp(column - 1, local) != .rampUp
        default:
            guard isBlock(column, local) else { return false }
            return ramp(column - 1, local) != .rampUp && !(column < middle && ramp(column + 1, local) == .rampDown)
        }
    }

    /// Does this square have a flat top that the wheels can rest on?
    private func isFloor(_ column: Int, _ local: Int) -> Bool {
        if ramp(column, local) == .rampDown { return column > middle }
        return isBlock(column, local) && !(column < middle && ramp(column + 1, local) == .rampDown)
    }

    /// The height of the ramp under the middle of the cart, or of the block it has just rolled on to.
    private func rampHeight(near feet: Double, reach: Double) -> (height: Double, slope: Int)? {
        let across = x - Double(middle)
        var best: (height: Double, slope: Int)?
        for local in Int((feet - reach).rounded(.down)) - 1...Int((feet + reach).rounded(.down)) {
            let found: (height: Double, slope: Int)
            switch ramp(middle, local) {
            case .rampUp: found = (Double(local) + across, 1)
            case .rampDown: found = (Double(local + 1) - across, -1)
            default:
                guard isBlock(middle, local),
                      ramp(middle - 1, local) == .rampUp || ramp(middle - 1, local + 1) == .rampDown,
                      !isBlock(middle, local + 1), ramp(middle, local + 1) == nil else { continue }
                found = (Double(local + 1), 0)
            }
            if abs(found.height - feet) <= reach, found.height > best?.height ?? -.infinity { best = found }
        }
        return best
    }

    private var columnsUnderCart: ClosedRange<Int> { cells(x - Self.size / 2, x + Self.size / 2) }

    private func fits(atFeet feet: Double) -> Bool {
        for column in columnsUnderCart {
            for local in cells(feet, feet + Self.size) where isWall(column, local, feet: feet) { return false }
        }
        return true
    }

    /// Checks the front of the cart. Small corner clips are forgiven; anything else is a crash.
    private mutating func clearAhead() -> Bool {
        if fits(atFeet: feet) { return true }
        let front = columnsUnderCart.upperBound
        for local in cells(feet, feet + Self.size) where isWall(front, local, feet: feet) {
            let top = Double(ramp(front, local) == .rampUp ? local : local + 1), bottom = Double(local)
            if top - feet <= Self.cornerHelp, fits(atFeet: top) {
                feet = top
                climb = max(climb, 0)
                return true
            }
            if feet + Self.size - bottom <= Self.cornerHelp, fits(atFeet: bottom - Self.size) {
                feet = bottom - Self.size
                climb = min(climb, 0)
                return true
            }
        }
        return false
    }

    private mutating func moveVertically(_ dt: Double, _ events: inout [RideEvent]) {
        climb = max(climb - Self.gravity * dt, -Self.fallLimit)
        let next = feet + climb * dt
        let wasOn = slope
        slope = 0
        // On the ground, stay glued to a ramp. In the air, land when it comes up to meet the wheels.
        if let ramp = rampHeight(near: feet, reach: grounded ? Self.rampReach : Self.rampReach * 2),
           grounded ? climb <= 0 : ramp.height >= next {
            if !grounded { events.append(.land) }
            feet = ramp.height
            slope = ramp.slope
            climb = 0
            grounded = true
            return
        }
        if climb <= 0 {
            let under = Int((next + 0.0001).rounded(.down))
            let top = Double(under + 1)
            // `next` has just gone below the top of a block that the wheels were above.
            let landing = top - feet <= 0.0001 && columnsUnderCart.contains { isFloor($0, under) }
            // Exactly level with a surface: `under` is the open cell, so look at the one beneath it.
            let resting = next - Double(under) <= 0.0002 && columnsUnderCart.contains { isFloor($0, under - 1) }
            if landing || resting {
                feet = landing ? top : Double(under)
                climb = 0
                if !grounded { events.append(.land) }
                grounded = true
                return
            }
            if grounded {
                grace = Self.edgeGrace
                // Rolling off the top of a ramp throws the cart into the air.
                if wasOn == 1 { climb = currentSpeed }
            }
            grounded = false
            feet = max(next, feet + climb * dt)
        } else {
            grounded = false
            let head = Int((next + Self.size).rounded(.down))
            if columnsUnderCart.contains(where: { isWall($0, head, feet: feet) }) {
                feet = Double(head) - Self.size
                climb = 0
                events.append(.bonk)
            } else {
                feet = next
            }
        }
    }

    private mutating func launch(_ speed: Double) {
        climb = speed
        grounded = false
        slope = 0
        grace = 0
        tap = 0
    }

    // MARK: Tiles

    /// Applies every tile the cart is touching. Returns false if one of them was spikes.
    private mutating func touchTiles(_ events: inout [RideEvent]) -> Bool {
        let half = Self.size / 2
        var portal = false, boosting = false
        var launchSpeed = 0.0
        // Reaches slightly below the wheels, so tiles sunk into the floor are felt too.
        for local in cells(feet - 0.04, feet + Self.size) {
            for column in columnsUnderCart {
                let row = row(local)
                let tile = level[column, row]
                if tile == .air || tile == .block || tile.isRamp { continue }
                let index = Level.index(column, row)
                let below = Double(local + 1) <= feet + 0.001
                let onFloorSide = hanging[index] == upsideDown
                // Height of the wheels, and of the roof, within this square.
                let low = feet - Double(local), high = low + Self.size

                switch tile {
                case .spikes where !below:
                    let left = Double(column) + 0.28, right = Double(column) + 0.72
                    let across = x + half - 0.05 > left && x - half + 0.05 < right
                    if across && (onFloorSide ? low < 0.45 : high > 0.55) { return false }
                case .slime:
                    if climb <= 0 { launchSpeed = max(launchSpeed, Self.slimeSpeed) }
                case .jumpPad:
                    let touching = below ? sunk[index] : onFloorSide && low < 0.4
                    if touching && climb <= 0 { launchSpeed = max(launchSpeed, Self.padSpeed) }
                case .boost:
                    if !below || sunk[index] { boosting = true }
                case .portal where !below:
                    portal = true
                case .star where !below:
                    if stars.insert(index).inserted {
                        events.append(.star(column: column, row: row))
                    }
                default:
                    break
                }
            }
        }

        if launchSpeed > 0 {
            events.append(launchSpeed == Self.padSpeed ? .pad : .slime)
            launch(launchSpeed)
        }
        if boosting {
            boost = Self.boostTime
            if !touchingBoost { events.append(.boost) }
        }
        // A group of portals side by side counts as one, however it was painted.
        if portal && !touchingPortal { flip(&events) }
        touchingBoost = boosting
        touchingPortal = portal
        return true
    }

    private mutating func flip(_ events: inout [RideEvent]) {
        feet = Double(Level.rows) - feet - Self.size
        climb = -climb * 0.35
        upsideDown.toggle()
        grounded = false
        slope = 0
        grace = 0
        events.append(.flip(upsideDown: upsideDown))
    }

    /// Flags work at any height, so a big bounce can't carry him over the finish.
    private mutating func passFlags(_ events: inout [RideEvent]) {
        let column = Int(x)
        if finishColumns.contains(column) || column >= Level.columns {
            phase = .finished
            events.append(.finish)
            return
        }
        if checkpointColumns.contains(column), checkpoints.insert(column).inserted {
            checkpointPending = true
            events.append(.checkpoint(column: column))
        }
        // Saved at the next landing, so he never comes back in mid-air.
        if checkpointPending && grounded {
            checkpointPending = false
            quickCrashes = 0
            spawn = Spawn(x: x, feet: feet, upsideDown: upsideDown, boost: boost, stars: stars, checkpoints: checkpoints)
        }
    }

    // MARK: Crashing

    private mutating func crash(_ events: inout [RideEvent]) {
        phase = .crashed(Self.crashPause)
        events.append(.crash)
        // A checkpoint right in front of something impossible would trap him, so after three
        // very quick crashes the ride goes back to the station.
        quickCrashes = sinceSpawn < 1.2 ? quickCrashes + 1 : 0
        if quickCrashes >= 3 {
            quickCrashes = 0
            spawn = Spawn()
        }
    }

    private mutating func respawn(_ events: inout [RideEvent]) {
        x = spawn.x
        feet = spawn.feet
        upsideDown = spawn.upsideDown
        boost = spawn.boost
        stars = spawn.stars
        checkpoints = spawn.checkpoints
        climb = 0
        grounded = true
        slope = 0
        tap = 0
        grace = 0
        touchingPortal = false
        touchingBoost = false
        checkpointPending = false
        sinceSpawn = 0
        phase = .rolling
        events.append(.respawn)
    }
}
