import CoreGraphics

/// The surprises he can hide in a track. While he builds he sees what each one is; on the ride
/// they are all mystery boxes, apart from the watermelon, which is asking to be hit.
enum SurpriseArt {
    static func draw(_ tile: Tile, _ c: CGContext) {
        switch tile {
        case .present: present(c)
        case .giant: mushroom(c, .hex(0xFF4D4D), size: 1)
        case .tiny: mushroom(c, .hex(0x5FB3FF), size: 0.6)
        case .whoopee: if Edition.parps { cushion(c) } else { horn(c) }
        case .disco: discoBall(c)
        case .ducks: duck(c)
        case .bubbles:
            for (x, y, r) in [(0.36, 0.38, 0.28), (0.72, 0.62, 0.2), (0.4, 0.82, 0.12)] as [(CGFloat, CGFloat, CGFloat)] {
                c.saveGState()
                c.translateBy(x: x - r, y: y - r)
                c.scaleBy(x: r * 2, y: r * 2)
                bubble(c)
                c.restoreGState()
            }
        case .rocketShow: rocket(c)
        case .melon: melon(c)
        case .dino:
            c.translateBy(x: 0.04, y: 0.04)
            c.scaleBy(x: 0.23, y: 0.23)
            dinosaur.draw(c)
        default: break
        }
    }

    static let dinosaur = Decoration.all.first { $0.name == "Dinosaur" }!

    private static func melon(_ c: CGContext) {
        let skin = CGPath.oval(0.5, 0.42, 0.44, 0.38)
        c.stroke(CartArt.ink, 0.1, .shape([(0.5, 0.78), (0.58, 0.94)], closed: false))
        c.outlined(.hex(0x4CC35A), skin)
        c.saveGState()
        c.addPath(skin)
        c.clip()
        for (x, bend) in [(0.2, -0.16), (0.4, -0.06), (0.6, 0.06), (0.8, 0.16)] as [(CGFloat, CGFloat)] {
            c.stroke(.hex(0x1E7D3A), 0.07, .shape([(x - bend * 0.6, 0.86), (x + bend * 0.1, 0.62), (x + bend * 0.4, 0.42), (x + bend * 0.1, 0.22), (x - bend * 0.6, 0)], closed: false))
        }
        c.restoreGState()
        c.fill(.hex(0xFFFFFF, 0.5), .oval(0.32, 0.62, 0.09, 0.05))
    }

    static func melonSlice(_ c: CGContext) {
        func wedge(_ inset: CGFloat) -> CGPath {
            let path = CGMutablePath()
            path.addArc(center: CGPoint(x: 0.5, y: 0.75), radius: 0.44 - inset, startAngle: 0, endAngle: .pi, clockwise: true)
            path.closeSubpath()
            return path
        }
        c.outlined(.hex(0x2E9E48), wedge(0))
        c.fill(.hex(0xE9FFD6), wedge(0.06))
        c.fill(.hex(0xFF4D5E), wedge(0.1))
        for (x, y) in [(0.34, 0.65), (0.5, 0.55), (0.66, 0.65)] as [(CGFloat, CGFloat)] { c.fill(CartArt.ink, .oval(x, y, 0.025, 0.04)) }
    }

    static func splat(_ c: CGContext) {
        c.fill(.hex(0xFF4D5E), .oval(0.5, 0.55, 0.26, 0.24))
        for (x, y, r) in [(0.2, 0.62, 0.1), (0.32, 0.84, 0.08), (0.66, 0.86, 0.1), (0.85, 0.6, 0.08), (0.78, 0.36, 0.1), (0.14, 0.38, 0.06)] as [(CGFloat, CGFloat, CGFloat)] {
            c.stroke(.hex(0xFF4D5E), r, .shape([(0.5, 0.55), (x, y)], closed: false))
            c.fill(.hex(0xFF4D5E), .oval(x, y, r, r))
        }
        for (x, length) in [(0.38, 0.3), (0.52, 0.46), (0.62, 0.25)] as [(CGFloat, CGFloat)] { c.stroke(.hex(0xFF4D5E), 0.08, .shape([(x, 0.5), (x, 0.52 - length)], closed: false)) }
        for (x, y) in [(0.4, 0.6), (0.55, 0.5), (0.6, 0.67)] as [(CGFloat, CGFloat)] { c.fill(CartArt.ink, .oval(x, y, 0.025, 0.04)) }
    }

