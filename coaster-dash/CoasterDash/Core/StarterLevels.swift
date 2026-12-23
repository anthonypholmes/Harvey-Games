/// The two built-in tracks. StarterLevelTests proves both can be finished and every star reached.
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
}

private extension Level {
    mutating func fill(_ tile: Tile, _ columns: ClosedRange<Int>, _ rows: ClosedRange<Int>) {
        for column in columns { for row in rows { paint(tile, column, row) } }
    }

    mutating func stars(_ places: (Int, Int)...) {
        for (column, row) in places { paint(.star, column, row) }
    }
}
