import CoreGraphics

/// The minecart. The eyes are separate pictures so they can blink and look around.
enum CartArt {
    enum Mouth: CaseIterable { case smile, wow }

    static let ink = CGColor.hex(0x2A2140)

    /// Eye centres and size, as a fraction of the cart.
    static let eyes: [CGPoint] = [CGPoint(x: 0.47, y: 0.63), CGPoint(x: 0.77, y: 0.63)]
    static let eyeRadius: CGFloat = 0.135

    static func body(pixels: Int = 256) -> CGImage { Drawing.square(pixels, body) }

    static func body(_ c: CGContext) {
        for x in [0.26, 0.74] as [CGFloat] {
            c.fill(ink, .oval(x, 0.14, 0.14, 0.14))
            c.fill(.hex(0xDDE3F0), .oval(x, 0.14, 0.085, 0.085))
            c.fill(ink, .oval(x, 0.14, 0.03, 0.03))
        }
        c.outlined(.hex(0xFF4D4D), .box(0.06, 0.2, 0.88, 0.74, 0.16), line: ink, width: 0.045)
        c.fill(.hex(0xFF8A7A), .box(0.13, 0.84, 0.74, 0.05, 0.025))
        c.fill(.hex(0xD62F45), .box(0.06, 0.2, 0.88, 0.13, 0.06))
        c.fill(.hex(0xFFD21F), .box(0.06, 0.31, 0.88, 0.055))
        for x in [0.17, 0.5, 0.83] as [CGFloat] { c.fill(.hex(0xFFD9C9), .oval(x, 0.255, 0.025, 0.025)) }
    }

    static func eye(pixels: Int = 96) -> CGImage {
        Drawing.square(pixels) { c in
            c.fill(ink, .oval(0.5, 0.5, 0.5, 0.5))
            c.fill(.hex(0xFFFFFF), .oval(0.5, 0.5, 0.41, 0.41))
        }
    }

    static func pupil(pixels: Int = 64) -> CGImage {
        Drawing.square(pixels) { c in
            c.fill(ink, .oval(0.5, 0.5, 0.5, 0.5))
            c.fill(.hex(0xFFFFFF), .oval(0.64, 0.68, 0.16, 0.16))
        }
    }

    /// Drawn on a full-size square so it lines up with the body.
    static func mouth(_ mouth: Mouth, pixels: Int = 256) -> CGImage {
        Drawing.square(pixels) { c in draw(mouth, c) }
    }

    static func draw(_ mouth: Mouth, _ c: CGContext) {
        switch mouth {
        case .smile:
            let smile = CGMutablePath()
            smile.move(to: CGPoint(x: 0.51, y: 0.47))
            smile.addQuadCurve(to: CGPoint(x: 0.73, y: 0.47), control: CGPoint(x: 0.62, y: 0.35))
            c.stroke(ink, 0.045, smile)
        case .wow:
            c.fill(ink, .oval(0.62, 0.435, 0.07, 0.06))
            c.fill(.hex(0xFF9BA8), .oval(0.62, 0.415, 0.04, 0.028))
        }
    }
}