    static func mystery(_ c: CGContext) {
        c.outlined(.hex(0xFFC21F), .box(0.08, 0.06, 0.84, 0.84, 0.16))
        c.fill(.hex(0xFFE38A), .box(0.16, 0.74, 0.68, 0.08, 0.04))
        let hook = CGMutablePath()
        hook.move(to: CGPoint(x: 0.34, y: 0.6))
        hook.addCurve(to: CGPoint(x: 0.5, y: 0.38), control1: CGPoint(x: 0.36, y: 0.86), control2: CGPoint(x: 0.86, y: 0.68))
        for (color, width) in [(CartArt.ink, 0.2), (.hex(0xFFFFFF), 0.11)] as [(CGColor, CGFloat)] {
            c.stroke(color, width, hook)
            c.fill(color, .oval(0.5, 0.21, width * 0.52, width * 0.52))
        }
    }

    private static func present(_ c: CGContext) {
        c.outlined(.hex(0xA64DFF), .box(0.12, 0.05, 0.76, 0.52, 0.06))
        c.outlined(.hex(0xBE7BFF), .box(0.06, 0.52, 0.88, 0.2, 0.06))
        c.fill(.hex(0xFFE14D), .box(0.43, 0.05, 0.14, 0.67))
        for x in [0.34, 0.66] as [CGFloat] { c.outlined(.hex(0xFFE14D), .oval(x, 0.82, 0.14, 0.09), width: 0.04) }
        c.outlined(.hex(0xFFE14D), .oval(0.5, 0.79, 0.07, 0.07), width: 0.035)
    }

    private static func mushroom(_ c: CGContext, _ color: CGColor, size: CGFloat) {
        c.translateBy(x: 0.5 - size / 2, y: 0.04)
        c.scaleBy(x: size, y: size)
        c.outlined(.hex(0xFFF1DA), .box(0.32, 0.03, 0.36, 0.45, 0.12))
        let cap = CGMutablePath()
        cap.move(to: CGPoint(x: 0.06, y: 0.42))
        cap.addCurve(to: CGPoint(x: 0.94, y: 0.42), control1: CGPoint(x: 0.08, y: 1.08), control2: CGPoint(x: 0.92, y: 1.08))
        cap.closeSubpath()
        c.outlined(color, cap)
        for (x, y, r) in [(0.3, 0.6, 0.08), (0.55, 0.74, 0.1), (0.76, 0.55, 0.07)] as [(CGFloat, CGFloat, CGFloat)] { c.fill(.hex(0xFFFFFF), .oval(x, y, r, r)) }
        for x in [0.42, 0.58] as [CGFloat] { c.fill(CartArt.ink, .oval(x, 0.28, 0.03, 0.05)) }
    }

    private static func cushion(_ c: CGContext) {
        c.outlined(.hex(0xFF8FB8), .shape([(0.72, 0.4), (0.96, 0.56), (0.96, 0.24)]))
        c.outlined(.hex(0xFF6FA5), .oval(0.42, 0.4, 0.36, 0.3))
        c.fill(.hex(0xFFC1D8), .oval(0.32, 0.52, 0.12, 0.07))
        for (x, y, r) in [(0.72, 0.8, 0.1), (0.9, 0.86, 0.07)] as [(CGFloat, CGFloat, CGFloat)] { c.outlined(.hex(0x9BE36B), .oval(x, y, r, r), width: 0.03) }
    }

