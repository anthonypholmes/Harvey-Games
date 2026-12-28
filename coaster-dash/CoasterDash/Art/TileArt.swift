import CoreGraphics

/// Every tile, drawn in code. Used for the track, the toolbar and the app icon.
enum TileArt {
    private static let ink = CGColor.hex(0x2A2140)
    private static let white = CGColor.hex(0xFFFFFF)

    /// The picture for a toolbar button.
    static func icon(_ tile: Tile, _ look: Look, pixels: Int = 192) -> CGImage {
        switch tile {
        case .block: return block(look, top: true, bottom: false, pixels: pixels)
        case .air: return Drawing.square(pixels, eraser)
        case .rampUp: return Drawing.square(pixels) { slope($0, look, floor: 0) }
        case .rampDown:
            return Drawing.square(pixels) { c in
                c.translateBy(x: 1, y: 0)
                c.scaleBy(x: -1, y: 1)
                slope(c, look, floor: 0)
            }
        case .tunnel:
            return Drawing.square(pixels) { c in
                c.scaleBy(x: 0.5, y: 0.5)
                tunnel(c, left: true, right: false)
                c.translateBy(x: 1, y: 0)
                tunnel(c, left: false, right: true)
            }
        case .cannon: return stunt(tile, pixelsPerSquare: 96)
        case .warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed:
            return Drawing.square(pixels) { c in
                c.translateBy(x: 0.25, y: 0)
                c.scaleBy(x: 0.5, y: 0.5)
                warp(c, tile)
            }
        case .loop:
            // Chunkier than the real one, so it still shows up this small.
            return Drawing.square(pixels) { c in
                for (color, width) in [(ink, 0.2), (.hex(0xFF4D4D), 0.12), (.hex(0xFFD93B), 0.04)] as [(CGColor, CGFloat)] {
                    c.stroke(color, width, .oval(0.5, 0.55, 0.32, 0.32))
                    c.stroke(color, width, .shape([(0.12, 0.23), (0.88, 0.23)], closed: false))
                }
            }
        default: return special(tile, pixels: pixels)
        }
    }

    // MARK: Stunts

    /// How big the picture of a tile is, in squares. It stands in the middle of its square, `below` its bottom edge.
    static func room(_ tile: Tile) -> (width: CGFloat, height: CGFloat, below: CGFloat) {
        switch tile {
        case .loop: return (5, 5, 0.25)
        case .tunnel, .warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed: return (1, 2, 0)
        case .cannon: return (2, 2, 0)
        default: return (1, 1, 0)
        }
    }

    /// `left` and `right` are for the two ends of a tunnel.
    static func stunt(_ tile: Tile, left: Bool = false, right: Bool = false, pixelsPerSquare: Int = 128) -> CGImage {
        let room = room(tile), side = CGFloat(pixelsPerSquare)
        return Drawing.image(width: Int(room.width * side), height: Int(room.height * side)) { c in
            c.scaleBy(x: side, y: side)
            switch tile {
            case .loop: loop(c)
            case .tunnel: tunnel(c, left: left, right: right)
            case .cannon: cannon(c)
            default: warp(c, tile)
            }
        }
    }

    private static func loop(_ c: CGContext) {
        let r = CGFloat(Ride.loopRadius), x: CGFloat = 2.5, y = 0.25 + r
        let ring = { (radius: CGFloat) in CGPath.oval(x, y, radius, radius) }
        // Sleepers first, then the rail he rides on, on the inside.
        for i in 0..<28 {
            let angle = CGFloat(i) * .pi / 14
            c.stroke(ink, 0.12, .shape([(x + cos(angle) * (r - 0.02), y + sin(angle) * (r - 0.02)), (x + cos(angle) * (r + 0.13), y + sin(angle) * (r + 0.13))], closed: false))
        }
        c.stroke(ink, 0.15, ring(r + 0.14))
        c.stroke(.hex(0xFF4D4D), 0.08, ring(r + 0.14))
        c.stroke(ink, 0.15, ring(r + 0.02))
        c.stroke(.hex(0xFFD93B), 0.07, ring(r + 0.02))
    }

