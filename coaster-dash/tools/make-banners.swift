// Draws the two wide pictures for the App Store page from the game's own art. Run it with tools/make-banners.sh.
// Apple crops them differently on every device, so everything that matters stays inside `safe`.
import CoreGraphics
import Foundation
import ImageIO

@main struct MakeBanners {
    static let theme = Theme.of(.park)

    static func main() {
        let folder = CommandLine.arguments[1], guides = CommandLine.arguments.contains("--guides")
        // The sizes and safe areas are Apple's, turned to count from the bottom.
        banner("\(folder)/header.png", CGSize(width: 3840, height: 1646), safe: CGRect(x: 1097, y: 492, width: 1646, height: 661), guides, header)
        banner("\(folder)/search.png", CGSize(width: 3840, height: 2560), safe: CGRect(x: 836, y: 765, width: 2168, height: 1030), guides, search)
    }

    /// The top of the page. The App Store shows the name just below, so this is all action.
    private static func header(_ c: CGContext) {
        let s: CGFloat = 220, ground: CGFloat = 330
        scenery(c, width: 3840, height: 1646, ground: ground, scale: 1.55)
        put("Castle", c, x: 60, y: ground, s: s * 0.7)
        put("Tree", c, x: 960, y: ground, s: s)
        put("Dinosaur", c, x: 2960, y: ground, s: s)
        put("Balloons", c, x: 2560, y: ground, s: s)
        floor(c, width: 3840, top: ground, s: s)
        loop(c, middle: 1920, bottom: ground, size: 1240)
        for (x, y, r) in [(1180, 1130, 66), (960, 1330, 50), (2690, 1290, 74), (2880, 1450, 50)] as [(CGFloat, CGFloat, CGFloat)] { star(c, x, y, r) }
        // Low enough for his face to clear the bar along the top on an iPad.
        bird(c, x: 520, y: 900, size: 270)
        cart(c, x: 1680, y: 560, size: 520)
    }

    /// The search results, where it has to say what it is at a glance.
    private static func search(_ c: CGContext) {
        let s: CGFloat = 255, ground: CGFloat = 510
        scenery(c, width: 3840, height: 2560, ground: ground, scale: 1.9)
        put("Castle", c, x: -40, y: ground, s: s * 0.88)
        put("Dinosaur", c, x: 2850, y: ground, s: s * 0.95)
        floor(c, width: 3840, top: ground, s: s)
        // A little hill for him to stand on.
        let earth = TileArt.block(theme.look, top: false, bottom: false, pixels: 512), grass = TileArt.block(theme.look, top: true, bottom: false, pixels: 512)
        for i in 0..<8 { c.draw(earth, in: CGRect(x: 900 + CGFloat(i) * s, y: ground - s, width: s + 1, height: s + 1)) }
        for i in 1..<7 { c.draw(grass, in: CGRect(x: 900 + CGFloat(i) * s, y: ground, width: s + 1, height: s + 1)) }
        ramp(c, x: 900, y: ground, s: s, down: false)
        ramp(c, x: 900 + 7 * s, y: ground, s: s, down: true)
        put("Sunflower", c, x: 1270, y: ground + s, s: s * 0.75)
        put("Toadstool", c, x: 2330, y: ground + s, s: s * 0.95)
        for (x, y, r) in [(1080, 1960, 78), (2800, 2010, 90), (2300, 2180, 56), (1560, 2150, 62)] as [(CGFloat, CGFloat, CGFloat)] { star(c, x, y, r) }
        bird(c, x: 400, y: 1700, size: 420)
        let logo = LogoArt.image(pixels: 1500)
        c.draw(logo, in: CGRect(x: 1185, y: 1165, width: 1500, height: 1500 * CGFloat(logo.height) / CGFloat(logo.width)))
        cart(c, x: 1720, y: ground + s, size: 400, lean: 0)
    }

    // MARK: Pieces

