import CoreGraphics

/// The Spike Dash name, drawn from scratch rather than typed: the I is a spike off the track.
/// Each letter is a line one unit tall, drawn thick.
enum LogoArt {
    /// The room the whole logo needs, in letter heights.
    static let size = CGSize(width: 5.2, height: 2.95)

    private static let thick: CGFloat = 0.25

    static func image(pixels: Int) -> CGImage {
        let scale = CGFloat(pixels) / size.width
        return Drawing.image(width: pixels, height: Int(size.height * scale)) { c in
            c.scaleBy(x: scale, y: scale)
            draw(c)
        }
    }

    static func draw(_ c: CGContext) {
        // Leaning forwards, as if it is off already.
        c.concatenate(CGAffineTransform(a: 1, b: 0, c: 0.14, d: 1, tx: 0, ty: 0))
        let top = word("SPIKE", x: 0.2, y: 1.45), bottom = word("DASH", x: 1.02, y: 0.24)
        let spike = CGPath.shape([(1.99, 1.45), (2.29, 2.72), (2.59, 1.45)])
        let streaks: [CGPath] = [.box(0.3, 0.86, 0.52, 0.13), .box(0.05, 0.6, 0.77, 0.13), .box(0.42, 0.34, 0.4, 0.13)]
        let all = CGMutablePath()
        for path in [top, bottom, spike] + streaks { all.addPath(path) }
        // One dark shape behind everything, with a solid edge underneath like the buttons.
        c.setLineJoin(.round)
        for drop in stride(from: CGFloat(0.13), through: 0, by: -0.01) {
            c.saveGState()
            c.translateBy(x: 0, y: -drop)
            c.setFillColor(CartArt.ink)
            c.setStrokeColor(CartArt.ink)
            c.setLineWidth(0.17)
            c.addPath(all)
            c.drawPath(using: .fillStroke)
            c.restoreGState()
        }
        fill(c, top, .hex(0xFFFFFF), shade: .hex(0xCFE6FA), from: 1.45)
        fill(c, bottom, .hex(0xFFD21F), shade: .hex(0xFF9F1C), from: 0.24)
        fill(c, spike, .hex(0xFF4D4D), shade: .hex(0xD42F45), from: 1.45)
        c.fill(.hex(0xFFB3AE), .shape([(2.27, 2.42), (2.13, 1.86), (2.23, 1.86)]))
        for streak in streaks { c.fill(.hex(0xFFFFFF), streak) }
    }

    /// The bottom part of each letter is a darker colour, in a straight band.
    private static func fill(_ c: CGContext, _ path: CGPath, _ color: CGColor, shade: CGColor, from bottom: CGFloat) {
        c.fill(color, path)
        c.saveGState()
        c.addPath(path)
        c.clip()
        c.fill(shade, .box(-1, bottom, 8, 0.3))
        c.restoreGState()
    }

    private static func word(_ text: String, x: CGFloat, y: CGFloat) -> CGPath {
        let path = CGMutablePath()
        var x = x
        for letter in text {
            let (width, lines) = strokes(letter)
            for line in lines {
                path.addPath(line, transform: CGAffineTransform(translationX: x, y: y))
            }
            x += width + 0.13
        }
        return path
    }

    /// Straight cuts only, with the corners knocked off, so it matches the spike.
    private static func strokes(_ letter: Character) -> (width: CGFloat, lines: [CGPath]) {
        let t = thick, cut: CGFloat = 0.13
        /// A shape with a hole in it.
        func ring(_ outside: [(CGFloat, CGFloat)], _ hole: [(CGFloat, CGFloat)]) -> CGPath {
            let path = CGMutablePath()
            path.addPath(.shape(outside))
            path.addPath(.shape(hole))
            return path
        }
        switch letter {
        case "S":
            return (0.8, [.shape([(0.8, 1), (cut, 1), (0, 1 - cut), (0, 0.375 + cut), (cut, 0.375), (0.8 - t, 0.375), (0.8 - t, t), (0, t), (0, 0),
                                  (0.8 - cut, 0), (0.8, cut), (0.8, 0.625 - cut), (0.8 - cut, 0.625), (t, 0.625), (t, 1 - t), (0.8, 1 - t)])])
        case "P":
            return (0.8, [ring([(0, 0), (0, 1), (0.8 - cut, 1), (0.8, 1 - cut), (0.8, 0.29 + cut), (0.8 - cut, 0.29), (t, 0.29), (t, 0)],
                               [(t, 0.54), (0.8 - t, 0.54), (0.8 - t, 1 - t), (t, 1 - t)])])
        case "I": return (0.62, []) // Drawn as the spike.
        case "K":
            return (0.86, [.shape([(0, 0), (0, 1), (t, 1), (t, 0.62), (0.53, 1), (0.86, 1), (0.52, 0.5), (0.86, 0), (0.53, 0), (t, 0.38), (t, 0)])])
        case "E": return (0.72, [.box(0, 0, t, 1), .box(0, 0, 0.72, t), .box(0, 0.375, 0.64, t), .box(0, 1 - t, 0.72, t)])
        case "D":
            return (0.86, [ring([(0, 0), (0, 1), (0.62, 1), (0.86, 0.76), (0.86, 0.24), (0.62, 0)],
                                [(t, t), (0.52, t), (0.86 - t, 0.34), (0.86 - t, 0.66), (0.52, 1 - t), (t, 1 - t)])])
        case "A":
            return (0.94, [ring([(0, 0), (0.47, 1.1), (0.94, 0), (0.67, 0), (0.6, 0.17), (0.34, 0.17), (0.27, 0)], [(0.42, 0.37), (0.52, 0.37), (0.47, 0.5)])])
        case "H": return (0.84, [.box(0, 0, t, 1), .box(0.84 - t, 0, t, 1), .box(0, 0.375, 0.84, t)])
        default: return (0.4, [])
        }
    }
}