    /// Dark enough to hide in, but his eyes still show.
    private static func tunnel(_ c: CGContext, left: Bool, right: Bool) {
        c.fill(.hex(0x15102B, 0.68), .box(0, 0, 1, 1.6))
        c.fill(.hex(0xFFD93B, 0.35), .oval(0.5, 1.4, 0.2, 0.2))
        c.outlined(.hex(0xFFE88A), .oval(0.5, 1.45, 0.07, 0.09), width: 0.03)
        c.fill(ink, .box(0, 1.55, 1, 0.45))
        for i in 0..<2 { c.fill(.hex(i == 0 ? 0x8E86A8 : 0xA69EC0), .box(0.03 + CGFloat(i) * 0.5, 1.6, 0.44, 0.34, 0.06)) }
        for (shown, x) in [(left, 0), (right, 0.72)] as [(Bool, CGFloat)] where shown {
            c.fill(ink, .box(x, 0, 0.28, 2, 0.04))
            for i in 0..<4 { c.fill(.hex(i % 2 == 0 ? 0xC7BFDD : 0x9A92B5), .box(x + 0.04, 0.04 + CGFloat(i) * 0.49, 0.2, 0.44, 0.05)) }
        }
    }

    /// What colour each pair of portals is.
    static func warpColor(_ tile: Tile) -> UInt32 {
        switch tile {
        case .warpBlue: return 0x1E8BFF
        case .warpGreen: return 0x1FBF4E
        case .warpPink: return 0xFF5FB0
        case .warpYellow: return 0xFFD21F
        case .warpRed: return 0xE8263A
        default: return 0xFF8A1F
        }
    }

    /// A tall glowing doorway. Each pair has its own shape as well as its own colour.
    private static func warp(_ c: CGContext, _ tile: Tile) {
        let color = CGColor.hex(warpColor(tile)), middle: CGFloat = 1
        c.outlined(color, .oval(0.5, middle, 0.43, 0.93), width: 0.06)
        c.fill(.hex(0xFFFFFF, 0.75), .oval(0.5, middle, 0.35, 0.82))
        c.fill(.hex(0x15102B), .oval(0.5, middle, 0.3, 0.76))
        // Rings going away into the distance.
        for (size, faint) in [(0.8, 0.45), (0.56, 0.65), (0.34, 0.9)] as [(CGFloat, CGFloat)] {
            c.stroke(.hex(warpColor(tile), faint), 0.05, .oval(0.5 + (1 - size) * 0.06, middle, 0.3 * size, 0.76 * size))
        }
        let badge: CGPath
        switch tile {
        case .warpBlue: badge = .oval(0.5, middle, 0.15, 0.15)
        case .warpGreen: badge = .shape([(0.32, middle - 0.14), (0.5, middle + 0.19), (0.68, middle - 0.14)])
        case .warpPink: badge = .heart(0.5, middle, 0.15)
        case .warpYellow: badge = .box(0.36, middle - 0.14, 0.28, 0.28, 0.03)
        case .warpRed: badge = .shape([(0.5, middle - 0.21), (0.67, middle), (0.5, middle + 0.21), (0.33, middle)])
        default: badge = .star(0.5, middle, 0.2)
        }
        c.outlined(white, badge, width: 0.05)
    }

