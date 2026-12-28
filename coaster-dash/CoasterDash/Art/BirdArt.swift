import CoreGraphics

/// What he looks like as a bird. It is drawn in the cart's own square, and keeps his eyes, glasses and hat.
enum BirdArt {
    private static let main = CGColor.hex(0xFF8A1F), light = CGColor.hex(0xFFE9A8), dark = CGColor.hex(0xE8571C)

    /// Where the wing joins on, and turns.
    static let shoulder = CGPoint(x: 0.28, y: 0.44)

    static func body(_ c: CGContext) {
        for (x, y) in [(-0.22, 0.66), (-0.26, 0.5), (-0.2, 0.36)] as [(CGFloat, CGFloat)] {
            c.outlined(dark, .shape([(0.2, 0.56), (x, y + 0.06), (x - 0.02, y - 0.05), (0.2, 0.4)]), width: 0.035)
        }
        for x in [0.42, 0.58] as [CGFloat] {
            c.stroke(CartArt.ink, 0.11, .shape([(x, 0.16), (x - 0.08, 0.03)], closed: false))
            c.stroke(.hex(0xFFC21F), 0.05, .shape([(x, 0.16), (x - 0.08, 0.03)], closed: false))
        }
        c.outlined(main, .oval(0.5, 0.52, 0.44, 0.42), width: 0.045)
        c.saveGState()
        c.addPath(.oval(0.5, 0.52, 0.44, 0.42))
        c.clip()
        c.fill(light, .oval(0.62, 0.22, 0.34, 0.26))
        c.restoreGState()
    }

    /// The beak.
    static func head(_ c: CGContext) {
        c.outlined(.hex(0xFFC21F), .shape([(0.86, 0.6), (1.2, 0.47), (0.86, 0.36)]), width: 0.04)
        c.stroke(CartArt.ink, 0.03, .shape([(0.88, 0.48), (1.08, 0.48)], closed: false))
    }

    /// Stretched out behind him, as when he glides. Flapping turns it about the shoulder.
    static func wing(_ c: CGContext) {
        c.translateBy(x: -0.14, y: -0.06)
        let path = CGMutablePath()
        path.move(to: CGPoint(x: 0.6, y: 0.5))
        path.addCurve(to: CGPoint(x: 0.0, y: 0.98), control1: CGPoint(x: 0.56, y: 0.82), control2: CGPoint(x: 0.3, y: 0.98))
        path.addQuadCurve(to: CGPoint(x: 0.06, y: 0.76), control: CGPoint(x: -0.04, y: 0.86))
        path.addQuadCurve(to: CGPoint(x: 0.14, y: 0.58), control: CGPoint(x: 0.02, y: 0.66))
        path.addQuadCurve(to: CGPoint(x: 0.26, y: 0.42), control: CGPoint(x: 0.12, y: 0.48))
        path.addQuadCurve(to: CGPoint(x: 0.6, y: 0.5), control: CGPoint(x: 0.5, y: 0.34))
        c.outlined(dark, path, width: 0.04)
        c.stroke(.hex(0xFFB05C), 0.035, .curve((0.16, 0.84), (0.36, 0.78), (0.46, 0.58)))
    }
}
