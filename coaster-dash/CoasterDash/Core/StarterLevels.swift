/// The built-in tracks, easiest first. RideTests proves each can be finished and every star reached.
enum StarterLevels {
    static let starterCoaster: Level = {
        var track = Level(theme: .park)
        track.stars((8, 2), (9, 2), (10, 2))
        // First hop: a low hill.
        track.fill(.block, 16...20, 2...2)
        track.stars((17, 4), (18, 4))
        track.paint(.spikes, 26, 2)
        track.stars((26, 5))
        // Jump pad up to the big hill, then down the steps.
        track.paint(.jumpPad, 32, 2)
        track.stars((33, 5), (34, 6))
        track.fill(.block, 35...42, 2...4)
        track.fill(.block, 43...45, 2...3)
        track.fill(.block, 46...48, 2...2)
        track.paint(.checkpoint, 52, 2)
        // Three slimes in a row bounce him along.
        track.paint(.slime, 57, 2)
        track.stars((58, 5))
        track.paint(.slime, 61, 2)
        track.stars((62, 5))
        track.paint(.slime, 65, 2)
        track.stars((66, 5))
        track.fill(.air, 75...76, 0...1)
        track.stars((75, 4))
        // Two steps up, then the fast bit home.
        track.fill(.block, 82...92, 2...2)
        track.fill(.block, 87...92, 3...3)
        track.paint(.boost, 95, 2)
        track.stars((97, 2), (98, 2), (99, 2), (100, 2))
        track.paint(.finish, 106, 2)
        return track
    }()

    /// Almost all riding: hills, one spike, and a ramp that throws him over a gap.
    static let happyHills: Level = {
        var track = Level(theme: .park)
        track.hill(8, height: 2, top: 3)
        track.stars((11, 4), (12, 4))
        track.hill(19, height: 3, top: 2)
        track.stars((22, 5), (23, 5))
        track.paint(.spikes, 33, 2)
        track.stars((33, 5))
        track.hill(38, height: 5, top: 3)
        track.stars((43, 7), (44, 7), (45, 7), (48, 4), (50, 2))
        track.paint(.checkpoint, 54, 2)
        track.climb(59, height: 2)
        track.fill(.air, 61...62, 0...1)
        track.stars((61, 4), (62, 4))
        track.hill(69, height: 2, top: 1)
        track.hill(74, height: 2, top: 1)
        track.hill(79, height: 2, top: 1)
        track.stars((71, 4), (76, 4), (81, 4))
        track.paint(.boost, 86, 2)
        track.stars((89, 2), (90, 2), (91, 2))
        track.paint(.finish, 97, 2)
        return track
    }()

    static let gravityTrick: Level = {
        var track = Level(theme: .space)
        track.stars((8, 2), (9, 2))
        // Up to the ceiling, with nothing underneath.
        track.fill(.portal, 14...14, 2...4)
        track.fill(.block, 13...45, 10...11)
        track.fill(.air, 20...40, 0...1)
        track.stars((20, 9), (21, 9))
        track.paint(.spikes, 27, 9)
        track.stars((27, 6))
        track.paint(.boost, 33, 9)
        track.stars((35, 9), (36, 9), (37, 9))
        track.fill(.portal, 43...43, 7...9)
        track.paint(.checkpoint, 50, 2)
        track.paint(.spikes, 56, 2)
        track.stars((56, 5))
        // A second go: jump pads work upside down too.
        track.fill(.portal, 62...62, 2...4)
        track.fill(.block, 61...86, 10...11)
        track.fill(.air, 68...82, 0...1)
        track.paint(.jumpPad, 71, 9)
        track.stars((73, 6), (74, 5))
        track.fill(.portal, 84...84, 7...9)
        track.paint(.boost, 91, 2)
        track.stars((93, 2), (94, 2), (95, 2))
        track.paint(.finish, 102, 2)
        return track
    }()

    /// Slimes and jump pads up to the treetops, then long slides down.
    static let jungleBounce: Level = {
        var track = Level(theme: .jungle)
        track.paint(.slime, 10, 2)
        track.stars((11, 5), (12, 5))
        track.hill(18, height: 2, top: 4)
        track.paint(.spikes, 30, 2)
        track.stars((30, 5))
        // Up to the treetops and down the long slide.
        track.paint(.jumpPad, 37, 2)
        track.stars((38, 5), (39, 6))
        track.fill(.block, 40...45, 2...5)
        track.drop(46, height: 4)
        track.stars((43, 6), (44, 6), (47, 5), (49, 3))
        track.paint(.checkpoint, 53, 2)
        // Over the river on slimes.
        track.fill(.air, 58...59, 0...1)
        track.stars((58, 4))
        track.fill(.air, 65...76, 0...1)
        track.paint(.slime, 65, 1)
        track.paint(.slime, 69, 1)
        track.paint(.slime, 73, 1)
        track.stars((67, 4), (71, 4), (75, 4))
        track.paint(.checkpoint, 81, 2)
        track.fill(.block, 87...95, 2...2)
        track.paint(.spikes, 92, 3)
        track.stars((92, 6))
        track.drop(96, height: 1)
        track.paint(.finish, 103, 2)
        return track
    }()

