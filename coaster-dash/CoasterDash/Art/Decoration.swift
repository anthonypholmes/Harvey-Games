import CoreGraphics

/// Things to stand behind the track. The cart rides past in front of them and never bumps into them.
///
/// To add one, add an entry to the end of the list with a new number. The numbers are what gets saved,
/// so never change or reuse one. Draw it in squares: (0, 0) is bottom left and (width, height) is top right.
struct Decoration {
    let id: Int
    let name: String
    let width, height: Int
    let draw: (CGContext) -> Void

    static func with(_ id: Int) -> Decoration? { byID[id] }
    private static let byID = Dictionary(uniqueKeysWithValues: all.map { ($0.id, $0) })

    func picture(pixelsPerSquare: Int = 128) -> CGImage {
        Drawing.image(width: width * pixelsPerSquare, height: height * pixelsPerSquare) { c in
            c.scaleBy(x: CGFloat(pixelsPerSquare), y: CGFloat(pixelsPerSquare))
            draw(c)
        }
    }

    /// The square holding the decoration that can be seen in this one, if there is one.
    static func place(in level: Level, _ column: Int, _ row: Int) -> (column: Int, row: Int)? {
        let tallest = all.map(\.height).max()!, widest = all.map(\.width).max()!
        for down in 0..<tallest {
            for across in (-widest / 2...widest / 2).sorted(by: { abs($0) < abs($1) }) {
                let place = (column: column + across, row: row - down)
                guard Level.contains(place.column, place.row),
                      let found = with(level.decorations[Level.index(place.column, place.row)]),
                      down < found.height, abs(across) * 2 < found.width + 1 else { continue }
                return place
            }
        }
        return nil
    }

