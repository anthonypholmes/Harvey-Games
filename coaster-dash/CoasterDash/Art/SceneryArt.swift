import CoreGraphics
import Foundation

/// The moving background. Each strip joins up with itself, so copies can sit side by side forever.
enum SceneryArt {
    static let size = CGSize(width: 1024, height: 512)

    static func sky(_ theme: Theme) -> CGImage {
        Drawing.image(width: 4, height: 512) { c in
            let gradient = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
                                      colors: [theme.skyBottom, theme.skyTop] as CFArray, locations: [0, 1])!
            c.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: 512), options: [])
        }
    }

    /// Clouds, stars and leaves near the top of the screen.
    static func high(_ theme: Theme) -> CGImage {
        strip { c in
            switch theme.id {
            case .park:
                for (x, y, s) in [(150, 380, 1.0), (470, 440, 0.7), (760, 350, 1.2)] as [(CGFloat, CGFloat, CGFloat)] { cloud(c, x, y, s, .hex(0xFFFFFF, 0.9)) }
            case .jungle:
                for (x, y, s) in [(260, 330, 0.8), (720, 380, 1.0)] as [(CGFloat, CGFloat, CGFloat)] { cloud(c, x, y, s, .hex(0xFFFFFF, 0.35)) }
                for i in 0..<16 {
                    let x = CGFloat(i) * 64 + 32, drop = 40 + 34 * noise(i)
                    c.stroke(.hex(0x1C6B4C), 5, .shape([(x, 512), (x + 6, 512 - drop * 1.5)], closed: false))
                    c.fill(.hex(0x2E9A5E), .oval(x, 512, 50, drop))
                    c.fill(.hex(0x5FC46A), .oval(x + 6, 512 - drop * 1.5, 7, 11))
                }
            case .space, .neon:
                for i in 0..<70 {
                    let r = 0.8 + 1.8 * noise(i + 200)
                    c.fill(.hex(0xFFFFFF, 0.35 + 0.6 * noise(i + 300)), .oval(6 + noise(i) * 1012, 120 + noise(i + 100) * 385, r, r))
                }
                if theme.id == .space {
                    c.fill(.hex(0xFF9E6B), .oval(730, 380, 52, 52))
                    c.fill(.hex(0xFFC59B), .oval(716, 396, 26, 20))
                    c.saveGState()
                    c.translateBy(x: 730, y: 380)
                    c.rotate(by: 0.35)
                    c.stroke(.hex(0xFFE3A8, 0.9), 8, .oval(0, 0, 90, 18))
                    c.restoreGState()
                    c.fill(.hex(0x7FE0E8), .oval(250, 430, 20, 20))
                } else {
                    c.fill(.hex(0xFF4FC3, 0.25), .oval(520, 330, 92, 92))
                    c.fill(.hex(0xFF7AD1), .oval(520, 330, 76, 76))
                    for i in 0..<4 { c.fill(theme.skyBottom, .box(440, 266 + CGFloat(i) * 20, 160, 7)) }
                }
            }
        }
    }

    static func far(_ theme: Theme) -> CGImage {
        strip { c in
            switch theme.id {
            case .park, .jungle:
                hills(c, theme.far, base: 150, waves: [(1, 34, 0.4), (3, 20, 1.3)])
                if theme.id == .park { fairground(c, .hex(0x6FB4D8)) }
            case .space:
                hills(c, theme.far, base: 110, waves: [(2, 22, 0), (5, 14, 2)])
            case .neon:
                skyline(c, theme.far, seed: 5, tallest: 260, window: .hex(0xFFD35A, 0.5))
            }
        }
    }

    static func near(_ theme: Theme) -> CGImage {
        strip { c in
            switch theme.id {
            case .park:
                hills(c, theme.near, base: 80, waves: [(2, 22, 1), (3, 12, 0)])
                for i in 0..<7 {
                    let x = 80 + CGFloat(i) * 140, y = 78 + 10 * noise(i)
                    c.fill(.hex(0x8A5A3A), .box(x - 5, y, 10, 40))
                    c.fill(.hex(0x4FA653), .oval(x, y + 58, 28, 32))
                    c.fill(.hex(0x6BC065), .oval(x - 8, y + 66, 13, 14))
                }
            case .space:
                hills(c, theme.near, base: 60, waves: [(1, 18, 2), (4, 12, 1)])
                for i in 0..<6 { c.fill(theme.far, .oval(90 + CGFloat(i) * 165, 28 + 18 * noise(i), 34, 10)) }
            case .neon:
                skyline(c, theme.near, seed: 40, tallest: 150, window: .hex(0x2FE6F2, 0.55))
            case .jungle:
                hills(c, theme.near, base: 80, waves: [(2, 24, 0.6), (5, 12, 0)])
                for i in 0..<6 {
                    let x = 90 + CGFloat(i) * 168, y: CGFloat = 60, tall = 110 + 50 * noise(i + 9)
                    c.stroke(.hex(0x6B4A2E), 12, .shape([(x, y), (x + 8, y + tall)], closed: false))
                    for a in 0..<6 {
                        let angle = CGFloat(a) * .pi / 5
                        let tip = CGPoint(x: x + 8 + cos(angle) * 58, y: y + tall + sin(angle) * 30 - 8)
                        let leaf = CGMutablePath()
                        leaf.move(to: CGPoint(x: x + 8, y: y + tall))
                        leaf.addQuadCurve(to: tip, control: CGPoint(x: x + 8 + cos(angle) * 34, y: y + tall + 34))
                        c.stroke(.hex(0x1F6B45), 11, leaf)
                    }
                }
            }
        }
    }

    // MARK: Pieces

    private static func strip(_ draw: (CGContext) -> Void) -> CGImage {
        Drawing.image(width: Int(size.width) * 2, height: Int(size.height) * 2) { c in
            c.scaleBy(x: 2, y: 2)
            draw(c)
        }
    }

    /// The same "random" number every time, so the scenery never changes between launches.
    private static func noise(_ seed: Int) -> CGFloat {
        let value = sin(Double(seed) * 127.1 + 311.7) * 43758.5453
        return CGFloat(value - value.rounded(.down))
    }

    /// Whole numbers of waves across the strip, so both ends meet.
    private static func hills(_ c: CGContext, _ color: CGColor, base: CGFloat, waves: [(CGFloat, CGFloat, CGFloat)]) {
        let path = CGMutablePath()
        path.move(to: .zero)
        for x in stride(from: CGFloat(0), through: size.width, by: 8) {
            let y = waves.reduce(base) { $0 + sin(x / size.width * 2 * .pi * $1.0 + $1.2) * $1.1 }
            path.addLine(to: CGPoint(x: x, y: y))
        }
        path.addLine(to: CGPoint(x: size.width, y: 0))
        path.closeSubpath()
        c.fill(color, path)
    }

    private static func cloud(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ s: CGFloat, _ color: CGColor) {
        let path = CGMutablePath()
        path.addPath(.box(x - 62 * s, y - 16 * s, 124 * s, 32 * s, 16 * s))
        path.addPath(.oval(x - 20 * s, y + 14 * s, 30 * s, 28 * s))
        path.addPath(.oval(x + 22 * s, y + 10 * s, 24 * s, 22 * s))
        c.fill(color, path)
    }

    /// A far-off big wheel and roller coaster.
    private static func fairground(_ c: CGContext, _ color: CGColor) {
        let hub = CGPoint(x: 250, y: 260)
        c.stroke(color, 6, .oval(hub.x, hub.y, 80, 80))
        for i in 0..<8 {
            let a = CGFloat(i) * .pi / 4, x = hub.x + cos(a) * 80, y = hub.y + sin(a) * 80
            c.stroke(color, 3, .shape([(hub.x, hub.y), (x, y)], closed: false))
            c.fill(color, .oval(x, y - 6, 10, 10))
        }
        c.stroke(color, 8, .shape([(200, 130), (hub.x, hub.y), (300, 130)], closed: false))

        func height(_ x: CGFloat) -> CGFloat { 215 + 62 * cos((x - 560) / 330 * 3 * .pi) * (1 - (x - 560) / 600) }
        let track = CGMutablePath()
        track.move(to: CGPoint(x: 560, y: height(560)))
        for x in stride(from: CGFloat(560), through: 900, by: 6) { track.addLine(to: CGPoint(x: x, y: height(x))) }
        c.stroke(color, 7, track)
        for x in stride(from: CGFloat(560), through: 900, by: 34) {
            c.stroke(color, 3, .shape([(x, 120), (x, height(x))], closed: false))
        }
    }

    private static func skyline(_ c: CGContext, _ color: CGColor, seed: Int, tallest: CGFloat, window: CGColor) {
        for i in 0..<16 {
            let x = CGFloat(i) * 64, tall = tallest * (0.4 + 0.6 * noise(seed + i))
            c.fill(color, .box(x, 0, 60, tall))
            for column in 0..<3 {
                for row in 0..<Int(tall / 26) where noise(seed * 7 + i * 31 + column * 5 + row * 13) > 0.55 {
                    c.fill(window, .box(x + 9 + CGFloat(column) * 16, 10 + CGFloat(row) * 26, 9, 12, 2))
                }
            }
        }
    }
}
