import Foundation

enum RideEvent: Equatable {
    case jump, land, pad, slime, boost, bonk
    case flip(upsideDown: Bool)
    case star(column: Int, row: Int)
    case checkpoint(column: Int)
    case loop, load, fire
    /// Turned into a bird, and back into a cart.
    case bird, hopOff
    /// Into one portal and out of its partner. Both are places in the grid.
    case warpIn(at: Int), warpOut(at: Int)
    case surprise(Tile, column: Int, row: Int)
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
    /// From the rail at the bottom of a loop to its middle.
    static let loopRadius = 2.2
    static let cannonPause = 0.7
    /// Long enough for the view to get to the other portal before he does.
    static let warpPause = 0.45
    /// How many times one portal takes him before letting him past. Without this, one that sends him backwards could
    /// go round for ever.
    static let warpTrips = 3
    static let cannonSpeed = 24.0
    static let cannonBoost = 1.0
    /// How far lifts go up, and how long they take to come back down again.
    static let liftReach = 2.0
    static let liftTime = 3.2
    /// How fast a bird goes up while he holds, and sinks when he lets go, and how quickly it changes its mind.
    static let flyUp = 6.5
    static let glideDown = 4.0
    static let flyPull = 34.0
    static let hopSpeed = 9.0
    static let crashPause = 0.4
    static let startPause = 0.6

    enum Phase: Equatable { case waiting(Double), rolling, crashed(Double), finished }

    /// While one of these is going on, it moves the cart and taps wait.
    enum Stunt: Equatable {
        /// `angle` goes from 0 at the bottom to a full turn. `base` is the height of the rail at the bottom.
        case loop(center: Double, base: Double, angle: Double)
        case cannon(Double)
        case warp(to: Int, left: Double)
    }

    /// What his fingers did, for the ghost.
    enum Input: Int { case press, letGo, hopOff }

    private struct Spawn {
        var x = 1.5
        var feet = Double(Level.groundRows)
        var upsideDown = false
        var boost = 0.0
        var stars: Set<Int> = []
        var checkpoints: Set<Int> = []
        var flying = false
    }

    let level: Level
    // Worked out once, because the ride asks about them hundreds of times a second.
    private let solid: [Bool]
    private let sunk: [Bool]
    private let hanging: [Bool]
    private let finishColumns: Set<Int>
    private let checkpointColumns: Set<Int>
    /// The rows with lifts in, for each column that has any.
    private let lifts: [Int: [Int]]
    /// The portals in each column: where each is, the rows it opens on to, and its partner.
    private let warps: [Int: [Warp]]
    private struct Warp { let index: Int, rows: ClosedRange<Int>, partner: Int }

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

    private(set) var stunt: Stunt?
    /// Surprises that have gone off. Only once a ride, even if he crashes and comes back.
    private(set) var popped: Set<Int> = []
    /// Ticks since PLAY.
    private(set) var ticks = 0
    /// The ticks he tapped at, to ride it again as a ghost.
    private(set) var taps: [Int] = []
    /// Everything his fingers did, each as its tick and what it was. Only a bird needs more than the taps.
    private(set) var inputs: [Int] = []

    /// He is a bird: holding goes up and letting go glides down.
    private(set) var flying = false
    private(set) var holding = false
    /// The bird he just hopped off, so it doesn't take him straight back.
    private var touchingBird = false

