import SpriteKit

/// The sky and the strips behind the track. Further strips move more slowly.
final class Scenery: SKNode {
    private let sky = SKSpriteNode()
    private var strips: [(node: SKNode, speed: CGFloat, width: CGFloat)] = []
    private var themeID: ThemeID?
    private var size = CGSize.zero

    func show(_ theme: Theme, size: CGSize) {
        guard theme.id != themeID || size != self.size else { return }
        themeID = theme.id
        self.size = size
        removeAllChildren()
        strips = []
        sky.texture = SKTexture(cgImage: SceneryArt.sky(theme))
        sky.size = size
        sky.anchorPoint = .zero
        addChild(sky)
        let height = size.height, width = height * SceneryArt.size.width / SceneryArt.size.height
        let layers = [(SceneryArt.high(theme), 0.06), (SceneryArt.far(theme), 0.16), (SceneryArt.near(theme), 0.34)] as [(CGImage, CGFloat)]
        for (depth, layer) in layers.enumerated() {
            let texture = SKTexture(cgImage: layer.0), strip = SKNode()
            strip.zPosition = CGFloat(depth + 1)
            for copy in 0...Int((size.width / width).rounded(.up)) {
                // A hair wider than its slot, so no seam shows.
                let sprite = SKSpriteNode(texture: texture, size: CGSize(width: width + 1, height: height))
                sprite.anchorPoint = .zero
                sprite.position.x = CGFloat(copy) * width
                strip.addChild(sprite)
            }
            addChild(strip)
            strips.append((strip, layer.1, width))
        }
    }

    /// `ground` is how high the bottom of the track sits, so the hills always peek over it.
    func scroll(to distance: CGFloat, ground: CGFloat) {
        for (index, strip) in strips.enumerated() {
            strip.node.position.x = -(distance * strip.speed).truncatingRemainder(dividingBy: strip.width)
            strip.node.position.y = index == 0 ? 0 : ground
        }
    }
}
