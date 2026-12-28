import SpriteKit
import UIKit

/// Behind the start screen: his cart rides along for ever, hopping over spikes. Tapping makes it jump.
final class TitleScene: SKScene {
    private static let speed: CGFloat = 4.6, jump: CGFloat = 9.2, gravity: CGFloat = 26 // In squares.

    private let scenery = Scenery()
    private let ground = SKNode()
    private let things = SKNode()
    private let trailLayer = SKNode()
    private let cart = CartNode(size: 100)
    private var pieces: [(node: SKSpriteNode, place: CGFloat, spikes: Bool)] = []
    private var theme = Theme.of(.park)
    private var trail = Trail.all[0]
    private var trailPictures: [SKTexture] = []
    private var trailTimer = 0.0
    private var clock = FrameClock()
    private var distance: CGFloat = 0
    private var height: CGFloat = 0, climb: CGFloat = 0
    private var unit: CGFloat = 80
    /// Every so often the same few things come round again.
    private let lap: CGFloat = 40

    override init(size: CGSize) {
        super.init(size: size)
        scaleMode = .resizeFill
        scenery.zPosition = -100
        ground.zPosition = 1
        things.zPosition = 2
        trailLayer.zPosition = 9
        cart.zPosition = 10
        for node in [scenery, ground, things, trailLayer, cart] { addChild(node) }
    }

    required init?(coder: NSCoder) { fatalError("Not used") }

    func show(_ theme: Theme, _ outfit: Outfit) {
        self.theme = theme
        cart.wear(outfit)
        trail = outfit.trail
        trailPictures = trail.pictures.map { SKTexture(cgImage: Drawing.square(96, $0)) }
        layOut()
    }

    override func didChangeSize(_ oldSize: CGSize) { if size.width > 0, size.height > 0 { layOut() } }

    private var floor: CGFloat { size.height * 0.27 }

    private func layOut() {
        unit = size.height / 10
        scenery.show(theme, size: size)
        ground.removeAllChildren()
        let top = SKTexture(cgImage: TileArt.block(theme.look, top: true, bottom: false)), under = SKTexture(cgImage: TileArt.block(theme.look, top: false, bottom: false))
        for column in 0...Int(size.width / unit) + 1 {
            for row in 0..<Int((floor / unit).rounded(.up)) {
                let block = SKSpriteNode(texture: row == 0 ? top : under, size: CGSize(width: unit + 0.6, height: unit + 0.6))
                block.anchorPoint = CGPoint(x: 0, y: 1)
                block.position = CGPoint(x: CGFloat(column) * unit, y: floor - CGFloat(row) * unit)
                ground.addChild(block)
            }
        }
        things.removeAllChildren()
        pieces = []
        let spikes = SKTexture(cgImage: TileArt.special(.spikes)), star = SKTexture(cgImage: TileArt.special(.star))
        for (place, up, isSpikes) in [(12, 0, true), (12, 3, false), (19, 0, true), (20, 0, true), (24, 0, false), (25.2, 0, false), (32, 0, true), (31, 2.6, false), (33, 2.6, false)] as [(CGFloat, CGFloat, Bool)] {
            let node = SKSpriteNode(texture: isSpikes ? spikes : star, size: CGSize(width: unit, height: unit))
            node.position.y = floor + (up + 0.5) * unit
            things.addChild(node)
            pieces.append((node, place, isSpikes))
        }
        cart.setScale(unit * 1.55 / 100)
        placeThings()
    }

    private var cartX: CGFloat { size.width * 0.4 }

    private func placeThings() {
        ground.position.x = -distance.truncatingRemainder(dividingBy: unit)
        for piece in pieces {
            var ahead = (piece.place * unit - distance).truncatingRemainder(dividingBy: lap * unit)
            if ahead < -unit { ahead += lap * unit }
            piece.node.position.x = ahead
            if !piece.spikes {
                // Collected as he goes past, and back before it next comes on.
                if ahead > size.width { piece.node.isHidden = false }
                if abs(ahead - cartX) < unit * 0.8, abs(piece.node.position.y - cart.position.y) < unit * 1.3 { piece.node.isHidden = true }
            }
        }
        cart.position = CGPoint(x: cartX, y: floor + height * unit + unit * 0.775)
        scenery.scroll(to: distance * 0.8, ground: floor)
    }

    override func update(_ currentTime: TimeInterval) {
        let dt = clock.step(to: currentTime), step = CGFloat(dt)
        let moving = !UIAccessibility.isReduceMotionEnabled
        if moving { distance += Self.speed * unit * step }
        if height > 0 || climb > 0 {
            climb -= Self.gravity * step
            height = max(0, height + climb * step)
            if height == 0 {
                climb = 0
                cart.land()
                cart.face(.smile)
                cart.look(x: 1, y: 0)
            }
        } else if moving, pieces.contains(where: { $0.spikes && ($0.node.position.x - cartX) / unit > 1.2 && ($0.node.position.x - cartX) / unit < 1.5 }) {
            hop()
        }
        placeThings()
        cart.lean(height > 0 ? climb / Self.jump : 0)
        trailTimer -= dt
        if moving, trailTimer <= 0, let picture = trailPictures.randomElement() {
            trailTimer = trail.every
            leave(picture)
        }
    }

    private func leave(_ picture: SKTexture) {
        let side = trail.size * unit * 1.5, bit = SKSpriteNode(texture: picture, size: CGSize(width: side, height: side)), time = 0.6
        bit.position = CGPoint(x: cart.position.x - unit * 0.75, y: cart.position.y + .random(in: -1...1) * trail.scatter * unit * 1.5)
        trailLayer.addChild(bit)
        bit.run(.sequence([.group([.fadeOut(withDuration: time), .moveBy(x: -Self.speed * unit * time, y: trail.rise * unit * 1.5, duration: time)]), .removeFromParent()]))
    }

    private func hop() {
        climb = Self.jump
        height = 0.001
        cart.stretch()
        cart.face(.wow)
        cart.look(x: 1, y: 0.8)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) { if height == 0 { hop() } }
}
