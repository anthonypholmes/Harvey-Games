enum ThemeID: String, Codable, CaseIterable {
    case park, space, neon, jungle
}

/// One track: a 120 x 12 grid of tiles. Row 0 is the bottom row.
struct Level: Equatable {
    static let columns = 120
    static let rows = 12
    static let groundRows = 2
    /// The station at the start always stays clear, so a ride can never begin with a crash.
    static let stationColumns = 4

    private(set) var tiles: [Tile]
    var theme: ThemeID

    /// A new track: flat ground and nothing else.
    init(theme: ThemeID = .park) {
        self.theme = theme
        tiles = Array(repeating: .air, count: Self.columns * Self.rows)
        for column in 0..<Self.columns {
            for row in 0..<Self.groundRows { tiles[Self.index(column, row)] = .block }
        }
    }

    static func index(_ column: Int, _ row: Int) -> Int { row * columns + column }

    static func contains(_ column: Int, _ row: Int) -> Bool {
        column >= 0 && column < columns && row >= 0 && row < rows
    }

    static func canEdit(_ column: Int, _ row: Int) -> Bool {
        contains(column, row) && column >= stationColumns
    }

    subscript(column: Int, row: Int) -> Tile {
        Self.contains(column, row) ? tiles[Self.index(column, row)] : .air
    }

    /// Paints one square. Returns false if nothing changed.
    @discardableResult
    mutating func paint(_ tile: Tile, _ column: Int, _ row: Int) -> Bool {
        guard Self.canEdit(column, row), self[column, row] != tile else { return false }
        tiles[Self.index(column, row)] = tile
        return true
    }

    var starCount: Int { tiles.reduce(0) { $0 + ($1 == .star ? 1 : 0) } }

    /// A pad, boost or slime painted into the floor, with solid ground at both ends of the run.
    /// The cart rolls over the top of it instead of dropping into a hole.
    func isSunk(_ column: Int, _ row: Int) -> Bool {
        guard self[column, row].canSink else { return false }
        var left = column - 1
        while self[left, row].canSink { left -= 1 }
        var right = column + 1
        while self[right, row].canSink { right += 1 }
        return self[left, row] == .block && self[right, row] == .block
    }

    func isSolid(_ column: Int, _ row: Int) -> Bool {
        let tile = self[column, row]
        return tile == .block || ((tile == .jumpPad || tile == .boost) && isSunk(column, row))
    }

    /// Spikes, pads, ramps and flags hang from the ceiling when that is all there is to hold them.
    func hangs(_ column: Int, _ row: Int) -> Bool {
        isSolid(column, row + 1) && !isSolid(column, row - 1)
    }
}

extension Level: Codable {
    private enum Keys: String, CodingKey { case version, theme, tiles }

    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: Keys.self)
        self.init(theme: (try? box.decode(ThemeID.self, forKey: .theme)) ?? .park)
        let grid = try box.decode([[Int]].self, forKey: .tiles)
        guard grid.count == Self.rows, grid.allSatisfy({ $0.count == Self.columns }) else {
            throw DecodingError.dataCorruptedError(forKey: .tiles, in: box, debugDescription: "Wrong grid size")
        }
        for (row, line) in grid.enumerated() {
            for (column, id) in line.enumerated() { paint(Tile(rawValue: id) ?? .air, column, row) }
        }
    }

    /// Saved as rows of tile numbers, bottom row first.
    func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: Keys.self)
        try box.encode(1, forKey: .version)
        try box.encode(theme, forKey: .theme)
        let grid = (0..<Self.rows).map { row in (0..<Self.columns).map { self[$0, row].rawValue } }
        try box.encode(grid, forKey: .tiles)
    }
}
