import CoreGraphics

/// A picture of the busiest part of a track, for the track picker. Drawn from the same art as the game.
enum TrackPicture {
    static let columns = 20, rows = 11

    /// The hills take the longest to draw, so keep them between pictures.
    typealias Hills = [ThemeID: [CGImage]]

    static func draw(_ level: Level, pixelsPerSquare: Int = 32, hills: inout Hills) -> CGImage {
        let p = CGFloat(pixelsPerSquare), theme = Theme.of(level.theme), start = busiest(level)
        let size = CGSize(width: CGFloat(columns) * p, height: CGFloat(rows) * p), side = pixelsPerSquare * 2
        let strips = hills[level.theme] ?? [SceneryArt.high(theme), SceneryArt.far(theme), SceneryArt.near(theme)]
        hills[level.theme] = strips
        return Drawing.image(width: Int(size.width), height: Int(size.height)) { c in
            c.draw(SceneryArt.sky(theme), in: CGRect(origin: .zero, size: size))
            let ground = CGFloat(Level.groundRows) * p
            // Under the track, wherever it has gaps.
            c.fill(theme.near, .box(0, 0, size.width, ground))
            for strip in strips {
                c.draw(strip, in: CGRect(x: 0, y: ground - p, width: size.width * 1.15, height: size.width * 0.575))
            }
            /// `room` is how big the picture is in squares, standing in the middle of its square.
            func put(_ image: CGImage, _ column: Int, _ row: Int, room: (width: CGFloat, height: CGFloat, below: CGFloat) = (1, 1, 0), flipped: Bool = false, mirrored: Bool = false) {
                c.saveGState()
                c.translateBy(x: (CGFloat(column - start) + 0.5) * p, y: (CGFloat(row) + 0.5) * p)
                c.scaleBy(x: mirrored ? -p : p, y: flipped ? -p : p)
                c.draw(image, in: CGRect(x: -room.width / 2, y: -0.5 - room.below, width: room.width + 0.01, height: room.height + 0.01))
                c.restoreGState()
            }
            let across = max(0, start - 4)..<min(Level.columns, start + columns + 4)
            for row in (0..<rows).reversed() {
                for column in across {
                    guard let decoration = Decoration.with(level.decorations[Level.index(column, row)]) else { continue }
                    put(decoration.picture(pixelsPerSquare: pixelsPerSquare), column, row, room: (CGFloat(decoration.width), CGFloat(decoration.height), 0))
                }
            }
            var known: [String: CGImage] = [:]
            func picture(_ name: String, _ draw: () -> CGImage) -> CGImage {
                if let image = known[name] { return image }
                let image = draw()
                known[name] = image
                return image
            }
            for big in [false, true] {
                for row in 0..<rows {
                    for column in across {
                        let tile = level[column, row], sunk = level.isSunk(column, row), hangs = level.hangs(column, row)
                        guard tile != .air else { continue }
                        let solid = tile == .block || sunk
                        if solid, !big {
                            let covered = level.isSolid(column, row + 1) || level[column, row + 1].isRamp
                            let material = level.material(column, row), under = row == 0 || level.isSolid(column, row - 1) || level[column, row - 1].isRamp
                            put(picture("block\(material)\(covered)\(under)") {
                                TileArt.block(Material.look(material, theme), top: !covered, bottom: !under, pixels: side)
                            }, column, row)
                        }
                        guard tile != .block, tile.isBig == big else { continue }
                        if tile.isRamp {
                            let material = level.material(column, row), depth = TileArt.rampDepth
                            let joined = level.isSolid(column, hangs ? row + 1 : row - 1)
                            put(picture("ramp\(material)\(joined)") { TileArt.ramp(Material.look(material, theme), joined: joined, pixels: side) },
                                column, row, room: (1, 1 + depth, depth), flipped: hangs, mirrored: tile == .rampDown)
                        } else if big {
                            put(picture("\(tile)") { TileArt.stunt(tile, left: true, right: true, pixelsPerSquare: side) },
                                column, sunk ? row + 1 : row, room: TileArt.room(tile), flipped: hangs && !sunk)
                        } else {
                            put(picture("\(tile)") { TileArt.special(tile, pixels: side) }, column, row, flipped: hangs && !sunk && tile != .star && tile != .portal)
                        }
                    }
                }
            }
        }
    }

    /// Where the stretch with the most going on begins.
    static func busiest(_ level: Level) -> Int {
        var pieces: [(column: Int, tile: Tile)] = []
        for index in level.tiles.indices where index / Level.columns < rows && ![.air, .block].contains(level.tiles[index]) {
            pieces.append((index % Level.columns, level.tiles[index]))
        }
        var best = 0, most = 0
        for start in 0...Level.columns - columns {
            // Different kinds of pieces make a better picture than many of the same.
            let seen = pieces.filter { $0.column > start && $0.column < start + columns - 1 }
            let score = Set(seen.map(\.tile)).count * 5 + seen.count
            if score > most { (best, most) = (start, score) }
        }
        return best
    }
}