    /// Ramps on the ceiling, and a boost off a launch ramp.
    static let moonRocket: Level = {
        var track = Level(theme: .space)
        track.paint(.boost, 8, 2)
        track.climb(12, height: 3)
        track.fill(.air, 15...18, 0...1)
        track.stars((15, 5), (16, 5), (17, 5))
        track.paint(.spikes, 27, 2)
        track.stars((27, 5))
        // Upside-down hills.
        track.fill(.portal, 33...33, 2...4)
        track.fill(.block, 32...63, 10...11)
        track.fill(.air, 40...58, 0...1)
        track.hangingHill(41, height: 2, top: 3)
        track.stars((44, 7), (45, 7))
        track.paint(.spikes, 53, 9)
        track.stars((53, 6))
        track.fill(.portal, 61...61, 7...9)
        track.paint(.checkpoint, 68, 2)
        track.hill(73, height: 3, top: 3)
        track.stars((77, 5))
        track.fill(.air, 85...86, 0...1)
        track.stars((85, 4))
        track.fill(.block, 92...95, 2...2)
        track.paint(.boost, 99, 2)
        track.stars((101, 2), (102, 2), (103, 2))
        track.paint(.finish, 109, 2)
        return track
    }()

    /// The hardest one: a bit of everything, close together.
    static let neonRush: Level = {
        var track = Level(theme: .neon)
        track.paint(.spikes, 11, 2)
        track.stars((11, 5))
        track.fill(.block, 17...19, 2...2)
        track.fill(.block, 22...25, 2...3)
        track.fill(.air, 20...21, 0...1)
        track.stars((20, 5))
        track.drop(26, height: 2)
        track.paint(.boost, 31, 2)
        track.climb(35, height: 3)
        track.fill(.air, 38...41, 0...1)
        track.stars((38, 5), (39, 5), (40, 5))
        track.paint(.checkpoint, 48, 2)
        track.fill(.portal, 53...53, 2...4)
        track.fill(.block, 52...78, 10...11)
        track.fill(.air, 58...73, 0...1)
        track.paint(.spikes, 60, 9)
        track.stars((60, 6))
        track.hangingHill(65, height: 2, top: 2)
        track.stars((67, 7))
        track.fill(.portal, 76...76, 7...9)
        track.paint(.checkpoint, 82, 2)
        track.paint(.slime, 87, 2)
        track.stars((88, 5))
        track.fill(.block, 91...95, 2...3)
        track.stars((94, 6))
        track.drop(96, height: 2)
        track.paint(.spikes, 103, 2)
        track.stars((103, 5))
        track.fill(.air, 109...110, 0...1)
        track.paint(.finish, 115, 2)
        return track
    }()

    /// Shows off the loops, portals, lifts and cannons.
    static let stuntShow: Level = {
        var track = Level(theme: .park)
        track.stars((8, 2), (9, 2))
        track.paint(.loop, 16, 2)
        track.stars((14, 4), (16, 5), (18, 4))
        // In on the ground, out in mid-air.
        track.paint(.warpOrange, 24, 2)
        track.paint(.warpOrange, 30, 7)
        track.stars((31, 6))
        track.paint(.spikes, 37, 2)
        track.stars((37, 5))
        track.fill(.lift, 44...50, 1...1)
        track.fill(.air, 44...50, 0...0)
        track.stars((47, 4))
        track.paint(.checkpoint, 54, 2)
        // Fired over a canyon.
        track.paint(.cannon, 60, 2)
        track.fill(.air, 63...66, 0...1)
        track.stars((62, 6), (64, 8), (67, 6))
        track.paint(.checkpoint, 74, 2)
        track.paint(.loop, 80, 2)
        track.paint(.loop, 86, 2)
        track.stars((80, 5), (86, 5))
        track.hill(92, height: 3, top: 3)
        track.paint(.finish, 106, 2)
        return track
    }()
}

private extension Level {
    mutating func fill(_ tile: Tile, _ columns: ClosedRange<Int>, _ rows: ClosedRange<Int>) {
        for column in columns { for row in rows { paint(tile, column, row) } }
    }

    mutating func stars(_ places: (Int, Int)...) {
        for (column, row) in places { paint(.star, column, row) }
    }

    /// Ramps up from the ground, filled in underneath.
    mutating func climb(_ column: Int, height: Int) {
        for step in 0..<height { slab(column + step, step, .rampUp) }
    }

    /// Ramps back down to the ground, filled in underneath.
    mutating func drop(_ column: Int, height: Int) {
        for step in 0..<height { slab(column + step, height - 1 - step, .rampDown) }
    }

    mutating func hill(_ column: Int, height: Int, top: Int) {
        climb(column, height: height)
        fill(.block, column + height...column + height + top - 1, 2...height + 1)
        drop(column + height + top, height: height)
    }

    /// The same as `hill`, upside down from a ceiling at row 10.
    mutating func hangingHill(_ column: Int, height: Int, top: Int) {
        for step in 0..<height {
            for (place, ramp) in [(column + step, Tile.rampUp), (column + 2 * height + top - 1 - step, .rampDown)] {
                paint(ramp, place, 9 - step)
                for row in (10 - step)..<10 { paint(.block, place, row) }
            }
        }
        fill(.block, column + height...column + height + top - 1, 10 - height...9)
    }

    private mutating func slab(_ column: Int, _ height: Int, _ ramp: Tile) {
        for row in 2..<(2 + height) { paint(.block, column, row) }
        paint(ramp, column, 2 + height)
    }
}