    private static func cannon(_ c: CGContext) {
        c.saveGState()
        c.translateBy(x: 0.85, y: 0.65)
        c.rotate(by: 0.95)
        c.outlined(.hex(0x4A4468), .box(-0.42, -0.4, 1.35, 0.8, 0.3))
        c.fill(.hex(0x6F688F), .box(-0.25, 0.12, 0.95, 0.14, 0.07))
        c.outlined(.hex(0xFFD21F), .box(0.18, -0.42, 0.14, 0.84, 0.03), width: 0.04)
        c.outlined(.hex(0xFF4D4D), .box(0.86, -0.48, 0.22, 0.96, 0.08))
        c.restoreGState()
        c.stroke(ink, 0.05, .shape([(0.5, 0.95), (0.3, 1.2)], closed: false))
        c.fill(.hex(0xFF9A1F), .star(0.27, 1.27, 0.16))
        c.outlined(.hex(0xB9773F), .oval(0.9, 0.4, 0.34, 0.34))
        for i in 0..<3 {
            let angle = CGFloat(i) * .pi / 3
            c.stroke(ink, 0.05, .shape([(0.9 - cos(angle) * 0.3, 0.4 - sin(angle) * 0.3), (0.9 + cos(angle) * 0.3, 0.4 + sin(angle) * 0.3)], closed: false))
        }
        c.outlined(.hex(0xFFD21F), .oval(0.9, 0.4, 0.09, 0.09), width: 0.04)
    }

    private static func lift(_ c: CGContext) {
        for (x, y, up) in [(0.3, 0.05, true), (0.7, 0.45, false)] as [(CGFloat, CGFloat, Bool)] {
            c.outlined(.hex(0xFFE14D), .shape(up ? [(x - 0.14, y + 0.2), (x, y + 0.38), (x + 0.14, y + 0.2)] : [(x - 0.14, y - 0.18), (x, y - 0.36), (x + 0.14, y - 0.18)]), width: 0.03)
        }
        c.outlined(.hex(0x2FC6B0), .box(0.03, 0.54, 0.94, 0.42, 0.1))
        c.fill(.hex(0x9FF3E4), .box(0.1, 0.82, 0.8, 0.07, 0.03))
        for x in [0.2, 0.8] as [CGFloat] { c.fill(ink, .oval(x, 0.67, 0.05, 0.05)) }
    }

    static func block(_ look: Look, top: Bool, bottom: Bool, pixels: Int = 192) -> CGImage {
        Drawing.square(pixels) { c in
            look.draw(c)
            if top { edge(c, look) }
            if bottom {
                c.saveGState()
                c.translateBy(x: 0, y: 1)
                c.scaleBy(x: 1, y: -1)
                edge(c, look)
                c.restoreGState()
            }
        }
    }

    /// How far a ramp's rail and topping reach below its own square.
    static let rampDepth: CGFloat = 0.375

    /// An up ramp, in a picture `1 + rampDepth` tall. The extra strip at the bottom joins it to the square
    /// below; `joined` leaves it empty when there is nothing there.
    static func ramp(_ look: Look, joined: Bool, pixels: Int = 192) -> CGImage {
        Drawing.image(width: pixels, height: Int(CGFloat(pixels) * (1 + rampDepth))) { c in
            c.scaleBy(x: CGFloat(pixels), y: CGFloat(pixels))
            c.translateBy(x: 0, y: rampDepth)
            slope(c, look, floor: joined ? -rampDepth : 0)
        }
    }

    private static func slope(_ c: CGContext, _ look: Look, floor: CGFloat) {
        c.saveGState()
        c.addPath(.shape([(0, floor), (1, floor), (1, 1), (0, 0)]))
        c.clip()
        c.saveGState()
        c.clip(to: CGRect(x: 0, y: 0, width: 1, height: 1))
        look.draw(c)
        c.restoreGState()
        // The same edge as a flat block, turned to lie along the slope.
        c.rotate(by: .pi / 4)
        c.scaleBy(x: 2.0.squareRoot(), y: 1)
        c.translateBy(x: -1, y: -1)
        for _ in 0..<3 {
            edge(c, look)
            c.translateBy(x: 1, y: 0)
        }
        c.restoreGState()
    }