    private static func scenery(_ c: CGContext, width: CGFloat, height: CGFloat, ground: CGFloat, scale: CGFloat) {
        c.draw(SceneryArt.sky(theme), in: CGRect(x: 0, y: 0, width: width, height: height))
        let size = CGSize(width: SceneryArt.size.width * scale, height: SceneryArt.size.height * scale)
        for (strip, y) in [(SceneryArt.high(theme), height - size.height), (SceneryArt.far(theme), ground - 120), (SceneryArt.near(theme), ground - 100)] {
            for x in stride(from: CGFloat(0), to: width, by: size.width) { c.draw(strip, in: CGRect(x: x, y: y, width: size.width + 1, height: size.height)) }
        }
    }

    private static func floor(_ c: CGContext, width: CGFloat, top: CGFloat, s: CGFloat) {
        let grass = TileArt.block(theme.look, top: true, bottom: false, pixels: 512), earth = TileArt.block(theme.look, top: false, bottom: false, pixels: 512)
        var y = top - s, first = true
        while y > -s {
            for x in stride(from: CGFloat(0), to: width, by: s) { c.draw(first ? grass : earth, in: CGRect(x: x, y: y, width: s + 1, height: s + 1)) }
            first = false
            y -= s
        }
    }

    private static func put(_ name: String, _ c: CGContext, x: CGFloat, y: CGFloat, s: CGFloat) {
        let decoration = Decoration.all.first { $0.name == name }!
        c.draw(decoration.picture(pixelsPerSquare: 320), in: CGRect(x: x, y: y, width: CGFloat(decoration.width) * s, height: CGFloat(decoration.height) * s))
    }

    private static func ramp(_ c: CGContext, x: CGFloat, y: CGFloat, s: CGFloat, down: Bool) {
        c.saveGState()
        c.translateBy(x: down ? x + s : x, y: y)
        c.scaleBy(x: down ? -s : s, y: s)
        c.draw(TileArt.ramp(theme.look, joined: true, pixels: 512), in: CGRect(x: 0, y: -TileArt.rampDepth, width: 1.004, height: 1 + TileArt.rampDepth))
        c.restoreGState()
    }

    private static func loop(_ c: CGContext, middle: CGFloat, bottom: CGFloat, size: CGFloat) {
        c.draw(TileArt.stunt(.loop, pixelsPerSquare: 320), in: CGRect(x: middle - size / 2, y: bottom - size * 0.05, width: size, height: size))
    }

    private static func star(_ c: CGContext, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat) {
        c.outlined(.hex(0xFFD21F), .star(x, y, r), line: CartArt.ink, width: r * 0.17)
    }

    private static func cart(_ c: CGContext, x: CGFloat, y: CGFloat, size: CGFloat, lean: CGFloat = 0.16) {
        c.saveGState()
        c.translateBy(x: x, y: y)
        c.scaleBy(x: size, y: size)
        c.rotate(by: lean)
        CartArt.draw(Outfit(), c, mouth: .wow)
        c.restoreGState()
    }

    /// What he turns into, in a wizard's hat.
    private static func bird(_ c: CGContext, x: CGFloat, y: CGFloat, size: CGFloat) {
        c.saveGState()
        c.translateBy(x: x, y: y)
        c.scaleBy(x: size, y: size)
        c.rotate(by: 0.12)
        BirdArt.body(c)
        let face = Face.all[0]
        for eye in face.eyes { CartArt.eyeball(c, x: eye.x, y: eye.y, radius: eye.radius) }
        BirdArt.head(c)
        Hat.all.first { $0.id == "wizard" }!.draw(c)
        c.saveGState()
        BirdArt.wing(c)
        c.restoreGState()
        c.restoreGState()
    }

    private static func banner(_ path: String, _ size: CGSize, safe: CGRect, _ guides: Bool, _ draw: (CGContext) -> Void) {
        // No transparency: the App Store refuses pictures that have it.
        let c = CGContext(data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8, bytesPerRow: 0,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        c.interpolationQuality = .high
        draw(c)
        if guides { c.stroke(.hex(0xFF00FF), 8, CGPath(rect: safe, transform: nil)) }
        let out = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(out, c.makeImage()!, nil)
        guard CGImageDestinationFinalize(out) else { fatalError("Could not write \(path)") }
    }
}