    private(set) var onLift = false
    /// The portal he just came out of, so it doesn't take him straight back.
    private var spentWarp: Int?
    private var trips: [Int: Int] = [:]
    /// The cannon he was just fired from, so it doesn't swallow him again on the way out.
    private var spentCannon: Int?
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
        var finishes = Set<Int>(), checkpoints = Set<Int>(), lifts: [Int: [Int]] = [:]
        for column in 0..<Level.columns {
            for row in 0..<Level.rows {
                let index = Level.index(column, row)
                solid[index] = level.isSolid(column, row)
                sunk[index] = level.isSunk(column, row)
                hanging[index] = level.hangs(column, row)
                if level[column, row] == .finish { finishes.insert(column) }
                if level[column, row] == .checkpoint { checkpoints.insert(column) }
                if level[column, row] == .lift { lifts[column, default: []].append(row) }
            }
        }
        self.solid = solid
        self.sunk = sunk
        self.hanging = hanging
        finishColumns = finishes
        checkpointColumns = checkpoints
        self.lifts = lifts
        var warps: [Int: [Warp]] = [:]
        for index in level.tiles.indices where level.tiles[index].isWarp {
            guard let partner = level.partner(ofWarpAt: index) else { continue }
            let column = index % Level.columns
            warps[column, default: []].append(Warp(index: index, rows: level.warpRows(column, index / Level.columns), partner: partner))
        }
        self.warps = warps
        x = spawn.x
        feet = spawn.feet
    }

    /// Centre of the cart, measured from the bottom of the grid.
    var y: Double {
        let local = feet + Self.size / 2
        return upsideDown ? Double(Level.rows) - local : local
    }

    var currentSpeed: Double { boost > 0 ? Self.boostedSpeed : Self.speed }

    /// Seconds since PLAY.
    private var time: Double { Double(ticks) * Self.tick }

    /// How far up the lifts are now.
    var liftHeight: Double { Self.liftReach * (1 - cos(2 * .pi * time / Self.liftTime)) / 2 }

    /// What the camera should follow: going round a loop shouldn't make it sway.
    var focus: Double {
        if case .loop(let center, _, _) = stunt { return center }
        return x
    }

    mutating func press() {
        guard phase == .rolling else { return }
        tap = Self.tapMemory
        holding = true
        taps.append(ticks)
        note(.press)
    }

    mutating func letGo() {
        guard holding else { return }
        holding = false
        note(.letGo)
    }

    /// Back into the cart, with a little hop.
    mutating func hopOff(_ events: inout [RideEvent]) {
        guard flying, phase == .rolling, stunt == nil else { return }
        flying = false
        climb = upsideDown ? 0 : Self.hopSpeed
        note(.hopOff)
        events.append(.hopOff)
    }

    private mutating func note(_ input: Input) { inputs.append(ticks * 3 + input.rawValue) }

    /// Moves the ride on by one tick and adds whatever happened to `events`.
    mutating func advance(_ events: inout [RideEvent]) {
        let dt = Self.tick
        if phase != .finished { ticks += 1 }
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
        if let stunt {
            tap = max(0, tap - dt)
            return perform(stunt, dt, &events)
        }
        if flying {
            grounded = false
            grace = 0
            tap = 0
        }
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

        let before = x
        x += currentSpeed * dt
        guard clearAhead() else { return crash(&events) }
        moveVertically(dt, &events)
        guard touchTiles(&events) else { return crash(&events) }
        if stunt == nil, !warps.isEmpty, enterWarp(&events) { return }
        if feet < -1.5 { return crash(&events) }
        passFlags(&events)
        if phase == .rolling, stunt == nil, grounded, !onLift { enterLoop(from: before, &events) }
    }

    // MARK: Stunts

    private mutating func enterLoop(from before: Double, _ events: inout [RideEvent]) {
        let center = Double(middle) + 0.5, local = Int(feet.rounded())
        guard before < center, x >= center, slope == 0 else { return }
        let below = row(local - 1)
        guard level[middle, row(local)] == .loop
            || (level[middle, below] == .loop && sunk[Level.index(middle, below)]) else { return }
        x = center
        stunt = .loop(center: center, base: feet, angle: 0)
        grounded = false
        events.append(.loop)
    }

    private mutating func perform(_ now: Stunt, _ dt: Double, _ events: inout [RideEvent]) {
        switch now {
        case .loop(let center, let base, let angle):
            let reach = Self.loopRadius - Self.size / 2
            let next = angle + currentSpeed * 1.25 / reach * dt
            if next >= 2 * .pi {
                (x, feet, climb, grounded, stunt) = (center, base, 0, true, nil)
                return
            }
            x = center + reach * sin(next)
            feet = base + reach * (1 - cos(next))
            stunt = .loop(center: center, base: base, angle: next)
            for row in cells(y - Self.size / 2, y + Self.size / 2) {
                for column in columnsUnderCart { collect(column, row, &events) }
            }
        case .cannon(let left):
            if left > dt { stunt = .cannon(left - dt); return }
            stunt = nil
            launch(Self.cannonSpeed)
            boost = Self.cannonBoost
            events.append(.fire)
        case .warp(let to, let left):
            if left > dt { stunt = .warp(to: to, left: left - dt); return }
            stunt = nil
            events.append(.warpOut(at: to))
        }
    }

    /// Takes him into a portal once his middle is in it. He is moved to the other one at once, and waits there.
    private mutating func enterWarp(_ events: inout [RideEvent]) -> Bool {
        if let spent = spentWarp, spent % Level.columns != middle { spentWarp = nil }
        guard x >= Double(middle) + 0.5, let here = warps[middle] else { return false }
        for warp in here where warp.index != spentWarp && trips[warp.index, default: 0] < Self.warpTrips {
            guard y > Double(warp.rows.lowerBound), y < Double(warp.rows.upperBound + 1) else { continue }
            let column = warp.partner % Level.columns, rows = level.warpRows(column, warp.partner / Level.columns)
            trips[warp.index, default: 0] += 1
            spentWarp = warp.partner
            x = Double(column) + 0.5
            feet = Double(upsideDown ? Level.rows - 1 - rows.upperBound : rows.lowerBound)
            climb = 0
            // Even in mid-air, so a quick tap on the way out still jumps.
            grounded = true
            slope = 0
            onLift = false
            tap = 0
            stunt = .warp(to: warp.partner, left: Self.warpPause)
            events.append(.warpIn(at: warp.index))
            return true
        }
        return false
    }

    private mutating func collect(_ column: Int, _ row: Int, _ events: inout [RideEvent]) {
        let tile = level[column, row]
        if tile.isSurprise, popped.insert(Level.index(column, row)).inserted { events.append(.surprise(tile, column: column, row: row)) }
        if tile == .star, stars.insert(Level.index(column, row)).inserted { events.append(.star(column: column, row: row)) }
    }

    /// The top of the highest lift the wheels could be on. Lifts only hold him up; they are never in the way.
    private var liftTop: Double? {
        guard !lifts.isEmpty else { return nil }
        let up = liftHeight
        var best: Double?
        for column in columnsUnderCart {
            for row in lifts[column] ?? [] {
                let top = upsideDown ? Double(Level.rows - row) - 0.5 - up : Double(row + 1) + up
                if top - feet <= Self.cornerHelp, top > best ?? -.infinity { best = top }
            }
        }
        return best
    }

    /// Would going up to `next` hit the roof of a tunnel he is inside?
    private func tunnelRoof(_ next: Double) -> Double? {
        for column in columnsUnderCart {
            for local in Int(feet.rounded(.down)) - 1...Int(feet.rounded(.down)) where level[column, row(local)] == .tunnel {
                let roof = Double(local + 2)
                if level[column, row(local + 1)] != .tunnel, feet + Self.size <= roof + 0.001, next + Self.size > roof { return roof }
            }
        }
        return nil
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
        if flying {
            // Up is always up the screen, even where gravity is upside down.
            let wanted = (holding ? Self.flyUp : -Self.glideDown) * (upsideDown ? -1 : 1), step = Self.flyPull * dt
            climb += max(-step, min(step, wanted - climb))
            // There is no flying out of the top of the grid.
            let top = Double(Level.rows) - Self.size
            if feet >= top, climb > 0 { climb = 0 }
            if upsideDown, feet <= 0, climb < 0 { climb = 0 }
        } else {
            climb = max(climb - Self.gravity * dt, -Self.fallLimit)
        }
        let next = feet + climb * dt
        let wasOn = slope, wasOnLift = onLift
        slope = 0
        onLift = false
        if climb <= 0, let top = liftTop, wasOnLift ? abs(top - feet) <= 0.1 : next <= top {
            if !grounded, !flying { events.append(.land) }
            feet = top
            climb = 0
            grounded = true
            onLift = true
            return
        }
        // On the ground, stay glued to a ramp. In the air, land when it comes up to meet the wheels.
        if let ramp = rampHeight(near: feet, reach: grounded ? Self.rampReach : Self.rampReach * 2),
           grounded ? climb <= 0 : ramp.height >= next {
            if !grounded, !flying { events.append(.land) }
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
                if !grounded, !flying { events.append(.land) }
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
                if !flying { events.append(.bonk) }
            } else if let roof = tunnelRoof(next) {
                feet = roof - Self.size
                climb = 0
                if !flying { events.append(.bonk) }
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
        var portal = false, boosting = false, bird = false
        var launchSpeed = 0.0
        var cannon: (index: Int, local: Int)?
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
                case .bird:
                    if !below || sunk[index] { bird = true }
                case .portal where !below:
                    portal = true
                case .star where !below:
                    collect(column, row, &events)
                case let tile where tile.isSurprise && (!below || sunk[index]):
                    collect(column, row, &events)
                case .cannon:
                    if below ? sunk[index] : !sunk[index] { cannon = (index, below ? local + 1 : local) }
                default:
                    break
                }
            }
        }

        if let cannon {
            if cannon.index != spentCannon, cannon.index % Level.columns == middle {
                x = Double(middle) + 0.5
                feet = Double(cannon.local)
                climb = 0
                grounded = false
                slope = 0
                onLift = false
                stunt = .cannon(Self.cannonPause)
                spentCannon = cannon.index
                events.append(.load)
                return true
            }
        } else { spentCannon = nil }
        if launchSpeed > 0 {
            events.append(launchSpeed == Self.padSpeed ? .pad : .slime)
            launch(launchSpeed)
        }
        if boosting {
            boost = Self.boostTime
            if !touchingBoost { events.append(.boost) }
        }
        if bird, !touchingBird, !flying {
            flying = true
            grounded = false
            slope = 0
            onLift = false
            events.append(.bird)
        }
        touchingBird = bird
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
        // Saved at the next landing, so he never comes back in mid-air. A bird can come back anywhere.
        if checkpointPending && (flying || (grounded && !onLift)) {
            checkpointPending = false
            quickCrashes = 0
            spawn = Spawn(x: x, feet: feet, upsideDown: upsideDown, boost: boost, stars: stars, checkpoints: checkpoints, flying: flying)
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
        flying = spawn.flying
        touchingBird = false
        climb = 0
        grounded = true
        slope = 0
        tap = 0
        grace = 0
        stunt = nil
        onLift = false
        spentCannon = nil
        spentWarp = nil
        trips = [:]
        touchingPortal = false
        touchingBoost = false
        checkpointPending = false
        sinceSpawn = 0
        phase = .rolling
        events.append(.respawn)
    }
}
