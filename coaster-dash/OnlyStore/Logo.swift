import CoreGraphics

/// Coaster Capers: the O is a loop the loop, and the track it belongs to runs on under the letters.
extension LogoArt {
    /// The room the whole logo needs, in letter heights.
    static let size = CGSize(width: 7.3, height: 3.1)

    static func draw(_ c: CGContext) {
        // Leaning forwards, as if it is off already.
        c.concatenate(CGAffineTransform(a: 1, b: 0, c: 0.12, d: 1, tx: 0, ty: 0))
        let top = word("COASTER", x: 0.16, y: 1.6), bottom = word("CAPERS", x: 0.82, y: 0.26)
        let middle = CGPoint(x: 1.59, y: 2.14), radius: CGFloat = 0.45
        let ring = CGPath.oval(middle.x, middle.y, radius, radius).copy(strokingWithWidth: 0.27, lineCap: .round, lineJoin: .round, miterLimit: 1)
        back(c, [top, bottom, ring])
        fill(c, top, .hex(0xFFFFFF), shade: .hex(0xCFE6FA), from: 1.6)
        fill(c, bottom, .hex(0xFFD21F), shade: .hex(0xFF9F1C), from: 0.26)
        c.fill(.hex(0xFF4D4D), ring)
        // Sleepers across the rails.
        for i in 0..<12 {
            let angle = CGFloat(i) * .pi / 6, from = radius - 0.07, to = radius + 0.07
            c.stroke(CartArt.ink, 0.045, .shape([(middle.x + cos(angle) * from, middle.y + sin(angle) * from), (middle.x + cos(angle) * to, middle.y + sin(angle) * to)], closed: false))
        }
    }
}
