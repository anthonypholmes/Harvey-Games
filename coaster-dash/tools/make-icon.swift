// Draws one build's app icon and launch screen logo from the game's own pictures. Run it with tools/make-icon.sh.
import CoreGraphics
import Foundation
import ImageIO

@main struct MakeIcon {
    static func main() {
        let theme = Theme.of(.park)
        // No transparency: the App Store refuses icons that have it.
        let c = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8, bytesPerRow: 0,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        c.draw(SceneryArt.sky(theme), in: CGRect(x: 0, y: 0, width: 1024, height: 1024))
        c.draw(SceneryArt.far(theme), in: CGRect(x: -140, y: 150, width: 2048, height: 1024))
        for x in 0..<4 { c.draw(TileArt.block(theme.look, top: true, bottom: false, pixels: 512), in: CGRect(x: x * 300 - 90, y: -96, width: 300, height: 300)) }
        if Edition.isStore { caper(c) } else { leap(c) }
        write(c.makeImage()!, CommandLine.arguments[1])
        // The logo on the launch screen, which the start screen then picks up in the same place.
        for scale in 1...2 { write(LogoArt.image(pixels: 520 * scale), "\(CommandLine.arguments[2])/logo\(scale).png") }
    }

    /// Spike Dash: leaping the spikes that are in the name.
    private static func leap(_ c: CGContext) {
        for x in 0..<2 { c.draw(TileArt.special(.spikes, pixels: 768), in: CGRect(x: 262 + x * 250, y: 196, width: 250, height: 250)) }
        for (x, y, width) in [(40, 470, 150), (-20, 590, 170), (60, 710, 120)] as [(CGFloat, CGFloat, CGFloat)] {
            c.fill(CartArt.ink, .box(x - 14, y - 14, width + 28, 58, 8))
            c.fill(.hex(0xFFFFFF), .box(x, y, width, 30))
        }
        c.translateBy(x: 290, y: 372)
        c.scaleBy(x: 545, y: 545)
        c.rotate(by: 0.16)
        CartArt.draw(Outfit(), c, mouth: .wow)
    }

    /// Coaster Capers: flying out of the loop that is in the name.
    private static func caper(_ c: CGContext) {
        c.draw(TileArt.stunt(.loop, pixelsPerSquare: 256), in: CGRect(x: 2, y: 128, width: 1020, height: 1020))
        for (x, y, r) in [(150, 880, 74), (880, 850, 92), (120, 420, 60)] as [(CGFloat, CGFloat, CGFloat)] {
            c.outlined(.hex(0xFFD21F), .star(x, y, r), line: CartArt.ink, width: 13)
        }
        c.translateBy(x: 262, y: 326)
        c.scaleBy(x: 560, y: 560)
        c.rotate(by: 0.16)
        CartArt.draw(Outfit(), c, mouth: .wow)
    }

    private static func write(_ image: CGImage, _ path: String) {
        let out = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(out, image, nil)
        guard CGImageDestinationFinalize(out) else { fatalError("Could not write \(path)") }
    }
}
