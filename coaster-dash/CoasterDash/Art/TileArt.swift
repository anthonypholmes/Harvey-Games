import CoreGraphics

/// Every tile, drawn in code. Used for the track, the toolbar and the app icon.
enum TileArt {
    private static let ink = CGColor.hex(0x2A2140)
    private static let white = CGColor.hex(0xFFFFFF)

    /// The picture for a toolbar button.
    static func icon(_ tile: Tile, theme: Theme, pixels: Int = 192) -> CGImage {
        switch tile {
        case .block: return block(theme, top: true, bottom: false, pixels: pixels)
        case .air: return Drawing.square(pixels, eraser)
        case .rampUp: return Drawing.square(pixels) { slope($0, theme, floor: 0) }
        case .rampDown:
            return Drawing.square(pixels) { c in
                c.translateBy(x: 1, y: 0)
                c.scaleBy(x: -1, y: 1)
                slope(c, theme, floor: 0)
            }
        default: return special(tile, pixels: pixels)
        }
    }

    static func block(_ theme: Theme, top: Bool, bottom: Bool, pixels: Int = 192) -> CGImage {
        Drawing.square(pixels) { c in
            pattern(c, theme)
            if top { edge(c, theme) }
            if bottom {
                c.saveGState()
                c.translateBy(x: 0, y: 1)
                c.scaleBy(x: 1, y: -1)
                edge(c, theme)
                c.restoreGState()
            }
        }
    }

    /// How far a ramp's rail and topping reach below its own square.
    static let rampDepth: CGFloat = 0.375

    /// An up ramp, in a picture `1 + rampDepth` tall. The extra strip at the bottom joins it to the square
    /// below; `joined` leaves it empty when there is nothing there.
    static func ramp(_ theme: Theme, joined: Bool, pixels: Int = 192) -> CGImage {
        Drawing.image(width: pixels, height: Int(CGFloat(pixels) * (1 + rampDepth))) { c in
            c.scaleBy(x: CGFloat(pixels), y: CGFloat(pixels))
            c.translateBy(x: 0, y: rampDepth)
            slope(c, theme, floor: joined ? -rampDepth : 0)
        }
    }

    private static func slope(_ c: CGContext, _ theme: Theme, floor: CGFloat) {
        c.saveGState()
        c.addPath(.shape([(0, floor), (1, floor), (1, 1), (0, 0)]))
        c.clip()
        c.saveGState()
        c.clip(to: CGRect(x: 0, y: 0, width: 1, height: 1))
        pattern(c, theme)
        c.restoreGState()
        // The same edge as a flat block, turned to lie along the slope.
        c.rotate(by: .pi / 4)
        c.scaleBy(x: 2.0.squareRoot(), y: 1)
        c.translateBy(x: -1, y: -1)
        for _ in 0..<3 {
            edge(c, theme)
            c.translateBy(x: 1, y: 0)
        }
        c.restoreGState()
    }

    private static func pattern(_ c: CGContext, _ theme: Theme) {
        c.fill(theme.block, .box(0, 0, 1, 1))
        switch theme.id {
        case .park:
            for (x, y, r) in [(0.2, 0.3, 0.06), (0.62, 0.52, 0.08), (0.82, 0.18, 0.05), (0.4, 0.1, 0.04)] as [(CGFloat, CGFloat, CGFloat)] {
                c.fill(theme.blockShade, .oval(x, y, r * 1.3, r))
            }
        case .space:
            for (x, y, r) in [(0.28, 0.34, 0.13), (0.72, 0.6, 0.09), (0.76, 0.16, 0.07)] as [(CGFloat, CGFloat, CGFloat)] {
                c.fill(theme.blockShade, .oval(x, y, r, r * 0.8))
            }
        case .neon:
            c.stroke(theme.blockShade.copy(alpha: 0.25)!, 0.09, .box(0.08, 0.08, 0.84, 0.84, 0.1))
            c.stroke(theme.blockShade.copy(alpha: 0.9)!, 0.03, .box(0.08, 0.08, 0.84, 0.84, 0.1))
        case .jungle:
            c.stroke(theme.blockShade, 0.04, .shape([(0, 0.5), (1, 0.5)], closed: false))
            c.stroke(theme.blockShade, 0.04, .shape([(0.35, 0.5), (0.35, 0)], closed: false))
            c.stroke(theme.blockShade, 0.04, .shape([(0.7, 0.5), (0.7, 1)], closed: false))
        }
    }

    /// The outside edge of a block: the theme's topping, with coaster rail along it.
    private static func edge(_ c: CGContext, _ theme: Theme) {
        c.fill(theme.blockTop, .box(0, 0.74, 1, 0.26))
        if theme.id == .park || theme.id == .jungle {
            for i in 0..<4 { c.fill(theme.blockTop, .oval(0.125 + CGFloat(i) * 0.25, 0.74, 0.125, i % 2 == 0 ? 0.09 : 0.05)) }
        }
        for i in 0..<3 { c.fill(ink.copy(alpha: 0.55)!, .box(0.1 + CGFloat(i) * 0.333, 0.83, 0.12, 0.1, 0.02)) }
        c.fill(ink, .box(0, 0.89, 1, 0.11))
        c.fill(theme.rail, .box(0, 0.92, 1, 0.055))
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
            case .air, .block, .rampUp, .rampDown: break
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

    private static func eraser(_ c: CGContext) {
        c.translateBy(x: 0.5, y: 0.5)
        c.rotate(by: 0.6)
        c.outlined(.hex(0xFF8FB8), .box(-0.4, -0.2, 0.8, 0.4, 0.08))
        c.fill(white, .box(-0.4, -0.2, 0.34, 0.4, 0.08))
        c.stroke(ink, 0.04, .shape([(-0.06, -0.2), (-0.06, 0.2)], closed: false))
    }
}
