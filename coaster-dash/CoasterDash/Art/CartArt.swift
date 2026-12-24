import CoreGraphics

/// How to draw a minecart and what it is wearing.
///
/// Everything uses the cart's own square: (0, 0) is bottom left, (1, 1) is top right, and it faces right.
/// Pictures reach a little outside the square, so there is room for fins, horns and hats.
enum CartArt {
    enum Mouth: CaseIterable { case smile, wow }

    struct Eye { let x, y, radius: CGFloat }

    static let ink = CGColor.hex(0x2A2140)

    /// The part of the cart's square a picture covers. Tall enough for a wizard's hat.
    static let frame = CGRect(x: -0.3, y: -0.1, width: 1.6, height: 1.9)

    /// One see-through layer of the cart, covering `frame` unless told otherwise.
    static func layer(pixels: Int = 384, frame: CGRect = frame, _ draw: (CGContext) -> Void) -> CGImage {
        let scale = CGFloat(pixels) / frame.width
        return Drawing.image(width: pixels, height: Int(frame.height * scale)) { c in
            c.scaleBy(x: scale, y: scale)
            c.translateBy(x: -frame.minX, y: -frame.minY)
            draw(c)
        }
    }

    /// The whole cart in one picture, for the garage and the app icon.
    static func draw(_ outfit: Outfit, _ c: CGContext, mouth: Mouth = .smile) {
        outfit.cart.draw(c)
        for eye in outfit.face.eyes { draw(eye, c) }
        outfit.face.mouth(c, mouth)
        outfit.face.over(c)
        outfit.hat.draw(c)
    }

    static func eyeball(_ c: CGContext, x: CGFloat, y: CGFloat, radius: CGFloat) { draw(Eye(x: x, y: y, radius: radius), c) }

    private static func draw(_ eye: Eye, _ c: CGContext) {
        let r = eye.radius
        c.saveGState()
        c.translateBy(x: eye.x - r, y: eye.y - r)
        c.scaleBy(x: r * 2, y: r * 2)
        eyeball(c)
        c.translateBy(x: 0.38, y: 0.3)
        c.scaleBy(x: 0.5, y: 0.5)
        pupil(c)
        c.restoreGState()
    }

    static func eyeball(_ c: CGContext) {
        c.fill(ink, .oval(0.5, 0.5, 0.5, 0.5))
        c.fill(.hex(0xFFFFFF), .oval(0.5, 0.5, 0.41, 0.41))
    }

    static func pupil(_ c: CGContext) {
        c.fill(ink, .oval(0.5, 0.5, 0.5, 0.5))
        c.fill(.hex(0xFFFFFF), .oval(0.64, 0.68, 0.16, 0.16))
    }

    // MARK: Building blocks for carts and faces

    static func wheels(_ c: CGContext, hub: CGColor = .hex(0xDDE3F0)) {
        for x in [0.26, 0.74] as [CGFloat] {
            c.fill(ink, .oval(x, 0.14, 0.14, 0.14))
            c.fill(hub, .oval(x, 0.14, 0.085, 0.085))
            c.fill(ink, .oval(x, 0.14, 0.03, 0.03))
        }
    }

    /// The box every cart shares: main colour, a shine along the top, a darker skirt and a stripe.
    static func box(_ c: CGContext, _ color: UInt32, shine: UInt32, skirt: UInt32, stripe: UInt32) {
        c.outlined(.hex(color), .box(0.06, 0.2, 0.88, 0.74, 0.16), line: ink, width: 0.045)
        c.saveGState()
        c.addPath(.box(0.06, 0.2, 0.88, 0.74, 0.16))
        c.clip()
        c.fill(.hex(skirt), .box(0.06, 0.2, 0.88, 0.13))
        c.fill(.hex(stripe), .box(0.06, 0.31, 0.88, 0.055))
        c.restoreGState()
        c.fill(.hex(shine), .box(0.15, 0.84, 0.7, 0.05, 0.025))
    }

    /// A plain cart to paint on.
    static func blank(_ c: CGContext, _ color: UInt32) {
        wheels(c)
        c.outlined(.hex(color), .box(0.06, 0.2, 0.88, 0.74, 0.16), line: ink, width: 0.045)
    }

    static func draw(_ stroke: Painting.Stroke, _ c: CGContext) {
        guard stroke.points.count >= 2 else { return }
        let path = CGMutablePath(), points = stride(from: 0, to: stroke.points.count - 1, by: 2).map { CGPoint(x: stroke.points[$0], y: stroke.points[$0 + 1]) }
        path.move(to: points[0])
        path.addLine(to: points[0]) // A single dab still leaves a dot.
        // Curves through the middles, so quick scribbles come out smooth.
        for (from, to) in zip(points, points.dropFirst()) {
            path.addQuadCurve(to: CGPoint(x: (from.x + to.x) / 2, y: (from.y + to.y) / 2), control: from)
        }
        path.addLine(to: points.last!)
        c.setBlendMode(stroke.color == nil ? .clear : .normal)
        c.stroke(.hex(stroke.color ?? 0), stroke.width, path)
        c.setBlendMode(.normal)
    }

    static func rivets(_ c: CGContext, _ color: UInt32) {
        for x in [0.17, 0.5, 0.83] as [CGFloat] { c.fill(.hex(color), .oval(x, 0.255, 0.025, 0.025)) }
    }

    static func plainMouth(_ c: CGContext, _ mouth: Mouth) {
        switch mouth {
        case .smile: c.stroke(ink, 0.045, .curve((0.51, 0.47), (0.62, 0.35), (0.73, 0.47)))
        case .wow:
            c.fill(ink, .oval(0.62, 0.435, 0.07, 0.06))
            c.fill(.hex(0xFF9BA8), .oval(0.62, 0.415, 0.04, 0.028))
        }
    }
}

extension CGPath {
    static func curve(_ from: (CGFloat, CGFloat), _ bend: (CGFloat, CGFloat), _ to: (CGFloat, CGFloat)) -> CGPath {
        let path = CGMutablePath()
        path.move(to: CGPoint(x: from.0, y: from.1))
        path.addQuadCurve(to: CGPoint(x: to.0, y: to.1), control: CGPoint(x: bend.0, y: bend.1))
        return path
    }

    static func heart(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> CGPath {
        let path = CGMutablePath()
        path.move(to: CGPoint(x: x, y: y - r))
        path.addCurve(to: CGPoint(x: x, y: y + r * 0.5), control1: CGPoint(x: x - r * 1.9, y: y + r * 0.3), control2: CGPoint(x: x - r * 0.8, y: y + r * 1.5))
        path.addCurve(to: CGPoint(x: x, y: y - r), control1: CGPoint(x: x + r * 0.8, y: y + r * 1.5), control2: CGPoint(x: x + r * 1.9, y: y + r * 0.3))
        return path
    }
}
