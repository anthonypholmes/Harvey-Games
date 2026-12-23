import CoreGraphics
import Foundation

/// Small helpers so the pictures below read like a list of shapes. The origin is bottom left.
enum Drawing {
    static func image(width: Int, height: Int, _ draw: (CGContext) -> Void) -> CGImage {
        let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.interpolationQuality = .high
        draw(context)
        return context.makeImage()!
    }

    /// A square picture drawn in 0...1 coordinates.
    static func square(_ pixels: Int, _ draw: (CGContext) -> Void) -> CGImage {
        image(width: pixels, height: pixels) { context in
            context.scaleBy(x: CGFloat(pixels), y: CGFloat(pixels))
            draw(context)
        }
    }
}

extension CGContext {
    func fill(_ color: CGColor, _ path: CGPath) {
        setFillColor(color); addPath(path); fillPath()
    }

    func stroke(_ color: CGColor, _ width: CGFloat, _ path: CGPath) {
        setStrokeColor(color); setLineWidth(width); setLineCap(.round); setLineJoin(.round)
        addPath(path); strokePath()
    }

    /// Fill with a dark outline, the look every special tile shares so they stand out on any theme.
    func outlined(_ color: CGColor, _ path: CGPath, line: CGColor = .hex(0x2A2140), width: CGFloat = 0.05) {
        stroke(line, width * 2, path)
        fill(color, path)
    }
}

extension CGPath {
    static func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ radius: CGFloat = 0) -> CGPath {
        let r = min(radius, w / 2, h / 2)
        return CGPath(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerWidth: r, cornerHeight: r, transform: nil)
    }

    static func oval(_ x: CGFloat, _ y: CGFloat, _ rx: CGFloat, _ ry: CGFloat) -> CGPath {
        CGPath(ellipseIn: CGRect(x: x - rx, y: y - ry, width: rx * 2, height: ry * 2), transform: nil)
    }

    static func shape(_ points: [(CGFloat, CGFloat)], closed: Bool = true) -> CGPath {
        let path = CGMutablePath()
        path.addLines(between: points.map { CGPoint(x: $0.0, y: $0.1) })
        if closed { path.closeSubpath() }
        return path
    }

    static func star(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat, inner: CGFloat = 0.5) -> CGPath {
        shape((0..<10).map { i in
            let angle = CGFloat(i) * .pi / 5 + .pi / 2, r = i % 2 == 0 ? radius : radius * inner
            return (x + cos(angle) * r, y + sin(angle) * r)
        })
    }
}
