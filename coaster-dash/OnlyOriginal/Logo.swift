import CoreGraphics

/// Spike Dash: the I is a spike off the track.
extension LogoArt {
    /// The room the whole logo needs, in letter heights.
    static let size = CGSize(width: 5.2, height: 2.95)

    static func draw(_ c: CGContext) {
        // Leaning forwards, as if it is off already.
        c.concatenate(CGAffineTransform(a: 1, b: 0, c: 0.14, d: 1, tx: 0, ty: 0))
        let top = word("SPIKE", x: 0.2, y: 1.45), bottom = word("DASH", x: 1.02, y: 0.24)
        let spike = CGPath.shape([(1.99, 1.45), (2.29, 2.72), (2.59, 1.45)])
        let streaks: [CGPath] = [.box(0.3, 0.86, 0.52, 0.13), .box(0.05, 0.6, 0.77, 0.13), .box(0.42, 0.34, 0.4, 0.13)]
        back(c, [top, bottom, spike] + streaks)
        fill(c, top, .hex(0xFFFFFF), shade: .hex(0xCFE6FA), from: 1.45)
        fill(c, bottom, .hex(0xFFD21F), shade: .hex(0xFF9F1C), from: 0.24)
        fill(c, spike, .hex(0xFF4D4D), shade: .hex(0xD42F45), from: 1.45)
        c.fill(.hex(0xFFB3AE), .shape([(2.27, 2.42), (2.13, 1.86), (2.23, 1.86)]))
        for streak in streaks { c.fill(.hex(0xFFFFFF), streak) }
    }
}