    /// A clown's horn: squeeze the red end.
    static func horn(_ c: CGContext) {
        c.outlined(.hex(0xFFC21F), .shape([(0.4, 0.5), (0.4, 0.62), (0.7, 0.72), (0.94, 0.92), (0.94, 0.2), (0.7, 0.4)]))
        c.fill(.hex(0xFFE38A), .shape([(0.46, 0.59), (0.7, 0.66), (0.88, 0.8), (0.88, 0.7), (0.7, 0.59)]))
        c.outlined(.hex(0xFF4D4D), .oval(0.25, 0.56, 0.2, 0.19))
        c.fill(.hex(0xFFB3AE), .oval(0.19, 0.64, 0.07, 0.045))
    }

    static func discoBall(_ c: CGContext) {
        c.stroke(CartArt.ink, 0.05, .shape([(0.5, 0.82), (0.5, 0.98)], closed: false))
        let ball = CGPath.oval(0.5, 0.45, 0.38, 0.38)
        c.outlined(.hex(0xC9CEDD), ball)
        c.saveGState()
        c.addPath(ball)
        c.clip()
        let colors: [UInt32] = [0xFF7AB8, 0x5FE0FF, 0xFFF3A8, 0xFFFFFF, 0xBE7BFF]
        for row in 0..<6 {
            for column in 0..<6 where (row * 2 + column) % 3 == 0 {
                c.fill(.hex(colors[(row * 3 + column) % 5]), .box(0.12 + CGFloat(column) * 0.127, 0.07 + CGFloat(row) * 0.127, 0.127, 0.127))
            }
        }
        for i in 1..<6 {
            let at = CGFloat(i) * 0.127
            c.stroke(CartArt.ink.copy(alpha: 0.4)!, 0.015, .shape([(0.12 + at, 0), (0.12 + at, 1)], closed: false))
            c.stroke(CartArt.ink.copy(alpha: 0.4)!, 0.015, .shape([(0, 0.07 + at), (1, 0.07 + at)], closed: false))
        }
        c.restoreGState()
    }

    static func duck(_ c: CGContext) {
        c.outlined(.hex(0xFFD93B), .shape([(0.1, 0.55), (0.12, 0.25), (0.35, 0.2)]))
        c.outlined(.hex(0xFFD93B), .oval(0.45, 0.32, 0.36, 0.25))
        c.outlined(.hex(0xFF9A1F), .box(0.82, 0.58, 0.16, 0.11, 0.05), width: 0.04)
        c.outlined(.hex(0xFFD93B), .oval(0.64, 0.68, 0.22, 0.22))
        c.fill(.hex(0xFFD93B), .oval(0.55, 0.45, 0.22, 0.14))
        c.fill(.hex(0xF2B51D), .oval(0.38, 0.32, 0.17, 0.1))
        c.fill(CartArt.ink, .oval(0.7, 0.73, 0.04, 0.05))
        c.fill(.hex(0xFFFFFF), .oval(0.715, 0.75, 0.015, 0.018))
    }

    static func bubble(_ c: CGContext) {
        c.fill(.hex(0x9FE8FF, 0.45), .oval(0.5, 0.5, 0.45, 0.45))
        c.stroke(.hex(0xFFFFFF), 0.06, .oval(0.5, 0.5, 0.44, 0.44))
        c.stroke(.hex(0x3AA8DC), 0.025, .oval(0.5, 0.5, 0.48, 0.48))
        c.fill(.hex(0xFFFFFF), .oval(0.34, 0.68, 0.1, 0.07))
    }

    private static func rocket(_ c: CGContext) {
        c.stroke(.hex(0x9A5E38), 0.05, .shape([(0.5, 0.02), (0.5, 0.4)], closed: false))
        c.outlined(.hex(0xFF4D4D), .box(0.36, 0.3, 0.28, 0.42, 0.04))
        c.fill(.hex(0xFFFFFF), .box(0.36, 0.44, 0.28, 0.1))
        c.outlined(.hex(0x2F8CFF), .shape([(0.28, 0.72), (0.5, 0.97), (0.72, 0.72)]))
        for (x, y, r) in [(0.14, 0.8, 0.11), (0.87, 0.5, 0.11), (0.16, 0.36, 0.08)] as [(CGFloat, CGFloat, CGFloat)] { c.outlined(.hex(0xFFD21F), .star(x, y, r), width: 0.025) }
    }
}