    static let all: [Decoration] = [
        Decoration(id: 1, name: "Tree", width: 2, height: 3) { c in
            c.outlined(.hex(0x9A5E38), .box(0.82, 0, 0.36, 1.4, 0.05))
            for (x, y, r) in [(0.55, 1.55, 0.45), (1.45, 1.55, 0.45), (1, 2.15, 0.7)] as [(CGFloat, CGFloat, CGFloat)] { c.stroke(CartArt.ink, 0.1, .oval(x, y, r, r)) }
            for (x, y, r) in [(0.55, 1.55, 0.45), (1.45, 1.55, 0.45), (1, 2.15, 0.7)] as [(CGFloat, CGFloat, CGFloat)] { c.fill(.hex(0x4FB548), .oval(x, y, r, r)) }
            c.fill(.hex(0x86DB6F), .oval(0.75, 2.4, 0.22, 0.16))
            for (x, y) in [(0.5, 1.5), (1.4, 1.75), (1.1, 1.4), (1.3, 2.4)] as [(CGFloat, CGFloat)] { c.outlined(.hex(0xFF4D4D), .oval(x, y, 0.1, 0.1), width: 0.03) }
        },
        Decoration(id: 2, name: "Pine", width: 2, height: 3) { c in
            c.outlined(.hex(0x7A4B2E), .box(0.85, 0, 0.3, 0.6))
            for (y, half) in [(0.45, 0.85), (1.1, 0.68), (1.75, 0.5)] as [(CGFloat, CGFloat)] {
                c.outlined(.hex(0x2E8B57), .shape([(1 - half, y), (1, y + 1.1), (1 + half, y)]))
                c.fill(.hex(0x56B87C), .shape([(1 - half * 0.6, y + 0.12), (0.95, y + 0.8), (0.9, y + 0.12)]))
            }
        },
        Decoration(id: 3, name: "Palm", width: 3, height: 3) { c in
            c.stroke(CartArt.ink, 0.38, .curve((1.3, 0.1), (1.2, 1.2), (1.6, 2.1)))
            c.stroke(.hex(0xC08A4E), 0.28, .curve((1.3, 0.1), (1.2, 1.2), (1.6, 2.1)))
            let leaves: [((CGFloat, CGFloat), (CGFloat, CGFloat))] = [((0.7, 2.9), (0.25, 1.9)), ((2.5, 2.9), (2.8, 1.9)), ((1.1, 3.0), (0.6, 2.6)), ((2.2, 3.0), (2.6, 2.6))]
            for (bend, tip) in leaves { c.stroke(CartArt.ink, 0.32, .curve((1.6, 2.15), bend, tip)) }
            for (bend, tip) in leaves { c.stroke(.hex(0x3DBB52), 0.22, .curve((1.6, 2.15), bend, tip)) }
            for x in [1.45, 1.75] as [CGFloat] { c.outlined(.hex(0x7A4B2E), .oval(x, 2.0, 0.13, 0.13), width: 0.04) }
        },
        Decoration(id: 4, name: "Flower", width: 1, height: 1) { c in
            c.stroke(.hex(0x2E8B57), 0.08, .shape([(0.5, 0), (0.5, 0.5)], closed: false))
            c.fill(.hex(0x3DBB52), .oval(0.65, 0.2, 0.14, 0.07))
            petals(c, 0xFF7AB8)
        },
        Decoration(id: 5, name: "Sunflower", width: 1, height: 2) { c in
            c.stroke(.hex(0x2E8B57), 0.1, .shape([(0.5, 0), (0.5, 1.4)], closed: false))
            for (x, y) in [(0.68, 0.5), (0.32, 0.8)] as [(CGFloat, CGFloat)] { c.outlined(.hex(0x3DBB52), .oval(x, y, 0.18, 0.09), width: 0.03) }
            c.outlined(.hex(0xFFD21F), .star(0.5, 1.45, 0.46, inner: 0.72), width: 0.04)
            c.outlined(.hex(0x7A4B2E), .oval(0.5, 1.45, 0.2, 0.2), width: 0.03)
        },
        Decoration(id: 6, name: "Bush", width: 2, height: 1) { c in
            let bumps: [(CGFloat, CGFloat, CGFloat)] = [(0.45, 0.35, 0.33), (1, 0.5, 0.43), (1.55, 0.35, 0.33)]
            for (x, y, r) in bumps { c.stroke(CartArt.ink, 0.1, .oval(x, y, r, r)) }
            for (x, y, r) in bumps { c.fill(.hex(0x3DAA52), .oval(x, y, r, r)) }
            for (x, y) in [(0.4, 0.4), (0.9, 0.65), (1.25, 0.4), (1.65, 0.45)] as [(CGFloat, CGFloat)] { c.fill(.hex(0xFF7AB8), .oval(x, y, 0.07, 0.07)) }
        },
        Decoration(id: 7, name: "Toadstool", width: 1, height: 1) { c in
            c.outlined(.hex(0xFFF1DC), .box(0.35, 0.03, 0.3, 0.45, 0.1))
            let cap = CGMutablePath()
            cap.move(to: CGPoint(x: 0.07, y: 0.42))
            cap.addCurve(to: CGPoint(x: 0.93, y: 0.42), control1: CGPoint(x: 0.07, y: 1.08), control2: CGPoint(x: 0.93, y: 1.08))
            cap.closeSubpath()
            c.outlined(.hex(0xFF4D4D), cap)
            for (x, y, r) in [(0.32, 0.6, 0.08), (0.6, 0.72, 0.09), (0.74, 0.52, 0.06)] as [(CGFloat, CGFloat, CGFloat)] { c.fill(.hex(0xFFFFFF), .oval(x, y, r, r)) }
        },
        Decoration(id: 8, name: "Cactus", width: 2, height: 2) { c in
            let arms = [CGPath.shape([(1, 0.1), (1, 1.65)], closed: false), .shape([(1, 0.7), (0.45, 0.7), (0.45, 1.2)], closed: false), .shape([(1, 0.95), (1.55, 0.95), (1.55, 1.5)], closed: false)]
            for arm in arms { c.stroke(CartArt.ink, 0.5, arm) }
            for arm in arms { c.stroke(.hex(0x3DAA52), 0.4, arm) }
            c.outlined(.hex(0xFF7AB8), .star(1, 1.82, 0.15, inner: 0.6), width: 0.03)
        },
        Decoration(id: 9, name: "House", width: 3, height: 3) { c in
            c.outlined(.hex(0xB9774A), .box(2.1, 2.0, 0.3, 0.75))
            c.outlined(.hex(0xFFE6A3), .box(0.35, 0.05, 2.3, 1.55))
            c.outlined(.hex(0xE8503A), .shape([(0.08, 1.55), (1.5, 2.9), (2.92, 1.55)]))
            c.outlined(.hex(0x7A4B2E), .box(1.2, 0.05, 0.6, 0.95, 0.08))
            c.fill(.hex(0xFFD21F), .oval(1.68, 0.5, 0.05, 0.05))
            for x in [0.55, 2.0] as [CGFloat] { window(c, x, 0.65, 0.45, 0.5) }
            c.outlined(.hex(0x8FE3FF), .oval(1.5, 2.05, 0.22, 0.22), width: 0.04)
        },
        Decoration(id: 10, name: "Castle", width: 4, height: 4) { c in
            castleTower(c, x: 0.3, top: 2.4, roof: 0xFF5FB0)
            castleTower(c, x: 2.8, top: 2.4, roof: 0x2F8CFF)
            c.outlined(.hex(0xC4C9D9), .box(0.95, 0.05, 2.1, 1.7))
            for x in [0.95, 1.55, 2.15, 2.75] as [CGFloat] { c.outlined(.hex(0xC4C9D9), .box(x, 1.72, 0.3, 0.3)) }
            c.outlined(.hex(0x5A3420), gate(1.5, 0.05, 1.0, 1.15))
            for x in [1.8, 2.2] as [CGFloat] { c.stroke(.hex(0x2B1A10), 0.04, .shape([(x, 0.1), (x, 0.95)], closed: false)) }
        },
        Decoration(id: 11, name: "Tower", width: 2, height: 4) { c in
            c.outlined(.hex(0xC4C9D9), .box(0.5, 0.05, 1, 2.6))
            c.outlined(.hex(0xDDE1EC), .box(0.35, 2.5, 1.3, 0.3))
            c.outlined(.hex(0x9A55F0), .shape([(0.3, 2.8), (1, 3.75), (1.7, 2.8)]))
            window(c, 0.8, 1.6, 0.4, 0.55)
            c.outlined(.hex(0x5A3420), gate(0.75, 0.05, 0.5, 0.8))
        },
        Decoration(id: 12, name: "Lamp", width: 1, height: 3) { c in
            c.fill(.hex(0xFFF3A8, 0.35), .oval(0.5, 2.4, 0.5, 0.5))
            c.outlined(.hex(0x4A4663), .box(0.44, 0.05, 0.12, 2.1))
            c.outlined(.hex(0x4A4663), .box(0.28, 0.05, 0.44, 0.15, 0.04))
            c.outlined(.hex(0xFFE14D), .shape([(0.32, 2.2), (0.25, 2.65), (0.75, 2.65), (0.68, 2.2)]))
            c.outlined(.hex(0x4A4663), .shape([(0.2, 2.65), (0.5, 2.9), (0.8, 2.65)]))
        },
        Decoration(id: 13, name: "Fence", width: 1, height: 1) { c in
            for y in [0.22, 0.5] as [CGFloat] { c.outlined(.hex(0xE9EDF6), .box(0, y, 1, 0.12), width: 0.03) }
            for x in [0.14, 0.62] as [CGFloat] { c.outlined(.hex(0xFFFFFF), .shape([(x, 0.03), (x, 0.68), (x + 0.12, 0.84), (x + 0.24, 0.68), (x + 0.24, 0.03)]), width: 0.035) }
        },
        Decoration(id: 14, name: "Balloons", width: 2, height: 3) { c in
            for (x, y, color) in [(0.5, 1.9, 0xFF4D4D), (1.5, 1.9, 0x2F8CFF), (1, 2.35, 0xFFD21F)] as [(CGFloat, CGFloat, UInt32)] {
                c.stroke(CartArt.ink, 0.03, .curve((x, y - 0.4), (x, 0.8), (1, 0.1)))
                c.outlined(.hex(color), .oval(x, y, 0.42, 0.5))
                c.fill(.hex(0xFFFFFF, 0.6), .oval(x - 0.15, y + 0.2, 0.08, 0.13))
            }
        },
        Decoration(id: 15, name: "Cloud", width: 3, height: 2) { c in
            let puffs: [(CGFloat, CGFloat, CGFloat)] = [(0.6, 0.65, 0.42), (1.4, 0.95, 0.65), (2.3, 0.7, 0.5)]
            for (x, y, r) in puffs { c.stroke(CartArt.ink, 0.1, .oval(x, y, r, r)) }
            c.outlined(.hex(0xFFFFFF), .box(0.5, 0.25, 1.95, 0.4, 0.2))
            for (x, y, r) in puffs { c.fill(.hex(0xFFFFFF), .oval(x, y, r, r)) }
        },
        Decoration(id: 16, name: "Rainbow", width: 4, height: 2) { c in
            for (i, color) in ([0xFF4D4D, 0xFF9A1F, 0xFFE14D, 0x3DDC6B, 0x2F8CFF, 0x9A55F0] as [UInt32]).enumerated() {
                let r = 1.82 - CGFloat(i) * 0.16
                let arc = CGMutablePath()
                arc.addArc(center: CGPoint(x: 2, y: 0), radius: r, startAngle: 0, endAngle: .pi, clockwise: false)
                if i == 0 { c.stroke(CartArt.ink, 0.26, arc) }
                if i == 5 { c.stroke(CartArt.ink, 0.26, arc) }
                c.stroke(.hex(color), 0.17, arc)
            }
        },
        Decoration(id: 17, name: "Volcano", width: 4, height: 3) { c in
            for (x, y, r) in [(1.5, 2.75, 0.17), (2.45, 2.7, 0.2), (2, 2.6, 0.22)] as [(CGFloat, CGFloat, CGFloat)] { c.outlined(.hex(0xFF9A1F), .oval(x, y, r, r)) }
            c.outlined(.hex(0x7A5A66), .shape([(0.08, 0.05), (1.45, 2.2), (2.55, 2.2), (3.92, 0.05)]))
            c.fill(.hex(0xFF5A1F), .shape([(1.45, 2.2), (2.55, 2.2), (2.8, 1.6), (2.45, 1.75), (2.25, 1.0), (2, 1.7), (1.75, 1.3), (1.55, 1.8), (1.25, 1.75)]))
            c.fill(.hex(0xFFD21F), .box(1.55, 2.08, 0.9, 0.12, 0.05))
        },
        Decoration(id: 18, name: "Dinosaur", width: 4, height: 4) { c in
            for (x, y) in [(1.0, 1.75), (1.45, 2.05), (1.9, 2.5), (2.15, 3.05)] as [(CGFloat, CGFloat)] { c.outlined(.hex(0xFF9A1F), .shape([(x - 0.25, y - 0.2), (x - 0.12, y + 0.32), (x + 0.25, y + 0.1)])) }
            for x in [1.35, 2.3] as [CGFloat] { c.outlined(.hex(0x45B255), .box(x, 0.05, 0.5, 0.9, 0.12)) }
            let body = CGMutablePath()
            body.move(to: CGPoint(x: 0.1, y: 0.95))
            body.addCurve(to: CGPoint(x: 2.3, y: 2.6), control1: CGPoint(x: 1.0, y: 1.9), control2: CGPoint(x: 1.7, y: 1.8))
            body.addLine(to: CGPoint(x: 2.3, y: 3.3))
            body.addCurve(to: CGPoint(x: 3.85, y: 3.1), control1: CGPoint(x: 2.4, y: 3.95), control2: CGPoint(x: 3.7, y: 3.85))
            body.addLine(to: CGPoint(x: 3.8, y: 2.75))
            body.addLine(to: CGPoint(x: 3.05, y: 2.6))
            body.addCurve(to: CGPoint(x: 0.1, y: 0.95), control1: CGPoint(x: 3.3, y: 0.3), control2: CGPoint(x: 1.6, y: 0.2))
            c.outlined(.hex(0x5AD465), body)
            c.outlined(.hex(0xFFFFFF), .oval(2.85, 3.3, 0.17, 0.17), width: 0.04)
            c.fill(CartArt.ink, .oval(2.9, 3.3, 0.08, 0.08))
            for x in [3.15, 3.38, 3.6] as [CGFloat] { c.outlined(.hex(0xFFFFFF), .shape([(x, 2.78), (x + 0.09, 2.6), (x + 0.18, 2.8)]), width: 0.025) }
            c.stroke(CartArt.ink, 0.22, .shape([(2.8, 1.9), (3.25, 1.75)], closed: false))
            c.stroke(.hex(0x5AD465), 0.13, .shape([(2.8, 1.9), (3.25, 1.75)], closed: false))
        },
        Decoration(id: 19, name: "Robot", width: 2, height: 3) { c in
            for x in [0.55, 1.15] as [CGFloat] { c.outlined(.hex(0x7886A3), .box(x, 0.05, 0.3, 0.5, 0.05)) }
            for x in [0.1, 1.68] as [CGFloat] { c.outlined(.hex(0x7886A3), .box(x, 0.7, 0.22, 0.75, 0.1)) }
            c.outlined(.hex(0xB9C4DB), .box(0.4, 0.5, 1.2, 1.1, 0.12))
            c.stroke(CartArt.ink, 0.06, .shape([(1, 2.5), (1, 2.8)], closed: false))
            c.outlined(.hex(0xFF4D4D), .oval(1, 2.84, 0.09, 0.09), width: 0.04)
            c.outlined(.hex(0xDDE3F0), .box(0.45, 1.7, 1.1, 0.8, 0.15))
            for x in [0.78, 1.22] as [CGFloat] { c.outlined(.hex(0x5FE0FF), .oval(x, 2.18, 0.13, 0.13), width: 0.04) }
            c.stroke(CartArt.ink, 0.05, .shape([(0.8, 1.88), (1.2, 1.88)], closed: false))
            for (i, color) in ([0xFF4D4D, 0xFFE14D, 0x3DDC6B] as [UInt32]).enumerated() { c.outlined(.hex(color), .oval(0.7 + CGFloat(i) * 0.3, 1.1, 0.09, 0.09), width: 0.03) }
        },
        Decoration(id: 20, name: "Rocket", width: 2, height: 4) { c in
            c.outlined(.hex(0xFF9A1F), .shape([(0.72, 0.62), (1, 0.05), (1.28, 0.62)]))
            for flip in [-1, 1] as [CGFloat] { c.outlined(.hex(0xFF4D4D), .shape([(1 + flip * 0.4, 1.5), (1 + flip * 0.88, 0.75), (1 + flip * 0.88, 0.45), (1 + flip * 0.35, 0.75)])) }
            let hull = CGMutablePath()
            hull.move(to: CGPoint(x: 0.62, y: 0.62))
            hull.addCurve(to: CGPoint(x: 1, y: 3.85), control1: CGPoint(x: 0.35, y: 2.2), control2: CGPoint(x: 0.6, y: 3.2))
            hull.addCurve(to: CGPoint(x: 1.38, y: 0.62), control1: CGPoint(x: 1.4, y: 3.2), control2: CGPoint(x: 1.65, y: 2.2))
            hull.closeSubpath()
            c.outlined(.hex(0xF1F3FA), hull)
            c.outlined(.hex(0x8FE3FF), .oval(1, 2.35, 0.24, 0.24))
            c.fill(.hex(0xFF4D4D), .box(0.58, 1.3, 0.84, 0.18))
        },
        Decoration(id: 21, name: "Snowman", width: 2, height: 3) { c in
            for (y, r) in [(0.62, 0.58), (1.45, 0.45), (2.1, 0.34)] as [(CGFloat, CGFloat)] { c.outlined(.hex(0xFFFFFF), .oval(1, y, r, r)) }
            c.outlined(.hex(0xFF4D4D), .box(0.68, 1.72, 0.64, 0.16, 0.06), width: 0.04)
            c.outlined(.hex(0x3B3A4D), .box(0.55, 2.36, 0.9, 0.1, 0.03), width: 0.03)
            c.outlined(.hex(0x3B3A4D), .box(0.72, 2.42, 0.56, 0.42, 0.03), width: 0.03)
            for x in [0.89, 1.11] as [CGFloat] { c.fill(CartArt.ink, .oval(x, 2.18, 0.045, 0.045)) }
            c.outlined(.hex(0xFF9A1F), .shape([(1, 2.12), (1.34, 2.05), (1, 2.02)]), width: 0.025)
            for y in [1.3, 1.55] as [CGFloat] { c.fill(CartArt.ink, .oval(1, y, 0.05, 0.05)) }
        },
        Decoration(id: 22, name: "Pumpkin", width: 1, height: 1) { c in
            c.outlined(.hex(0x3DAA52), .box(0.45, 0.72, 0.12, 0.2, 0.04), width: 0.03)
            c.outlined(.hex(0xFF8A1F), .oval(0.5, 0.42, 0.42, 0.36))
            for x in [0.33, 0.67] as [CGFloat] { c.fill(CartArt.ink, .shape([(x - 0.09, 0.46), (x, 0.62), (x + 0.09, 0.46)])) }
            c.fill(CartArt.ink, .shape([(0.24, 0.34), (0.4, 0.28), (0.5, 0.34), (0.6, 0.28), (0.76, 0.34), (0.62, 0.18), (0.38, 0.18)]))
        },
        Decoration(id: 23, name: "Crystals", width: 2, height: 2) { c in
            for (x, h, w, color) in [(0.5, 1.1, 0.26, 0x9A55F0), (1.5, 1.25, 0.27, 0x2F8CFF), (1, 1.8, 0.34, 0x5FE0FF)] as [(CGFloat, CGFloat, CGFloat, UInt32)] {
                c.outlined(.hex(color), .shape([(x - w, 0.05), (x - w, h - 0.35), (x, h), (x + w, h - 0.35), (x + w, 0.05)]))
                c.fill(.hex(0xFFFFFF, 0.45), .shape([(x - w * 0.7, 0.12), (x - w * 0.7, h - 0.4), (x - w * 0.2, h - 0.22), (x - w * 0.2, 0.12)]))
            }
        },
        Decoration(id: 24, name: "Window", width: 1, height: 1) { c in window(c, 0.12, 0.1, 0.76, 0.8) },
        Decoration(id: 25, name: "Door", width: 1, height: 2) { c in
            c.outlined(.hex(0x9A5E38), gate(0.1, 0.05, 0.8, 1.8))
            c.fill(.hex(0xFFD21F), .oval(0.74, 0.85, 0.06, 0.06))
        },
        Decoration(id: 26, name: "Torch", width: 1, height: 1) { c in
            c.fill(.hex(0xFFE14D, 0.3), .oval(0.5, 0.68, 0.32, 0.31))
            c.outlined(.hex(0x7A4B2E), .box(0.43, 0.05, 0.14, 0.5), width: 0.035)
            c.outlined(.hex(0xFF7A1F), .shape([(0.32, 0.55), (0.36, 0.76), (0.5, 0.96), (0.64, 0.76), (0.68, 0.55)]), width: 0.03)
            c.fill(.hex(0xFFE14D), .shape([(0.42, 0.57), (0.5, 0.8), (0.58, 0.57)]))
        },
    ]