    /// The outside edge of a block: its topping, with coaster rail along it.
    private static func edge(_ c: CGContext, _ look: Look) {
        c.fill(look.top, .box(0, 0.74, 1, 0.26))
        if look.tufty {
            for i in 0..<4 { c.fill(look.top, .oval(0.125 + CGFloat(i) * 0.25, 0.74, 0.125, i % 2 == 0 ? 0.09 : 0.05)) }
        }
        for i in 0..<3 { c.fill(ink.copy(alpha: 0.55)!, .box(0.1 + CGFloat(i) * 0.333, 0.83, 0.12, 0.1, 0.02)) }
        c.fill(ink, .box(0, 0.89, 1, 0.11))
        c.fill(look.rail, .box(0, 0.92, 1, 0.055))
    }

    static func special(_ tile: Tile, raised: Bool = false, pixels: Int = 192) -> CGImage {
        Drawing.square(pixels) { c in
            switch tile {
            case .spikes: spikes(c)
            case .jumpPad: jumpPad(c)
            case .boost: boost(c)
            case .slime: slime(c)
            case .portal: portal(c)
            case .star: star(c)
            case .finish: finish(c)
            case .checkpoint: checkpoint(c, raised)
            case .lift: lift(c)
            case .bird: bird(c)
            case .air, .block, .rampUp, .rampDown, .loop, .tunnel, .cannon, .warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed: break
            default: SurpriseArt.draw(tile, c)
            }
        }
    }

    private static func spikes(_ c: CGContext) {
        for (x, h) in [(0.2, 0.5), (0.8, 0.5), (0.5, 0.78)] as [(CGFloat, CGFloat)] {
            c.outlined(.hex(0xFF3B5C), .shape([(x - 0.17, 0.05), (x, h), (x + 0.17, 0.05)]))
            c.fill(.hex(0xFFA3B1), .shape([(x - 0.09, 0.12), (x - 0.01, h - 0.12), (x - 0.02, 0.12)]))
        }
        c.outlined(.hex(0x6B5B8C), .box(0.06, 0.03, 0.88, 0.1, 0.04), width: 0.03)
    }

    private static func jumpPad(_ c: CGContext) {
        c.outlined(.hex(0x6B5B8C), .box(0.1, 0.05, 0.8, 0.1, 0.04), width: 0.04)
        let coil: [(CGFloat, CGFloat)] = [(0.3, 0.17), (0.7, 0.22), (0.3, 0.28), (0.7, 0.33)]
        c.stroke(ink, 0.11, .shape(coil, closed: false))
        c.stroke(.hex(0xDDE3F0), 0.05, .shape(coil, closed: false))
        c.outlined(.hex(0xFF9A1F), .box(0.07, 0.36, 0.86, 0.14, 0.07), width: 0.045)
        c.fill(.hex(0xFFD08A), .box(0.15, 0.43, 0.7, 0.035, 0.017))
        c.outlined(.hex(0xFFE14D), .shape([(0.5, 0.95), (0.76, 0.72), (0.6, 0.72), (0.6, 0.6), (0.4, 0.6), (0.4, 0.72), (0.24, 0.72)]), width: 0.035)
    }

    private static func boost(_ c: CGContext) {
        c.outlined(.hex(0x1277E8), .box(0.06, 0.2, 0.88, 0.6, 0.16))
        for i in 0..<3 {
            let x = 0.16 + CGFloat(i) * 0.24
            c.stroke(i == 2 ? .hex(0xFFF27A) : .hex(0xBFE9FF), 0.09, .shape([(x, 0.34), (x + 0.16, 0.5), (x, 0.66)], closed: false))
        }
    }

