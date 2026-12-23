// Draws the app icon from the game's own pictures. Run it with tools/make-icon.sh.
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
        for x in 0..<4 { c.draw(TileArt.block(theme.look, top: true, bottom: false, pixels: 512), in: CGRect(x: x * 300 - 60, y: -30, width: 300, height: 300)) }
        c.draw(TileArt.special(.star, pixels: 512), in: CGRect(x: 730, y: 710, width: 230, height: 230))
        c.translateBy(x: 170, y: 262)
        c.scaleBy(x: 640, y: 640)
        c.rotate(by: 0.12)
        CartArt.draw(Outfit(), c, mouth: .wow)
        let out = CGImageDestinationCreateWithURL(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(out, c.makeImage()!, nil)
        guard CGImageDestinationFinalize(out) else { fatalError("Could not write the icon") }
    }
}
