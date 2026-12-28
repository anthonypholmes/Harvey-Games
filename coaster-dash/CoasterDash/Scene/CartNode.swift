import SpriteKit

/// The minecart on screen, with its face. Positioned by its centre.
final class CartNode: SKNode {
    /// Fades the cart as one picture, so the body doesn't show through the eyes.
    private let fader = SKEffectNode()
    /// Turned by jumps and bounces.
    private let turner = SKNode()
    private let squasher = SKNode()
    /// Everything he can change in the garage, rebuilt by `wear`.
    private let clothes = SKNode()
    private var eyes: [SKNode] = []
    private var mouths: [CartArt.Mouth: SKSpriteNode] = [:]
    private var pupils: [SKSpriteNode] = []
    private var cartBody: SKNode?
    private let feathers = SKNode()
    private let wing = SKNode()
    private var flap: CGFloat = 0
    /// Swaps the cart for a bird with the same eyes and hat.
    private(set) var isBird = false {
        didSet { showBody() }
    }
    private var spinning = false
    private let size: CGFloat
    private var slopeAngle: CGFloat = 0

    init(size: CGFloat) {
        self.size = size
        super.init()
        fader.shouldEnableEffects = false
        addChild(fader)
        fader.addChild(turner)
        turner.addChild(squasher)
        squasher.addChild(clothes)
        for (picture, z) in [(Self.birdBody, 0), (Self.birdHead, 3)] as [(SKTexture, CGFloat)] { feathers.addChild(sprite(picture, z: z)) }
        let shoulder = CGPoint(x: (BirdArt.shoulder.x - 0.5) * size, y: (BirdArt.shoulder.y - 0.5) * size), feather = sprite(Self.birdWing, z: 0)
        feather.position = CGPoint(x: feather.position.x - shoulder.x, y: feather.position.y - shoulder.y)
        wing.addChild(feather)
        wing.position = shoulder
        wing.zPosition = 5
        feathers.addChild(wing)
        wear(Outfit())
    }

    /// Dresses the cart. The ride rules never change: a big hat doesn't make him easier to hit.
    func wear(_ outfit: Outfit) {
        clothes.removeAllChildren()
        mouths = [:]
        eyes = []
        pupils = []
        cartBody = add(CartArt.layer { outfit.cart.draw($0) }, z: 0)
        clothes.addChild(feathers)
        for mouth in CartArt.Mouth.allCases {
            mouths[mouth] = add(CartArt.layer { outfit.face.mouth($0, mouth) }, z: 1)
        }
        for eye in outfit.face.eyes { addEye(eye) }
        add(CartArt.layer { outfit.face.over($0); outfit.hat.draw($0) }, z: 4)
        showBody()
        look(x: 1, y: 0)
    }

    private func showBody() {
        cartBody?.isHidden = isBird
        feathers.isHidden = !isBird
        // Rounder than a cart, so the same size would look smaller.
        turner.setScale(isBird ? 1.25 : 1)
        face(.smile)
    }

    private static let birdBody = SKTexture(cgImage: CartArt.layer(BirdArt.body))
    private static let birdHead = SKTexture(cgImage: CartArt.layer(BirdArt.head))
    private static let birdWing = SKTexture(cgImage: CartArt.layer(BirdArt.wing))

    private func sprite(_ picture: SKTexture, z: CGFloat) -> SKSpriteNode {
        let frame = CartArt.frame
        let node = SKSpriteNode(texture: picture, size: CGSize(width: frame.width * size, height: frame.height * size))
        node.position = CGPoint(x: (frame.midX - 0.5) * size, y: (frame.midY - 0.5) * size)
        node.zPosition = z
        return node
    }

    @discardableResult
    private func add(_ picture: CGImage, z: CGFloat) -> SKSpriteNode {
        let node = sprite(SKTexture(cgImage: picture), z: z)
        clothes.addChild(node)
        return node
    }

    private func addEye(_ eye: CartArt.Eye) {
        let holder = SKNode()
        holder.position = CGPoint(x: (eye.x - 0.5) * size, y: (eye.y - 0.5) * size)
        holder.zPosition = 2
        let across = eye.radius * 2 * size
        holder.addChild(SKSpriteNode(texture: Self.eyeball, size: CGSize(width: across, height: across)))
        let dot = SKSpriteNode(texture: Self.pupil, size: CGSize(width: across * 0.5, height: across * 0.5))
        dot.zPosition = 1
        holder.addChild(dot)
        pupils.append(dot)
        eyes.append(holder)
        clothes.addChild(holder)
        let shut = SKAction.scaleY(to: 0.1, duration: 0.06), open = SKAction.scaleY(to: 1, duration: 0.08)
        // The same timing for every eye: a wink every time would look odd.
        holder.run(.repeatForever(.sequence([.wait(forDuration: 2.3), shut, open, .wait(forDuration: 1.1), shut, open, shut, open])))
    }

    private static let eyeball = SKTexture(cgImage: Drawing.square(128, CartArt.eyeball))
    private static let pupil = SKTexture(cgImage: Drawing.square(64, CartArt.pupil))

    required init?(coder: NSCoder) { fatalError("Not used") }

    /// The see-through cart waiting at the station while he builds.
    var ghost: Bool {
        get { fader.shouldEnableEffects }
        set {
            fader.shouldEnableEffects = newValue
            fader.alpha = newValue ? 0.6 : 1
        }
    }