    private static func slime(_ c: CGContext) {
        let blob = CGMutablePath()
        blob.move(to: CGPoint(x: 0.05, y: 0.05))
        blob.addLine(to: CGPoint(x: 0.95, y: 0.05))
        blob.addCurve(to: CGPoint(x: 0.5, y: 0.94), control1: CGPoint(x: 0.97, y: 0.65), control2: CGPoint(x: 0.85, y: 0.94))
        blob.addCurve(to: CGPoint(x: 0.05, y: 0.05), control1: CGPoint(x: 0.15, y: 0.94), control2: CGPoint(x: 0.03, y: 0.65))
        c.outlined(.hex(0x55DD4F), blob)
        c.fill(.hex(0xC4FFB5), .oval(0.3, 0.74, 0.1, 0.06))
        for x in [0.35, 0.65] as [CGFloat] {
            c.fill(ink, .oval(x, 0.48, 0.055, 0.08))
            c.fill(white, .oval(x + 0.015, 0.51, 0.02, 0.025))
        }
        let smile = CGMutablePath()
        smile.move(to: CGPoint(x: 0.4, y: 0.3))
        smile.addQuadCurve(to: CGPoint(x: 0.6, y: 0.3), control: CGPoint(x: 0.5, y: 0.18))
        c.stroke(ink, 0.045, smile)
    }

    private static func portal(_ c: CGContext) {
        c.outlined(.hex(0xA64DFF), .oval(0.5, 0.5, 0.4, 0.45))
        c.fill(.hex(0xE3B8FF), .oval(0.5, 0.5, 0.31, 0.36))
        c.fill(.hex(0x4A1D8C), .oval(0.5, 0.5, 0.26, 0.31))
        c.fill(white, .shape([(0.36, 0.54), (0.5, 0.74), (0.64, 0.54)]))
        c.fill(.hex(0xFFE14D), .shape([(0.36, 0.46), (0.5, 0.26), (0.64, 0.46)]))
    }

    private static func star(_ c: CGContext) {
        c.outlined(.hex(0xFFD21F), .star(0.5, 0.48, 0.42, inner: 0.52))
        c.fill(.hex(0xFFF3A8), .star(0.46, 0.54, 0.2, inner: 0.52))
    }

    private static func pole(_ c: CGContext) {
        c.outlined(.hex(0xEDEFF7), .box(0.16, 0.03, 0.08, 0.92, 0.04), width: 0.035)
    }

    private static func finish(_ c: CGContext) {
        pole(c)
        c.outlined(white, .box(0.24, 0.42, 0.68, 0.5, 0.02), width: 0.04)
        for column in 0..<4 {
            for row in 0..<3 where (column + row) % 2 == 0 {
                c.fill(ink, .box(0.24 + CGFloat(column) * 0.17, 0.42 + CGFloat(row) * 0.1667, 0.17, 0.1667))
            }
        }
    }

    private static func checkpoint(_ c: CGContext, _ raised: Bool) {
        pole(c)
        let y: CGFloat = raised ? 0 : -0.24
        c.outlined(raised ? .hex(0x3DDC6B) : .hex(0x5FB3FF), .shape([(0.25, 0.93 + y), (0.9, 0.72 + y), (0.25, 0.5 + y)]), width: 0.04)
        c.fill(white, .star(0.44, 0.715 + y, 0.1))
    }

    /// A bird in a gold ring, so it stands out in the sky as something to ride into.
    private static func bird(_ c: CGContext) {
        c.outlined(.hex(0xFFD21F), .oval(0.5, 0.5, 0.44, 0.44), width: 0.045)
        c.fill(.hex(0xBFE9FF), .oval(0.5, 0.5, 0.36, 0.36))
        c.saveGState()
        c.translateBy(x: 0.18, y: 0.17)
        c.scaleBy(x: 0.62, y: 0.62)
        BirdArt.body(c)
        BirdArt.head(c)
        CartArt.eyeball(c, x: 0.72, y: 0.68, radius: 0.12)
        BirdArt.wing(c)
        c.restoreGState()
    }

    private static func eraser(_ c: CGContext) {
        c.translateBy(x: 0.5, y: 0.5)
        c.rotate(by: 0.6)
        c.outlined(.hex(0xFF8FB8), .box(-0.4, -0.2, 0.8, 0.4, 0.08))
        c.fill(white, .box(-0.4, -0.2, 0.34, 0.4, 0.08))
        c.stroke(ink, 0.04, .shape([(-0.06, -0.2), (-0.06, 0.2)], closed: false))
    }
}
