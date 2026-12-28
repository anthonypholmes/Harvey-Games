enum ThemeID: String, Codable, CaseIterable {
    case park, space, neon, jungle
}

/// One track: a grid of tiles, what the blocks are made of, and the decorations behind them. Row 0 is the bottom row.
///
/// The grid can grow in a later version (tracks saved smaller still load, bottom left) but must never shrink.
struct Level: Equatable {
    static let columns = 240
    static let rows = 24
    static let groundRows = 2
    /// The station at the start always stays clear, so a ride can never begin with a crash.
    static let stationColumns = 4

    private(set) var tiles: [Tile]
    /// What each block or ramp is made of, as a number from Material.all. 0 is the theme's own. Only for looks.
    private(set) var materials: [Int]
    /// A number from Decoration.all in the square each decoration stands in, or 0.
    private(set) var decorations: [Int]
    var theme: ThemeID

    /// A new track: flat ground and nothing else.
    init(theme: ThemeID = .park) {
        self.theme = theme
        tiles = Array(repeating: .air, count: Self.columns * Self.rows)
        materials = Array(repeating: 0, count: tiles.count)
        decorations = materials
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
    mutating func paint(_ tile: Tile, _ column: Int, _ row: Int, material: Int = 0) -> Bool {
        guard Self.canEdit(column, row) else { return false }
        let index = Self.index(column, row), material = tile == .block || tile.isRamp ? material : 0
        guard tiles[index] != tile || materials[index] != material else { return false }
        tiles[index] = tile
        materials[index] = material
        return true
    }

    /// Stands a decoration in a square, or clears it with 0. Returns false if nothing changed.
    @discardableResult
    mutating func decorate(_ decoration: Int, _ column: Int, _ row: Int) -> Bool {
        guard Self.canEdit(column, row), decorations[Self.index(column, row)] != decoration else { return false }
        decorations[Self.index(column, row)] = decoration
        return true
    }

    /// The colour the next portal he puts down should be: the partner of one that is on its own, or a new pair.
    /// Nothing once every pair is used.
    var nextWarp: Tile? {
        let counts = Tile.warps.map { warp in tiles.reduce(0) { $0 + ($1 == warp ? 1 : 0) } }
        return (counts.firstIndex(of: 1) ?? counts.firstIndex(of: 0)).map { Tile.warps[$0] }
    }

    /// The other portal of the same colour.
    func partner(ofWarpAt index: Int) -> Int? {
        tiles.indices.first { $0 != index && tiles[$0] == tiles[index] }
    }

    /// The two rows a portal opens on to, whether it stands, hangs or is set into the floor.
    func warpRows(_ column: Int, _ row: Int) -> ClosedRange<Int> {
        if isSunk(column, row) { return row + 1...row + 2 }
        return hangs(column, row) ? row - 1...row : row...row + 1
    }

    func material(_ column: Int, _ row: Int) -> Int {
        Self.contains(column, row) ? materials[Self.index(column, row)] : 0
    }

    var starCount: Int { tiles.reduce(0) { $0 + ($1 == .star ? 1 : 0) } }

    /// How much of the grid has anything in it, for the little pictures. Never less than half of it each way.
    var used: (columns: Int, rows: Int) {
        let flat = Level()
        var columns = Self.columns / 2, rows = Self.rows / 2
        for index in tiles.indices where tiles[index] != flat.tiles[index] {
            columns = max(columns, index % Self.columns + 1)
            rows = max(rows, index / Self.columns + 1)
        }
        return (columns, rows)
    }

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
        return tile == .block || (tile != .slime && isSunk(column, row))
    }

    /// The square of the big piece (a loop, tunnel, portal or cannon) that can be seen in this empty square, if there is one.
    func bigPiece(_ column: Int, _ row: Int) -> (column: Int, row: Int)? {
        for (tile, side, tall) in [(Tile.tunnel, 0, 2), (.cannon, 1, 2), (.loop, 2, 5)] + Tile.warps.map({ ($0, 0, 2) }) {
            // A sunk one stands on top of its square, one higher.
            for up in 0...tall {
                for across in -side...side {
                    for place in [(column + across, row - up), (column + across, row + up)] where self[place.0, place.1] == tile {
                        let start = isSunk(place.0, place.1) ? 1 : 0
                        if (place.1 > row) == (hangs(place.0, place.1) && up > 0), (start..<tall + start).contains(up) { return place }
                    }
                }
            }
        }
        return nil
    }

    /// Spikes, pads, ramps and flags hang from the ceiling when that is all there is to hold them.
    func hangs(_ column: Int, _ row: Int) -> Bool {
        isSolid(column, row + 1) && !isSolid(column, row - 1)
    }
}

extension Level: Codable {
    private enum Keys: String, CodingKey { case version, theme, tiles, materials, decorations }

    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: Keys.self)
        self.init(theme: (try? box.decode(ThemeID.self, forKey: .theme)) ?? .park)
        let grid = try box.decode([[Int]].self, forKey: .tiles)
        guard !grid.isEmpty, grid.count <= Self.rows, grid.allSatisfy({ $0.count <= Self.columns }) else {
            throw DecodingError.dataCorruptedError(forKey: .tiles, in: box, debugDescription: "Wrong grid size")
        }
        // Tracks from before there were materials and decorations don't have these.
        let materials = try box.decodeIfPresent([[Int]].self, forKey: .materials) ?? []
        let decorations = try box.decodeIfPresent([[Int]].self, forKey: .decorations) ?? []
        for (row, line) in grid.enumerated() {
            for (column, id) in line.enumerated() {
                paint(Tile(rawValue: id) ?? .air, column, row, material: Self.value(in: materials, column, row))
                decorate(Self.value(in: decorations, column, row), column, row)
            }
        }
    }

    private static func value(in grid: [[Int]], _ column: Int, _ row: Int) -> Int {
        row < grid.count && column < grid[row].count ? grid[row][column] : 0
    }

    /// Saved as rows of numbers, bottom row first.
    func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: Keys.self)
        try box.encode(2, forKey: .version)
        try box.encode(theme, forKey: .theme)
        try box.encode(Self.lines(tiles.map(\.rawValue)), forKey: .tiles)
        try box.encode(Self.lines(materials), forKey: .materials)
        try box.encode(Self.lines(decorations), forKey: .decorations)
    }

    private static func lines(_ grid: [Int]) -> [[Int]] {
        (0..<rows).map { Array(grid[$0 * columns..<($0 + 1) * columns]) }
    }
}
