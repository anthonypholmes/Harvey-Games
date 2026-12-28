import CoreGraphics

/// The letters for the game's name, drawn from scratch rather than typed. Each is one unit tall.
/// The name itself is in `Logo.swift`, in `OnlyOriginal` and `OnlyStore`.
enum LogoArt {
    private static let thick: CGFloat = 0.25

    static func image(pixels: Int) -> CGImage {
        let scale = CGFloat(pixels) / size.width
        return Drawing.image(width: pixels, height: Int(size.height * scale)) { c in
            c.scaleBy(x: scale, y: scale)
            draw(c)
        }
    }

    /// One dark shape behind everything, with a solid edge underneath like the buttons.
    static func back(_ c: CGContext, _ paths: [CGPath]) {
        let all = CGMutablePath()
        for path in paths { all.addPath(path) }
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
    }

    /// The bottom part of each letter is a darker colour, in a straight band.
    static func fill(_ c: CGContext, _ path: CGPath, _ color: CGColor, shade: CGColor, from bottom: CGFloat) {
        c.fill(color, path)
        c.saveGState()
        c.addPath(path)
        c.clip()
        c.fill(shade, .box(-1, bottom, 12, 0.3))
        c.restoreGState()
    }

    static func word(_ text: String, x: CGFloat, y: CGFloat) -> CGPath {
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
        case "O": return (1, []) // Drawn as a loop.
        case "K":
            return (0.86, [.shape([(0, 0), (0, 1), (t, 1), (t, 0.62), (0.53, 1), (0.86, 1), (0.52, 0.5), (0.86, 0), (0.53, 0), (t, 0.38), (t, 0)])])
        case "C":
            return (0.8, [.shape([(0.8, 1), (cut, 1), (0, 1 - cut), (0, cut), (cut, 0), (0.8, 0), (0.8, t), (t, t), (t, 1 - t), (0.8, 1 - t)])])
        case "T": return (0.84, [.box(0, 1 - t, 0.84, t), .box(0.42 - t / 2, 0, t, 1)])
        case "R":
            return (0.84, [ring([(0, 0), (0, 1), (0.8 - cut, 1), (0.8, 1 - cut), (0.8, 0.33 + cut), (0.66, 0.35), (0.84, 0), (0.55, 0), (0.4, 0.31), (t, 0.31), (t, 0)],
                                [(t, 0.55), (0.8 - t, 0.55), (0.8 - t, 1 - t), (t, 1 - t)])])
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