    private static func petals(_ c: CGContext, _ color: UInt32) {
        for ring in [true, false] {
            for i in 0..<5 {
                let angle = CGFloat(i) * 2 * .pi / 5 + .pi / 2
                let petal = CGPath.oval(0.5 + cos(angle) * 0.2, 0.62 + sin(angle) * 0.2, 0.14, 0.14)
                if ring { c.stroke(CartArt.ink, 0.08, petal) } else { c.fill(.hex(color), petal) }
            }
        }
        c.fill(.hex(0xFFE14D), .oval(0.5, 0.62, 0.12, 0.12))
    }

    private static func window(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) {
        c.outlined(.hex(0x8FE3FF), .box(x, y, w, h, 0.04), width: 0.05)
        c.stroke(CartArt.ink, 0.04, .shape([(x + w / 2, y), (x + w / 2, y + h)], closed: false))
        c.stroke(CartArt.ink, 0.04, .shape([(x, y + h / 2), (x + w, y + h / 2)], closed: false))
    }

    /// A doorway with a round top.
    private static func gate(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGPath {
        let path = CGMutablePath()
        path.move(to: CGPoint(x: x, y: y))
        path.addLine(to: CGPoint(x: x, y: y + h - w / 2))
        path.addArc(center: CGPoint(x: x + w / 2, y: y + h - w / 2), radius: w / 2, startAngle: .pi, endAngle: 0, clockwise: true)
        path.addLine(to: CGPoint(x: x + w, y: y))
        path.closeSubpath()
        return path
    }

    private static func castleTower(_ c: CGContext, x: CGFloat, top: CGFloat, roof: UInt32) {
        c.outlined(.hex(0xDDE1EC), .box(x, 0.05, 0.9, top))
        c.outlined(.hex(roof), .shape([(x - 0.18, top), (x + 0.45, top + 1.2), (x + 1.08, top)]))
        window(c, x + 0.27, top - 0.8, 0.36, 0.48)
    }
}