    /// Everything about how the cart sits that follows from the ride.
    func pose(_ ride: Ride, turn: Double, dt: TimeInterval) {
        if isBird != ride.flying { isBird = ride.flying }
        if ride.flying { return fly(ride, dt) }
        let climb = CGFloat(ride.climb / Ride.padSpeed)
        lean(ride.grounded ? 0 : climb)
        if case .loop = ride.stunt { roll(CGFloat(turn)) } else { tilt(ride.slope, dt: dt) }
        look(x: 1, y: ride.grounded ? 0 : max(-1, min(1, climb * 1.6)))
        face(ride.grounded && ride.boost == 0 ? .smile : .wow)
    }

    /// Flaps hard on the way up and hardly at all on the way down.
    private func fly(_ ride: Ride, _ dt: TimeInterval) {
        let up = CGFloat(ride.climb / Ride.flyUp) * (ride.upsideDown ? -1 : 1)
        lean(up)
        tilt(0, dt: dt)
        look(x: 1, y: max(-1, min(1, up)))
        flap += CGFloat(dt) * (ride.holding ? 24 : 5)
        wing.yScale = ride.holding ? cos(flap) : 0.55 + 0.2 * cos(flap)
    }

    func look(x: CGFloat, y: CGFloat) {
        for (pupil, eye) in zip(pupils, eyes) {
            let room = (eye.children[0].frame.width - pupil.size.width) / 2 * 0.62
            pupil.position = CGPoint(x: x * room, y: y * room)
        }
    }

    func face(_ mouth: CartArt.Mouth) {
        for (kind, node) in mouths { node.isHidden = isBird || kind != mouth }
    }

    /// Leans with the climb while in the air. `climb` is -1...1.
    func lean(_ climb: CGFloat) {
        guard !spinning else { return }
        turner.zRotation += (climb * 0.38 - turner.zRotation) * 0.25
    }

    /// Tips the whole cart to match a ramp, turning about the wheels so they stay on the rail.
    func tilt(_ slope: Int, dt: TimeInterval) {
        let target = CGFloat(slope) * .pi / 4
        // Coming out of a loop he has nearly gone all the way round, so carry on rather than turn back.
        if slopeAngle > .pi { slopeAngle -= 2 * .pi }
        slopeAngle += (target - slopeAngle) * (1 - exp(-CGFloat(dt) * 28))
        placeOnSlope()
    }

    /// Turns with the rail of a loop. The ride already puts his middle in the right place.
    func roll(_ angle: CGFloat) {
        turner.zRotation = 0
        slopeAngle = angle
        fader.zRotation = angle
        fader.position = .zero
    }

    private func placeOnSlope() {
        fader.zRotation = slopeAngle
        fader.position = CGPoint(x: -sin(slopeAngle) * size / 2, y: (cos(slopeAngle) - 1) * size / 2)
    }

    /// The middle of the back of the cart, where a trail starts, and which way the cart is tipped there.
    func tail(in node: SKNode) -> (point: CGPoint, angle: CGFloat) {
        (node.convert(CGPoint(x: -size * 0.5, y: 0), from: fader), slopeAngle * yScale)
    }

    /// Grows or shrinks him, wheels still on the rail. Only for looks: the ride doesn't change.
    func resize(_ scale: CGFloat, for time: TimeInterval) {
        let change = { (scale: CGFloat) -> SKAction in
            let grow = SKAction.group([.scale(to: scale, duration: 0.35), .moveTo(y: (scale - 1) * self.size / 2, duration: 0.35)])
            grow.timingMode = .easeInEaseOut
            return grow
        }
        clothes.run(.sequence([change(scale), .wait(forDuration: time), change(1)]), withKey: "size")
    }

    func spin(_ duration: TimeInterval) {
        turner.removeAllActions()
        turner.zRotation = 0
        spinning = true
        let turn = SKAction.rotate(byAngle: -2 * .pi, duration: duration)
        turn.timingMode = .easeOut
        turner.run(.sequence([turn, .run { [weak self] in self?.spinning = false; self?.turner.zRotation = 0 }]))
    }

    func land() {
        turner.removeAllActions()
        spinning = false
        turner.zRotation = 0
        squash(x: 1.16, y: 0.82)
    }

    func stretch() { squash(x: 0.86, y: 1.16) }

    private func squash(x: CGFloat, y: CGFloat) {
        squasher.removeAllActions()
        squasher.xScale = x
        squasher.yScale = y
        squasher.run(.scaleX(to: 1, y: 1, duration: 0.16))
    }

    func turnOver(_ upsideDown: Bool, animated: Bool) {
        let scale: CGFloat = upsideDown ? -1 : 1
        removeAction(forKey: "turnOver")
        if animated { run(.scaleY(to: scale, duration: 0.22), withKey: "turnOver") } else { yScale = scale }
    }

    func reset() {
        turner.removeAllActions()
        squasher.removeAllActions()
        spinning = false
        turner.zRotation = 0
        squasher.setScale(1)
        clothes.removeAction(forKey: "size")
        clothes.setScale(1)
        clothes.position = .zero
        slopeAngle = 0
        placeOnSlope()
        isBird = false
        face(.smile)
        look(x: 1, y: 0)
    }
}
