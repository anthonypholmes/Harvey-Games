import SpriteKit
import UIKit

/// Draws the track, takes the touches, and runs the ride.
final class GameScene: SKScene {
    private static let unit: CGFloat = 64
    private static let chunkColumns = 12
    private static let cartPlace = 0.28 // how far across the screen the cart sits

    unowned var model: GameModel!

    private var level = Level()
    private var ride: Ride?
    private var clock = FrameClock()
    private var spareTime = 0.0
    /// Where he and his ghost were one tick ago, and where they are drawn.
    private var before = Spot(), ghostBefore = Spot()
    private var shown = Spot()

    // Where the view is: left edge in tiles, tile size and bottom edge in points. These glide to their targets.
    private var cameraX: CGFloat = 0
    private var buildCameraX: CGFloat = 0
    private var cameraY: CGFloat = 0
    private var buildCameraY: CGFloat = 0
    private var tileSize: CGFloat = 0
    private var bottom: CGFloat = 0
    private var shake: CGFloat = 0
    private var scrolling = CGVector.zero
    /// Zoomed out, he can see the whole height of the grid while he builds.
    private(set) var zoomedOut = false

    private let scenery = Scenery()
    private let world = SKNode()
    private let grid = SKShapeNode()
    private let station = SKShapeNode()
    private let tileLayer = SKNode()
    private let effects = SKNode()
    /// What the surprises throw about. Stays still on the screen while the track goes by.
    private let sillies = SKNode()
    /// The dinosaur that chases him, and how long it has been at it.
    private var dino: SKSpriteNode?
    private var dinoTime = 0.0
    private var dinoFeet: CGFloat = 0
    private let cart = CartNode(size: GameScene.unit * CGFloat(Ride.size))
    /// His best ride, to race against.
    private let ghostCart = CartNode(size: GameScene.unit * CGFloat(Ride.size))
    private var racer: Ghost.Racer?
    /// The tiles in slices, so the ones off the screen can be switched off.
    private let chunks = (0...(Level.columns - 1) / GameScene.chunkColumns).map { _ in SKNode() }
    private var tileNodes: [Int: SKSpriteNode] = [:]
    private var decorationNodes: [Int: SKSpriteNode] = [:]
    private var textures: [String: SKTexture] = [:]
    /// Pictures that depend on the theme or the material, made when first needed.
    private var blockTextures: [String: SKTexture] = [:]
    private var rideCameraY: CGFloat = 0
    private var trailTimer = 0.0
    private var trail = Trail.all[0]
    private var trailPictures: [SKTexture] = []
    private var sparkleTimer = 0.0

    private let ghostTag = SKNode()
    private var liftNodes: [(node: SKSpriteNode, height: CGFloat)] = []
    /// What might come out of the presents on this ride.
    private var toys: [Decoration] = []

    /// Where things are at one moment of a ride. The ride moves in ticks that don't line up with the frames, so
    /// everything is drawn part of the way between two of them. Without that it moves in uneven steps.
    private struct Spot {
        var x = 0.0, y = 0.0, focus = 0.0, lift = 0.0, turn = 0.0

        init() {}

        init(_ ride: Ride) {
            (x, y, focus, lift) = (ride.x, ride.y, ride.focus, ride.liftHeight)
            if case .loop(_, _, let angle) = ride.stunt { turn = angle }
        }

        func toward(_ next: Spot, _ part: Double) -> Spot {
            // Back at a flag, or through a portal: he was never in between.
            guard abs(next.x - x) < 0.5, abs(next.y - y) < 0.5 else { return next }
            var spot = next
            spot.x = x + (next.x - x) * part
            spot.y = y + (next.y - y) * part
            // Going into a loop, the camera's target moves to its middle.
            if abs(next.focus - focus) < 0.5 { spot.focus = focus + (next.focus - focus) * part }
            spot.lift = lift + (next.lift - lift) * part
            if next.turn > turn { spot.turn = turn + (next.turn - turn) * part }
            return spot
        }
    }

    // Painting
    private var touches: [UITouch: CGPoint] = [:]
    private var strokeTouch: UITouch?
    private var strokeStart: (level: Level, time: TimeInterval)?
    private var strokeCell: (Int, Int)?
    private var strokeErases = Erases.anything
    private var strokeWarped = false
    private enum Erases { case anything, tiles, decorations }
    private var panning = false

    private var riding: Bool { ride != nil }

    var canPause: Bool { ride.map { $0.phase != .finished } ?? false }

    /// Paused: everything stays exactly where it is.
    var held = false {
        didSet {
            isPaused = held
            if held { letGo() }
        }
    }
    /// The fingers on the screen during a ride. A bird goes up while there are any.
    private var fingers: Set<UITouch> = []

    override init(size: CGSize) {
        super.init(size: size)
        scaleMode = .resizeFill
        scenery.zPosition = -100
        addChild(scenery)
        addChild(world)
        grid.zPosition = 1
        station.zPosition = 2
        tileLayer.zPosition = 10
        cart.zPosition = 20
        ghostCart.zPosition = 16
        ghostCart.ghost = true
        ghostCart.isHidden = true
        let tag = SKLabelNode(attributedText: NSAttributedString(string: "BEST", attributes: [
            .font: UIFont.systemFont(ofSize: 17, weight: .black), .foregroundColor: UIColor.white,
        ]))
        tag.verticalAlignmentMode = .center
        tag.zPosition = 1
        let plate = SKShapeNode(rectOf: CGSize(width: 62, height: 26), cornerRadius: 13)
        plate.fillColor = UIColor(cgColor: CartArt.ink)
        plate.strokeColor = .clear
        plate.position.y = Self.unit * 1.35
        plate.addChild(tag)
        ghostTag.addChild(plate)
        ghostTag.zPosition = 17
        ghostTag.isHidden = true
        effects.zPosition = 30
        chunks.forEach(tileLayer.addChild)
        for node in [grid, station, tileLayer, ghostCart, ghostTag, cart, effects] { world.addChild(node) }
        for tile in [Tile.spikes, .jumpPad, .boost, .slime, .portal, .star, .finish, .checkpoint, .lift, .bird] + Tile.surprises {
            textures["\(tile)"] = SKTexture(cgImage: TileArt.special(tile))
        }
        textures["raised"] = SKTexture(cgImage: TileArt.special(.checkpoint, raised: true))
        textures["mystery"] = SKTexture(cgImage: Drawing.square(192, SurpriseArt.mystery))
        sillies.zPosition = 60
        addChild(sillies)
        drawGrid()
        placeCartAtStart()
    }

    required init?(coder: NSCoder) { fatalError("Not used") }

    // MARK: Showing a track

    func show(_ level: Level, resetCamera: Bool) {
        endStroke()
        let old = self.level
        self.level = level
        if resetCamera { (buildCameraX, buildCameraY) = (0, 0) }
        if level.theme == old.theme, !blockTextures.isEmpty {
            // The same track with a few squares different, as after an undo.
            for index in level.tiles.indices where level.tiles[index] != old.tiles[index] || level.materials[index] != old.materials[index]
                || level.decorations[index] != old.decorations[index] {
                refreshAround(index % Level.columns, index / Level.columns)
            }
            refreshWarps()
            return
        }
        blockTextures = [:]
        let theme = Theme.of(level.theme)
        grid.strokeColor = UIColor(cgColor: theme.grid)
        scenery.show(theme, size: size)
        tileNodes.values.forEach { $0.removeFromParent() }
        tileNodes = [:]
        for index in level.tiles.indices { refresh(index % Level.columns, index / Level.columns) }
    }

    override func didChangeSize(_ oldSize: CGSize) {
        guard size.width > 0, size.height > 0 else { return }
        scenery.show(.of(level.theme), size: size)
        tileSize = targetTileSize
        bottom = targetBottom
    }

    private func drawGrid() {
        let path = CGMutablePath(), u = Self.unit
        for column in Level.stationColumns...Level.columns {
            path.move(to: CGPoint(x: CGFloat(column) * u, y: 0))
            path.addLine(to: CGPoint(x: CGFloat(column) * u, y: CGFloat(Level.rows) * u))
        }
        for row in 0...Level.rows {
            path.move(to: CGPoint(x: CGFloat(Level.stationColumns) * u, y: CGFloat(row) * u))
            path.addLine(to: CGPoint(x: CGFloat(Level.columns) * u, y: CGFloat(row) * u))
        }
        grid.path = path
        grid.lineWidth = 2
        // The station: a friendly striped roof over the part that can't be changed.
        let roof = CGRect(x: 0.15 * u, y: 4.1 * u, width: 3.3 * u, height: 0.5 * u)
        station.path = CGPath(roundedRect: roof, cornerWidth: 0.2 * u, cornerHeight: 0.2 * u, transform: nil)
        station.fillColor = UIColor(cgColor: .hex(0xFF4D4D))
        station.strokeColor = UIColor(cgColor: CartArt.ink)
        station.lineWidth = 5
        for x in [0.45, 3.15] as [CGFloat] {
            let post = SKShapeNode(rect: CGRect(x: (x - 0.07) * u, y: 2 * u, width: 0.14 * u, height: 2.1 * u))
            post.fillColor = UIColor(cgColor: .hex(0xEDEFF7))
            post.strokeColor = UIColor(cgColor: CartArt.ink)
            post.lineWidth = 4
            post.zPosition = -1
            station.addChild(post)
        }
        let sign = SKLabelNode(attributedText: NSAttributedString(string: "START", attributes: [
            .font: UIFont.systemFont(ofSize: 24, weight: .black), .foregroundColor: UIColor.white,
        ]))
        sign.verticalAlignmentMode = .center
        sign.position = CGPoint(x: roof.midX, y: roof.midY)
        sign.zPosition = 1
        station.addChild(sign)
    }

    /// Neighbours change too: grass tops, hanging spikes, and tiles sunk into the floor along the row.
    private func refreshAround(_ column: Int, _ row: Int) {
        for near in max(0, column - 12)...min(Level.columns - 1, column + 12) {
            for line in (row - 1)...(row + 1) { refresh(near, line) }
        }
    }

    /// A portal wakes up or goes to sleep when its partner comes or goes, wherever that is.
    private func refreshWarps() {
        for index in level.tiles.indices where level.tiles[index].isWarp { refresh(index % Level.columns, index / Level.columns) }
    }

    private func block(_ column: Int, _ row: Int, top: Bool, bottom: Bool) -> SKTexture {
        let material = level.material(column, row)
        return blockTexture("block\(material)\(top)\(bottom)") {
            TileArt.block(Material.look(material, .of(self.level.theme)), top: top, bottom: bottom)
        }
    }

    private func blockTexture(_ name: String, _ draw: () -> CGImage) -> SKTexture {
        if let known = blockTextures[name] { return known }
        let texture = SKTexture(cgImage: draw())
        blockTextures[name] = texture
        return texture
    }

    private func refreshDecoration(_ column: Int, _ row: Int) {
        let index = Level.index(column, row)
        guard let decoration = Decoration.with(level.decorations[index]) else {
            decorationNodes.removeValue(forKey: index)?.removeFromParent()
            return
        }
        let texture = picture(of: decoration)
        let node = decorationNodes[index] ?? SKSpriteNode()
        if node.parent == nil {
            node.anchorPoint = CGPoint(x: 0.5, y: 0)
            node.position = center(CGFloat(column) + 0.5, CGFloat(row))
            // Behind the tiles; lower ones in front of higher ones.
            node.zPosition = -5 - CGFloat(row) * 0.02 - CGFloat(column) * 0.00005
            chunks[column / Self.chunkColumns].addChild(node)
            decorationNodes[index] = node
        }
        node.texture = texture
        node.size = CGSize(width: CGFloat(decoration.width) * Self.unit, height: CGFloat(decoration.height) * Self.unit)
    }

    /// Makes the picture for one square match the level.
    private func refresh(_ column: Int, _ row: Int) {
        guard Level.contains(column, row) else { return }
        refreshDecoration(column, row)
        let index = Level.index(column, row), tile = level[column, row]
        guard tile != .air else {
            tileNodes.removeValue(forKey: index)?.removeFromParent()
            return
        }
        let node = tileNodes[index] ?? {
            let node = SKSpriteNode()
            node.position = center(CGFloat(column) + 0.5, CGFloat(row) + 0.5)
            chunks[column / Self.chunkColumns].addChild(node)
            tileNodes[index] = node
            return node
        }()
        node.removeAllActions()
        node.removeAllChildren()
        node.zRotation = 0
        node.isHidden = false
        node.alpha = 1
        node.position = center(CGFloat(column) + 0.5, CGFloat(row) + 0.5)
        node.zPosition = tile == .block ? 0 : tile.isRamp ? 0.5 : 1
        node.anchorPoint = CGPoint(x: 0.5, y: 0.5)
        node.xScale = 1
        let size = CGSize(width: Self.unit, height: Self.unit)
        let covered = { (row: Int) in self.level.isSolid(column, row) || self.level.isSunk(column, row) || self.level[column, row].isRamp }
        // A tile set into the floor sits in whatever the floor beside it is made of.
        var beside = column
        while beside > 0, level[beside, row].canSink { beside -= 1 }
        let blockPicture = block(beside, row, top: !covered(row + 1), bottom: row > 0 && !covered(row - 1))
        // A touch bigger than the square, so no gaps show between neighbours.
        let blockSize = CGSize(width: Self.unit + 0.6, height: Self.unit + 0.6)

        if tile == .block {
            node.texture = blockPicture
            node.size = blockSize
            node.yScale = 1
            return
        }
        if tile.isRamp {
            // The picture is taller than the square: the extra joins it to whatever it stands on.
            let hangs = level.hangs(column, row), depth = TileArt.rampDepth
            let joined = covered(hangs ? row + 1 : row - 1), material = level.material(column, row)
            node.texture = blockTexture("ramp\(material)\(joined)") {
                TileArt.ramp(Material.look(material, .of(self.level.theme)), joined: joined)
            }
            node.size = CGSize(width: Self.unit + 0.6, height: (Self.unit + 0.6) * (1 + depth))
            node.anchorPoint = CGPoint(x: 0.5, y: (depth + 0.5) / (1 + depth))
            node.xScale = tile == .rampUp ? 1 : -1
            node.yScale = hangs ? -1 : 1
            return
        }
        if tile.isBig {
            let left = level[column - 1, row] != tile, right = level[column + 1, row] != tile
            let name = tile == .tunnel ? "tunnel\(left)\(right)" : "\(tile)"
            let texture = textures[name] ?? SKTexture(cgImage: TileArt.stunt(tile, left: left, right: right))
            textures[name] = texture
            let room = TileArt.room(tile), sunk = level.isSunk(column, row)
            let front = sunk ? SKSpriteNode() : node
            front.texture = texture
            // Tunnels join up, so a touch wider to hide the gaps.
            front.size = CGSize(width: room.width * Self.unit + (tile == .tunnel ? 0.6 : 0), height: room.height * Self.unit)
            front.anchorPoint = CGPoint(x: 0.5, y: (room.below + 0.5) / room.height)
            // Tunnels and cannons go in front of the cart, so he goes inside.
            front.zPosition = tile == .loop || tile.isWarp ? 2 : 15
            node.yScale = level.hangs(column, row) ? -1 : 1
            if sunk {
                node.texture = blockPicture
                node.size = blockSize
                node.yScale = 1
                front.position = CGPoint(x: 0, y: Self.unit)
                node.addChild(front)
            }
            if tile.isWarp {
                // One on its own is asleep until it has a partner.
                let awake = level.partner(ofWarpAt: index) != nil
                front.alpha = awake ? 1 : 0.5
                if awake { front.run(.repeatForever(.sequence([.scaleX(to: 1.08, duration: 0.6), .scaleX(to: 0.96, duration: 0.6)]))) }
            }
            return
        }
        if level.isSunk(column, row) {
            // Set into the floor: a block behind, with the tile showing on it.
            node.texture = blockPicture
            node.size = blockSize
            node.yScale = 1
            let front = SKSpriteNode(texture: textures["\(tile)"], size: size)
            front.zPosition = 1
            node.addChild(front)
            return
        }
        node.texture = textures["\(tile)"]
        node.size = size
        let hangs = [.spikes, .jumpPad, .slime, .checkpoint, .finish].contains(tile) && level.hangs(column, row)
        node.yScale = hangs ? -1 : 1
        if tile == .star {
            node.run(.repeatForever(.sequence([.rotate(toAngle: 0.16, duration: 0.7), .rotate(toAngle: -0.16, duration: 0.7)])))
        } else if tile == .portal {
            node.run(.repeatForever(.sequence([.scale(to: 1.1, duration: 0.5), .scale(to: 1, duration: 0.5)])))
        }
    }

    private func center(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x * Self.unit, y: y * Self.unit) }

    private func placeCartAtStart() {
        cart.reset()
        cart.isHidden = false
        cart.ghost = true
        cart.turnOver(false, animated: false)
        cart.position = center(1.5, CGFloat(Level.groundRows) + CGFloat(Ride.size) / 2)
    }

    func wear(_ outfit: Outfit) {
        cart.wear(outfit)
        ghostCart.wear(outfit)
        trail = outfit.trail
        trailPictures = trail.pictures.map { SKTexture(cgImage: Drawing.square(96, $0)) }
    }

    // MARK: Switching between building and riding

    func startRide() {
        held = false
        level = model.level
        let ride = Ride(level: level)
        self.ride = ride
        spareTime = 0
        before = Spot(ride)
        ghostBefore = before
        shown = before
        clock.rate = Double(view?.window?.windowScene?.screen.maximumFramesPerSecond ?? 60)
        liftNodes = tileNodes.filter { level.tiles[$0.key] == .lift }.map { ($0.value, (CGFloat($0.key / Level.columns) + 0.5) * Self.unit) }
        getPicturesReady()
        scrolling = .zero
        rideCameraY = 0
        fingers = []
        model.flew(false)
        placeCartAtStart()
        cart.ghost = false
        racer = model.ghost.map { Ghost.Racer($0, on: level) }
        ghostCart.reset()
        ghostCart.turnOver(false, animated: false)
        ghostCart.position = cart.position
        showGhost(model.racing)
        effects.removeAllChildren()
        sillies.removeAllChildren()
        sendDinoHome()
        removeAction(forKey: "fireworks")
        restoreCollectables()
        grid.run(.fadeOut(withDuration: 0.2))
    }

    /// Draws everything this ride could need before it starts. Drawing during the ride would hold up a frame.
    private func getPicturesReady() {
        toys = Array(Decoration.all.shuffled().prefix(3))
        for tile in Set(level.tiles) {
            switch tile {
            case .present: toys.forEach { _ = picture(of: $0) }
            case .melon: _ = (slicePicture, splatPicture)
            case .dino: _ = dinoPicture
            case .ducks: _ = duckPicture
            case .whoopee where !Edition.parps: _ = picture("horn") { Drawing.square(256, SurpriseArt.horn) }
            case .bubbles: _ = bubblePicture
            case .disco: _ = ballPicture
            default: break
            }
        }
        SKTexture.preload(Array(textures.values) + Array(blockTextures.values) + trailPictures + [Self.starTexture]) {}
    }

    private func picture(_ name: String, _ draw: () -> CGImage) -> SKTexture {
        if let known = textures[name] { return known }
        let texture = SKTexture(cgImage: draw())
        textures[name] = texture
        return texture
    }

    private func picture(of decoration: Decoration) -> SKTexture { picture("decoration\(decoration.id)") { decoration.picture() } }
    private var slicePicture: SKTexture { picture("slice") { Drawing.square(192, SurpriseArt.melonSlice) } }
    private var splatPicture: SKTexture { picture("splat") { Drawing.square(256, SurpriseArt.splat) } }
    private var dinoPicture: SKTexture { picture("dinosaur") { SurpriseArt.dinosaur.picture() } }
    private var duckPicture: SKTexture { picture("duck") { Drawing.square(192, SurpriseArt.duck) } }
    private var bubblePicture: SKTexture { picture("bubble") { Drawing.square(192, SurpriseArt.bubble) } }
    private var ballPicture: SKTexture { picture("ball") { Drawing.square(384, SurpriseArt.discoBall) } }

    func startBuilding() {
        held = false
        let place = ride.map { CGPoint(x: $0.x, y: $0.y) }
        ride = nil
        racer = nil
        fingers = []
        model.flew(false)
        showGhost(false)
        if let place {
            buildCameraX = clampCamera(place.x - viewColumns(buildTileSize) / 2, tile: buildTileSize)
            buildCameraY = clampHeight(rideCameraY)
        }
        shake = 0
        model.sound.stopRepeating()
        sillies.removeAllChildren()
        sendDinoHome()
        removeAction(forKey: "fireworks")
        placeCartAtStart()
        for index in level.tiles.indices where [.star, .checkpoint, .lift].contains(level.tiles[index]) || level.tiles[index].isSurprise {
            refresh(index % Level.columns, index / Level.columns)
        }
        grid.run(.fadeIn(withDuration: 0.2))
    }

    /// Shows the stars still to be collected and the flags already reached.
    private func restoreCollectables() {
        guard let ride else { return }
        for (index, node) in tileNodes {
            if level.tiles[index] == .star { node.isHidden = ride.stars.contains(index) }
            if level.tiles[index].isSurprise {
                let tile = level.tiles[index]
                // One set into the floor is a picture on top of a block, and the block has to stay.
                let box = (node.children.first as? SKSpriteNode) ?? node
                if tile != .melon { box.texture = textures["mystery"] }
                box.isHidden = ride.popped.contains(index)
            }
            if level.tiles[index] == .checkpoint {
                node.texture = textures[ride.checkpoints.contains(index % Level.columns) ? "raised" : "checkpoint"]
            }
        }
        model.rideCollected(ride.stars.count)
    }

    func scroll(across: CGFloat = 0, up: CGFloat = 0) { scrolling = CGVector(dx: across, dy: up) }

    func zoom(out: Bool) {
        // Keep the middle of the view where it is.
        let middle = buildCameraX + viewColumns(buildTileSize) / 2
        zoomedOut = out
        buildCameraX = clampCamera(middle - viewColumns(buildTileSize) / 2, tile: buildTileSize)
        buildCameraY = clampHeight(buildCameraY)
    }

    // MARK: Layout

    // Room for the buttons above and below the track while building.
    private static let aboveTrack: CGFloat = 84, belowTrack = BuildBar.height
    private static let viewRows: CGFloat = 12

    private var buildRows: CGFloat { zoomedOut ? CGFloat(Level.rows) : Self.viewRows }
    private var buildTileSize: CGFloat { max(12, min((size.height - Self.aboveTrack - Self.belowTrack) / buildRows, size.width / 14)) }
    private var rideTileSize: CGFloat { max(20, min((size.height - 76) / Self.viewRows, size.width / 14)) }
    private var targetTileSize: CGFloat { riding ? rideTileSize : buildTileSize }

    private var targetBottom: CGFloat {
        let used = targetTileSize * (riding ? Self.viewRows : buildRows)
        return riding ? max(0, (size.height - 76 - used) / 2)
            : Self.belowTrack + max(0, (size.height - Self.aboveTrack - Self.belowTrack - used) / 2)
    }

    private func viewColumns(_ tile: CGFloat) -> CGFloat { size.width / tile }

    private func clampCamera(_ x: CGFloat, tile: CGFloat) -> CGFloat {
        min(max(0, x), max(0, CGFloat(Level.columns) - viewColumns(tile)))
    }

    /// How far up the grid the bottom of the view can go.
    private func clampHeight(_ y: CGFloat) -> CGFloat {
        min(max(0, y), CGFloat(Level.rows) - (riding ? Self.viewRows : buildRows))
    }

    // MARK: Every frame

    override func update(_ currentTime: TimeInterval) {
        let dt = clock.step(to: currentTime)
        if held {
            // The system unpauses scenes by itself when he comes back to the app.
            if !isPaused { isPaused = true }
            return
        }

        if riding { moveRide(dt) } else if scrolling != .zero {
            let speed = CGFloat(dt) * (zoomedOut ? 30 : 16)
            buildCameraX = clampCamera(buildCameraX + scrolling.dx * speed, tile: buildTileSize)
            buildCameraY = clampHeight(buildCameraY + scrolling.dy * speed)
        }

        var targetX = buildCameraX, targetY = buildCameraY
        if riding {
            targetX = clampCamera(CGFloat(shown.focus) - viewColumns(rideTileSize) * Self.cartPlace, tile: rideTileSize)
            // Only move up or down when the cart gets near the top or bottom of the view.
            let y = CGFloat(shown.y)
            targetY = clampHeight(min(max(rideCameraY, y - Self.viewRows + 3.6), y - 2.4))
            rideCameraY = targetY
        }
        let glide = 1 - exp(-CGFloat(dt) * 12)
        cameraX += (targetX - cameraX) * (panning ? 1 : glide)
        cameraY += (targetY - cameraY) * (panning ? 1 : riding ? 1 - exp(-CGFloat(dt) * 8) : glide)
        tileSize += (targetTileSize - tileSize) * glide
        bottom += (targetBottom - bottom) * glide
        shake = max(0, shake - CGFloat(dt) * 14)

        world.setScale(tileSize / Self.unit)
        world.position = CGPoint(x: -cameraX * tileSize + .random(in: -1...1) * shake, y: bottom - cameraY * tileSize + .random(in: -1...1) * shake)
        // The hills sink with the ground as he climbs, as far as the bottom of the screen.
        scenery.scroll(to: max(0, cameraX) * tileSize, ground: max(0, bottom + tileSize - cameraY * tileSize))
        let seen = (cameraX - 3)...(cameraX + viewColumns(tileSize) + 3)
        for (index, chunk) in chunks.enumerated() {
            let left = CGFloat(index * Self.chunkColumns)
            chunk.isHidden = left > seen.upperBound || left + CGFloat(Self.chunkColumns) < seen.lowerBound
        }
    }

    private func moveRide(_ dt: TimeInterval) {
        guard var ride else { return }
        spareTime += dt
        var events: [RideEvent] = []
        var ghostEvents: [RideEvent] = []
        while spareTime >= Ride.tick {
            spareTime -= Ride.tick
            before = Spot(ride)
            ride.advance(&events)
            if let racer { ghostBefore = Spot(racer.ride) }
            racer?.advance(&ghostEvents)
        }
        moveGhost(ghostEvents, dt)
        self.ride = ride
        shown = before.toward(Spot(ride), spareTime / Ride.tick)
        for lift in liftNodes { lift.node.position.y = lift.height + CGFloat(shown.lift) * Self.unit }
        cart.position = center(CGFloat(shown.x), CGFloat(shown.y))
        for event in events { react(to: event) }
        chase(ride, dt)
        model.sound.repeat(.lift, ride.onLift && ride.phase == .rolling)

        guard ride.phase == .rolling else { return }
        switch ride.stunt {
        case .cannon, .warp: return
        default: break
        }
        if let picture = trailPictures.randomElement() {
            sparkleTimer -= dt
            if sparkleTimer <= 0 {
                sparkleTimer = trail.every
                leave(picture)
            }
        }
        cart.pose(ride, turn: shown.turn, dt: dt)
        if ride.boost > 0 {
            trailTimer -= dt
            if trailTimer <= 0 {
                trailTimer = 0.025
                leaveTrail()
            }
        }
    }

    func showGhost(_ shown: Bool) {
        ghostCart.isHidden = !shown || racer == nil
        ghostTag.isHidden = ghostCart.isHidden
    }

    private func moveGhost(_ events: [RideEvent], _ dt: TimeInterval) {
        guard let ghost = racer?.ride else { return }
        if events.contains(where: { $0.turnsHimOver }) { ghostCart.turnOver(ghost.upsideDown && !ghost.flying, animated: true) }
        if events.contains(.respawn) {
            ghostCart.reset()
            ghostCart.turnOver(ghost.upsideDown && !ghost.flying, animated: false)
        }
        let spot = ghostBefore.toward(Spot(ghost), spareTime / Ride.tick)
        ghostCart.position = center(CGFloat(spot.x), CGFloat(spot.y))
        ghostTag.position = ghostCart.position
        var away = false
        if case .crashed = ghost.phase { away = true }
        switch ghost.stunt {
        case .cannon, .warp: away = true
        default: break
        }
        showGhost(model.racing && !away)
        if ghost.phase == .rolling { ghostCart.pose(ghost, turn: spot.turn, dt: dt) }
    }

    private func react(to event: RideEvent) {
        let sound = model.sound
        switch event {
        case .jump:
            sound.play(.jump)
            cart.stretch()
        case .land:
            sound.play(.land)
            cart.land()
        case .pad:
            sound.play(.pad)
            cart.stretch()
            cart.spin(0.7)
        case .slime:
            sound.play(.slime)
            cart.stretch()
            cart.spin(0.6)
            burst(at: cart.position, colors: [0x55DD4F, 0xC4FFB5], count: 8, reach: 1.2)
        case .boost:
            sound.play(.boost)
            if !UIAccessibility.isReduceMotionEnabled { shake = 7 }
        case .surprise(let tile, let column, let row):
            if let node = tileNodes[Level.index(column, row)] { (node.children.first ?? node).isHidden = true }
            surprise(tile, at: center(CGFloat(column) + 0.5, CGFloat(row) + 0.5))
        case .loop:
            sound.play(.loop)
        case .load:
            sound.play(.load)
            cart.isHidden = true
            if let ride, let cannon = tileNodes[Level.index(Int(ride.x), cannonRow(ride))] {
                let squash = SKAction.scaleX(to: 1.12, y: 0.88 * cannon.yScale, duration: 0.12), back = SKAction.scaleX(to: 1, y: cannon.yScale, duration: 0.12)
                cannon.run(.repeat(.sequence([squash, back]), count: 3))
            }
        case .fire:
            sound.play(.fire)
            cart.isHidden = false
            cart.stretch()
            cart.spin(0.9)
            burst(at: cart.position, colors: [0xFF9A1F, 0xFFE14D, 0xFFFFFF, 0xC9CEDD], count: 24, reach: 2.4)
            if !UIAccessibility.isReduceMotionEnabled { shake = 9 }
        case .bird:
            sound.play(.bird)
            turnOver(animated: true)
            cart.stretch()
            burst(at: cart.position, colors: [0xFF8A1F, 0xFFE9A8, 0xFFFFFF, 0xFFD21F], count: 20, reach: 2)
            model.flew(true)
        case .hopOff:
            sound.play(.jump)
            turnOver(animated: true)
            cart.stretch()
            burst(at: cart.position, colors: [0xFF8A1F, 0xFFE9A8, 0xFFFFFF], count: 14, reach: 1.6)
            model.flew(false)
        case .warpIn(let index):
            sound.play(.warpIn)
            cart.isHidden = true
            warpBurst(index)
        case .warpOut(let index):
            sound.play(.warpOut)
            cart.isHidden = false
            cart.stretch()
            warpBurst(index)
        case .bonk:
            sound.play(.land)
        case .flip:
            sound.play(.flip)
            turnOver(animated: true)
            burst(at: cart.position, colors: [0xA64DFF, 0xE3B8FF, 0xFFE14D], count: 14, reach: 1.8)
        case .star(let column, let row):
            sound.play(.star)
            tileNodes[Level.index(column, row)]?.isHidden = true
            burst(at: center(CGFloat(column) + 0.5, CGFloat(row) + 0.5), colors: [0xFFD21F, 0xFFF3A8, 0xFFFFFF], count: 10, reach: 1.3, stars: true)
            model.rideCollected(ride?.stars.count ?? 0)
            if model.rideFound(column, row) { plusOne(at: center(CGFloat(column) + 0.5, CGFloat(row) + 1)) }
        case .checkpoint(let column):
            sound.play(.checkpoint)
            for row in 0..<Level.rows where level[column, row] == .checkpoint {
                tileNodes[Level.index(column, row)]?.texture = textures["raised"]
                burst(at: center(CGFloat(column) + 0.5, CGFloat(row) + 0.7), colors: [0x3DDC6B, 0xFFFFFF], count: 12, reach: 1.5)
            }
        case .crash:
            sound.play(.crash)
            cart.isHidden = true
            burst(at: cart.position, colors: Self.party, count: 46, reach: 4, falls: true)
        case .respawn:
            sendDinoHome()
            cart.reset()
            cart.isHidden = false
            turnOver(animated: false)
            model.flew(ride?.flying == true)
            restoreCollectables()
        case .finish:
            celebrate()
        }
    }

    /// The right way up for how he is riding. A bird is never upside down.
    private func turnOver(animated: Bool) {
        if let ride { cart.turnOver(ride.upsideDown && !ride.flying, animated: animated) }
    }

    /// The row of the cannon he is in, which may be set into the floor under him.
    private func cannonRow(_ ride: Ride) -> Int {
        let column = Int(ride.x), row = Int(ride.y)
        return [row, row - 1, row + 1].first { level[column, $0] == .cannon } ?? row
    }

    private func warpBurst(_ index: Int) {
        let column = index % Level.columns, rows = level.warpRows(column, index / Level.columns)
        burst(at: center(CGFloat(column) + 0.5, CGFloat(rows.lowerBound) + 0.6), colors: [TileArt.warpColor(level.tiles[index]), 0xFFFFFF], count: 22, reach: 2)
    }

    // MARK: Effects

    private static let party: [UInt32] = [0xFF4D4D, 0xFFD21F, 0x3DDC6B, 0x5FB3FF, 0xA64DFF, 0xFF8FB8]
    private static let starTexture = SKTexture(cgImage: Drawing.square(48) { $0.fill(.hex(0xFFFFFF), .star(0.5, 0.48, 0.48)) })

    private func burst(at point: CGPoint, colors: [UInt32], count: Int, reach: CGFloat, falls: Bool = false, stars: Bool = false) {
        for _ in 0..<count {
            let side = CGFloat.random(in: 8...16), color = UIColor(cgColor: .hex(colors.randomElement()!))
            let bit: SKSpriteNode
            if stars {
                bit = SKSpriteNode(texture: Self.starTexture, color: color, size: CGSize(width: side * 1.5, height: side * 1.5))
                bit.colorBlendFactor = 1
            } else {
                bit = SKSpriteNode(color: color, size: CGSize(width: side, height: side * 0.7))
            }
            bit.position = point
            effects.addChild(bit)
            let angle = CGFloat.random(in: 0...(2 * .pi)), distance = CGFloat.random(in: 0.3...1) * reach * Self.unit
            let time = Double.random(in: 0.4...0.8)
            let out = SKAction.moveBy(x: cos(angle) * distance, y: sin(angle) * distance, duration: time)
            out.timingMode = .easeOut
            var moves: [SKAction] = [out, .rotate(byAngle: .random(in: -8...8), duration: time),
                                     .sequence([.wait(forDuration: time * 0.5), .fadeOut(withDuration: time * 0.5)])]
            if falls {
                let fall = SKAction.moveBy(x: 0, y: -2.5 * Self.unit, duration: time)
                fall.timingMode = .easeIn
                moves.append(fall)
            }
            bit.run(.sequence([.group(moves), .removeFromParent()]))
        }
    }

    // MARK: Surprises

    private func surprise(_ tile: Tile, at point: CGPoint) {
        if tile != .melon { burst(at: point, colors: Self.party, count: 16, reach: 2) }
        let sound = model.sound
        switch tile {
        case .present:
            sound.play(.present)
            let toy = toys.randomElement()!, tall = CGFloat(toy.height) * Self.unit
            let gift = SKSpriteNode(texture: picture(of: toy), size: CGSize(width: CGFloat(toy.width) * Self.unit, height: tall))
            gift.position = point
            gift.setScale(0.1)
            effects.addChild(gift)
            let rise = SKAction.group([.scale(to: 1.3, duration: 0.4), .moveBy(x: 2.4 * Self.unit, y: 2.6 * Self.unit, duration: 0.4)])
            rise.timingMode = .easeOut
            let wobble = SKAction.sequence([.rotate(toAngle: 0.2, duration: 0.2), .rotate(toAngle: -0.2, duration: 0.2)])
            gift.run(.sequence([rise, .repeat(wobble, count: 3), .group([.scale(to: 0, duration: 0.3), .rotate(byAngle: 6, duration: 0.3)]), .removeFromParent()]))
        case .giant:
            sound.play(.grow)
            cart.resize(2.3, for: 3)
        case .tiny:
            sound.play(.shrink)
            cart.resize(0.5, for: 3)
        case .whoopee:
            sound.play(.parp)
            guard Edition.parps else { return honk(at: point) }
            for i in 0..<9 {
                let puff = SKShapeNode(circleOfRadius: .random(in: 12...26))
                puff.fillColor = UIColor(cgColor: .hex([0x9BE36B, 0xC4F59B, 0x7CC74E].randomElement()!, 0.85))
                puff.strokeColor = .clear
                puff.isHidden = true
                effects.addChild(puff)
                puff.run(.sequence([.wait(forDuration: Double(i) * 0.07), .run { [weak self, weak puff] in
                    guard let self else { return }
                    puff?.position = CGPoint(x: self.cart.position.x - 0.5 * Self.unit, y: self.cart.position.y)
                    puff?.isHidden = false
                }, .group([.scale(to: 2.2, duration: 0.9), .fadeOut(withDuration: 0.9), .moveBy(x: -60, y: .random(in: -10...70), duration: 0.9)]), .removeFromParent()]))
            }
        case .disco: disco()
        case .melon: explode(at: point)
        case .dino: callDino()
        case .ducks:
            sound.play(.quack)
            let picture = duckPicture
            for i in 0..<18 {
                let side = CGFloat.random(in: 60...120), duck = SKSpriteNode(texture: picture, size: CGSize(width: side, height: side))
                duck.position = CGPoint(x: .random(in: 0...size.width), y: size.height + side)
                duck.zRotation = .random(in: -0.5...0.5)
                sillies.addChild(duck)
                let fall = SKAction.moveTo(y: -side, duration: .random(in: 1.4...2.2))
                fall.timingMode = .easeIn
                duck.run(.sequence([.wait(forDuration: Double(i) * 0.12), .group([fall, .rotate(byAngle: .random(in: -3...3), duration: 1.8)]), .removeFromParent()]))
            }
        case .bubbles:
            sound.play(.bubbles)
            let picture = bubblePicture
            for i in 0..<30 {
                let side = CGFloat.random(in: 30...110), bubble = SKSpriteNode(texture: picture, size: CGSize(width: side, height: side))
                bubble.position = CGPoint(x: .random(in: 0...size.width), y: -side)
                sillies.addChild(bubble)
                let sway = SKAction.sequence([.moveBy(x: 30, y: 0, duration: 0.5), .moveBy(x: -30, y: 0, duration: 0.5)])
                bubble.run(.repeatForever(sway))
                bubble.run(.sequence([.wait(forDuration: Double(i) * 0.08), .moveTo(y: size.height + side, duration: .random(in: 2.2...3.6)), .removeFromParent()]))
            }
        case .rocketShow:
            run(.repeat(.sequence([firework, .wait(forDuration: 0.3)]), count: 8), withKey: "fireworks")
        default: break
        }
    }

    private func explode(at point: CGPoint) {
        model.sound.play(.splat)
        if !UIAccessibility.isReduceMotionEnabled { shake = 8 }
        burst(at: point, colors: [0xFF4D5E, 0xFF8A95, 0x2A2140, 0x4CC35A], count: 40, reach: 3.4, falls: true)
        let slice = slicePicture, splat = splatPicture
        for i in 0..<7 {
            let side = CGFloat.random(in: 0.7...1.1) * Self.unit, piece = SKSpriteNode(texture: slice, size: CGSize(width: side, height: side))
            piece.position = point
            effects.addChild(piece)
            let across = (CGFloat(i) - 2) * 1.5 * Self.unit, up = CGFloat.random(in: 2.5...5) * Self.unit
            let rise = SKAction.moveBy(x: 0, y: up, duration: 0.45), drop = SKAction.moveBy(x: 0, y: -up - 3 * Self.unit, duration: 0.65)
            rise.timingMode = .easeOut
            drop.timingMode = .easeIn
            piece.run(.sequence([.group([.sequence([rise, drop]), .moveBy(x: across, y: 0, duration: 1.1), .rotate(byAngle: .random(in: -9...9), duration: 1.1),
                                         .sequence([.wait(forDuration: 0.9), .fadeOut(withDuration: 0.2)])]), .removeFromParent()]))
        }
        // Juice on the screen, kept above where he is riding so he can see to jump.
        for i in 0..<4 {
            let side = CGFloat.random(in: 110...210), juice = SKSpriteNode(texture: splat, size: CGSize(width: side, height: side))
            juice.position = CGPoint(x: size.width * (0.14 + 0.24 * CGFloat(i) + .random(in: -0.05...0.05)), y: size.height * .random(in: 0.62...0.85))
            juice.alpha = 0.85
            juice.setScale(0.2)
            sillies.addChild(juice)
            juice.run(.sequence([.wait(forDuration: Double(i) * 0.06), .scale(to: 1, duration: 0.1),
                                 .group([.moveBy(x: 0, y: -60, duration: 1.8), .sequence([.wait(forDuration: 0.9), .fadeOut(withDuration: 0.9)])]), .removeFromParent()]))
        }
    }

    /// A dinosaur chases him for a while, then runs out of puff. It never catches him.
    private func callDino() {
        model.sound.play(.roar)
        dinoTime = 0
        guard dino == nil else { return }
        let dino = SKSpriteNode(texture: dinoPicture, size: CGSize(width: 4 * Self.unit, height: 4 * Self.unit))
        dino.anchorPoint = CGPoint(x: 0.5, y: 0)
        dino.zPosition = 15
        dino.position = CGPoint(x: cart.position.x - 12 * Self.unit, y: cart.position.y - Self.unit / 2)
        world.addChild(dino)
        self.dino = dino
    }

    private func sendDinoHome() {
        model?.sound.repeat(.stomp, false)
        dino?.removeFromParent()
        dino = nil
    }

    private func chase(_ ride: Ride, _ dt: TimeInterval) {
        guard let dino else { return }
        let chasing = 5.0, before = dinoTime
        model.sound.repeat(.stomp, dinoTime < chasing && ride.phase == .rolling)
        dinoTime += dt
        guard dinoTime < chasing + 1.5 else { return sendDinoHome() }
        if before < 2.8, dinoTime >= 2.8 { model.sound.play(.roar) }
        // In from behind, snapping at his wheels, then dropping back.
        var gap = 3.1 + 0.5 * sin(dinoTime * 3)
        gap += 9 * pow(max(0, 1 - dinoTime / 0.9), 2) + 9 * pow(max(0, (dinoTime - chasing) / 1.5), 2)
        let feet = cart.position.y + (ride.upsideDown ? 0.5 : -0.5) * Self.unit
        let hop = abs(sin(dinoTime * .pi / 0.3)) * 0.3 * Self.unit * (ride.upsideDown ? -1 : 1)
        dinoFeet = dinoTime == dt ? feet : dinoFeet + (ride.stunt == nil ? (feet - dinoFeet) * (1 - exp(-CGFloat(dt) * 7)) : 0)
        dino.position = CGPoint(x: (CGFloat(shown.focus) - gap) * Self.unit, y: dinoFeet + hop)
        dino.yScale = ride.upsideDown ? -1 : 1
        dino.zRotation = CGFloat(sin(dinoTime * .pi / 0.3)) * 0.09
    }

    /// The horn pops up, squeezes twice and is gone, with a few rings of noise coming out of it.
    private func honk(at point: CGPoint) {
        let horn = SKSpriteNode(texture: picture("horn") { Drawing.square(256, SurpriseArt.horn) }, size: CGSize(width: 1.9 * Self.unit, height: 1.9 * Self.unit))
        horn.position = CGPoint(x: point.x + 1.2 * Self.unit, y: point.y + 1.9 * Self.unit)
        horn.setScale(0.1)
        effects.addChild(horn)
        let squeeze = SKAction.sequence([.scaleX(to: 1.3, y: 0.8, duration: 0.09), .scaleX(to: 0.95, y: 1.1, duration: 0.09), .scale(to: 1, duration: 0.07)])
        horn.run(.sequence([.scale(to: 1, duration: 0.08), squeeze, squeeze, .wait(forDuration: 0.4), .scale(to: 0, duration: 0.2), .removeFromParent()]))
        for i in 0..<4 {
            let ring = SKShapeNode(circleOfRadius: 0.35 * Self.unit)
            ring.strokeColor = UIColor(cgColor: .hex([0xFFD21F, 0xFF7AB8, 0x5FE0FF, 0xFFFFFF][i]))
            ring.lineWidth = 7
            ring.fillColor = .clear
            ring.position = CGPoint(x: horn.position.x + 0.9 * Self.unit, y: horn.position.y + 0.2 * Self.unit)
            ring.alpha = 0
            effects.addChild(ring)
            ring.run(.sequence([.wait(forDuration: 0.08 + Double(i) * 0.13), .fadeIn(withDuration: 0.02),
                                .group([.scale(to: 3.2, duration: 0.55), .fadeOut(withDuration: 0.55), .moveBy(x: 1.4 * Self.unit, y: 0, duration: 0.55)]), .removeFromParent()]))
        }
    }

    /// A glitter ball and coloured lights. The colours glide slowly, with no flashing.
    private func disco() {
        model.sound.play(.disco)
        sillies.childNode(withName: "disco")?.removeFromParent()
        let party = SKNode(), time = 3.8
        party.name = "disco"
        sillies.addChild(party)
        let light = SKSpriteNode(color: UIColor(cgColor: .hex(0xA64DFF)), size: size)
        light.position = CGPoint(x: size.width / 2, y: size.height / 2)
        light.alpha = 0
        party.addChild(light)
        let colors = [0xFF4D9A, 0x2F8CFF, 0x3DDC6B, 0xFFB21F, 0xA64DFF].map { SKAction.colorize(with: UIColor(cgColor: .hex($0)), colorBlendFactor: 1, duration: 0.7) }
        light.run(.sequence(colors))
        light.run(.sequence([.fadeAlpha(to: 0.3, duration: 0.4), .wait(forDuration: time - 0.8), .fadeOut(withDuration: 0.4)]))
        let ball = SKSpriteNode(texture: ballPicture, size: CGSize(width: 190, height: 190))
        ball.position = CGPoint(x: size.width / 2, y: size.height + 100)
        party.addChild(ball)
        ball.run(.sequence([.moveTo(y: size.height - 180, duration: 0.5), .wait(forDuration: time - 1), .moveTo(y: size.height + 100, duration: 0.5)]))
        ball.run(.repeatForever(.sequence([.rotate(toAngle: 0.15, duration: 0.44), .rotate(toAngle: -0.15, duration: 0.44)])))
        for i in 0..<14 {
            let spot = SKShapeNode(ellipseOf: CGSize(width: 90, height: 60))
            spot.fillColor = UIColor(cgColor: .hex(Self.party[i % Self.party.count], 0.55))
            spot.strokeColor = .clear
            spot.position = CGPoint(x: CGFloat(i) / 13 * size.width, y: .random(in: 0.1...0.8) * size.height)
            spot.alpha = 0
            party.addChild(spot)
            spot.run(.group([.moveBy(x: .random(in: -260...260), y: .random(in: -120...120), duration: time),
                             .sequence([.fadeIn(withDuration: 0.5), .wait(forDuration: time - 1), .fadeOut(withDuration: 0.5)])]))
        }
        party.run(.sequence([.wait(forDuration: time), .removeFromParent()]))
    }

    private func leaveTrail() {
        let streak = SKSpriteNode(color: UIColor(cgColor: .hex([0x5FD0FF, 0xFFF27A, 0xFFFFFF].randomElement()!, 0.8)),
                                  size: CGSize(width: .random(in: 24...60), height: 5))
        streak.position = CGPoint(x: cart.position.x - 0.5 * Self.unit, y: cart.position.y + .random(in: -0.35...0.35) * Self.unit)
        effects.addChild(streak)
        streak.run(.sequence([.group([.fadeOut(withDuration: 0.35), .moveBy(x: -40, y: 0, duration: 0.35)]), .removeFromParent()]))
    }

    /// One piece of the trail he bought.
    private func leave(_ picture: SKTexture) {
        let u = Self.unit, side = trail.size * u
        let bit = SKSpriteNode(texture: picture, size: CGSize(width: side, height: side))
        let tail = cart.tail(in: effects)
        bit.position = CGPoint(x: tail.point.x, y: tail.point.y + .random(in: -1...1) * trail.scatter * u)
        bit.zRotation = tail.angle
        bit.zPosition = -20 // Behind the cart, in front of the tiles.
        effects.addChild(bit)
        let time = 0.6
        let up: CGFloat = ride?.upsideDown == true ? -1 : 1
        var moves: [SKAction] = [.fadeOut(withDuration: time), .moveBy(x: 0, y: trail.rise * up * u, duration: time)]
        if trail.rise > 0 { moves.append(.scale(to: 0.5, duration: time)) }
        bit.run(.sequence([.group(moves), .removeFromParent()]))
    }

    /// Shows that a star was a new one for the garage.
    private func plusOne(at point: CGPoint) {
        let label = SKLabelNode(attributedText: NSAttributedString(string: "+1", attributes: [
            .font: UIFont.systemFont(ofSize: 44, weight: .black), .foregroundColor: UIColor(cgColor: .hex(0xFFD21F)),
            .strokeColor: UIColor(cgColor: CartArt.ink), .strokeWidth: -7,
        ]))
        label.position = point
        label.zPosition = 5
        effects.addChild(label)
        label.run(.sequence([.group([.moveBy(x: 0, y: Self.unit, duration: 0.8), .sequence([.wait(forDuration: 0.45), .fadeOut(withDuration: 0.35)])]), .removeFromParent()]))
    }

    private var firework: SKAction {
        .run { [weak self] in
            guard let self else { return }
            let x = self.cameraX + self.viewColumns(self.tileSize) * .random(in: 0.12...0.88)
            self.model.sound.play(.firework)
            self.burst(at: self.center(x, self.cameraY + .random(in: 5.5...11)), colors: [Self.party.randomElement()!, 0xFFFFFF], count: 34, reach: 2.6, stars: true)
        }
    }

    private func celebrate() {
        guard let ride else { return }
        model.sound.play(.fanfare)
        cart.face(.wow)
        cart.spin(0.8)
        run(.sequence([.wait(forDuration: 0.3), .repeat(.sequence([firework, .wait(forDuration: 0.32)]), count: 12)]), withKey: "fireworks")
        run(.sequence([.wait(forDuration: 1.1), .run { [weak self] in
            // He may have pressed Edit while the fireworks were starting.
            guard let self, self.ride?.phase == .finished else { return }
            self.model.rideFinished(ride)
        }]), withKey: "result")
    }

    // MARK: Touches

    func tapToJump() {
        guard !held, let now = ride, now.phase == .rolling else { return }
        ride?.press()
        if now.flying {
            model.sound.play(.flap)
            model.learnedToFly()
        }
    }

    func letGo() { ride?.letGo() }

    func hopOff() {
        guard !held else { return }
        var events: [RideEvent] = []
        ride?.hopOff(&events)
        for event in events { react(to: event) }
    }

    override func touchesBegan(_ began: Set<UITouch>, with event: UIEvent?) {
        if riding {
            fingers.formUnion(began)
            return tapToJump()
        }
        for touch in began { touches[touch] = touch.location(in: self) }
        if touches.count == 1, let touch = began.first {
            strokeTouch = touch
            strokeStart = (model.level, touch.timestamp)
            strokeCell = nil
            strokeErases = .anything
            strokeWarped = false
            paint(at: touch.location(in: self))
        } else if let start = strokeStart, let touch = began.first, touch.timestamp - start.time < 0.25 {
            // Two fingers together means scroll, so take back the square the first finger just painted.
            strokeTouch = nil
            strokeStart = nil
            if model.level != start.level {
                model.putBack(start.level)
                show(start.level, resetCamera: false)
            }
            panning = true
        } else if strokeTouch == nil {
            panning = true
        }
    }

    override func touchesMoved(_ moved: Set<UITouch>, with event: UIEvent?) {
        guard !riding else { return }
        if panning {
            let share = CGFloat(max(1, touches.count)) * tileSize
            for touch in moved {
                let now = touch.location(in: self), before = touches[touch] ?? now
                buildCameraX = clampCamera(buildCameraX - (now.x - before.x) / share, tile: buildTileSize)
                buildCameraY = clampHeight(buildCameraY - (now.y - before.y) / share)
            }
        } else if let touch = strokeTouch, moved.contains(touch) {
            paint(at: touch.location(in: self))
        }
        for touch in moved where touches[touch] != nil { touches[touch] = touch.location(in: self) }
    }

    override func touchesEnded(_ ended: Set<UITouch>, with event: UIEvent?) {
        if !fingers.isDisjoint(with: ended) {
            fingers.subtract(ended)
            if fingers.isEmpty { letGo() }
        }
        for touch in ended { touches[touch] = nil }
        if let touch = strokeTouch, ended.contains(touch) { endStroke() }
        if touches.isEmpty { panning = false }
    }

    override func touchesCancelled(_ cancelled: Set<UITouch>, with event: UIEvent?) { touchesEnded(cancelled, with: event) }

    func endStroke() {
        guard let start = strokeStart else { return }
        strokeTouch = nil
        strokeStart = nil
        strokeCell = nil
        model.strokeEnded(from: start.level)
    }

    private func paint(at point: CGPoint) {
        let local = convert(point, to: world)
        let cell = (Int((local.x / Self.unit).rounded(.down)), Int((local.y / Self.unit).rounded(.down)))
        // Fill in the squares between, so a fast finger doesn't leave gaps.
        let from = strokeCell ?? cell, steps = max(1, abs(cell.0 - from.0), abs(cell.1 - from.1))
        strokeCell = cell
        for step in 0...steps {
            let part = Double(step) / Double(steps)
            paintSquare(from.0 + Int((Double(cell.0 - from.0) * part).rounded()), from.1 + Int((Double(cell.1 - from.1) * part).rounded()))
        }
    }

    private func paintSquare(_ column: Int, _ row: Int) {
        let hadWarps = level.tiles.contains { $0.isWarp }
        guard change(column, row) else { return }
        level = model.level
        if hadWarps || level[column, row].isWarp { refreshWarps() }
        model.sound.play(model.tool == .tile(.air) ? .erase : .place)
        refreshAround(column, row)
        guard case .tile = model.tool, let node = tileNodes[Level.index(column, row)] else { return }
        let across = node.xScale, upright = node.yScale
        node.xScale = 0.6 * across
        node.yScale = 0.6 * upright
        node.run(.scaleX(to: across, y: upright, duration: 0.12))
    }

    private func change(_ column: Int, _ row: Int) -> Bool {
        switch model.tool {
        case .decoration(let id):
            // Leave room for each one when he drags a row of them.
            let width = Decoration.with(id)?.width ?? 1
            for near in 0..<width where [column - near, column + near].contains(where: { Level.contains($0, row) && level.decorations[Level.index($0, row)] == id }) { return false }
            return model.decorate(id, column, row)
        case .tile(.air):
            // One stroke rubs out tiles or decorations, whichever it touched first, so clearing blocks keeps the trees behind.
            if strokeErases != .decorations, model.paint(.air, column, row) {
                strokeErases = .tiles
                return true
            }
            // A loop is mostly outside its own square, so touching any of it will do.
            if strokeErases == .anything, let place = level.bigPiece(column, row), model.paint(.air, place.column, place.row) {
                strokeErases = .tiles
                level = model.level
                refreshAround(place.column, place.row)
                return true
            }
            guard strokeErases != .tiles, let place = Decoration.place(in: level, column, row),
                  model.decorate(0, place.column, place.row) else { return false }
            strokeErases = .decorations
            level = model.level
            refreshAround(place.column, place.row)
            return true
        case .tile(let tile) where tile.isWarp:
            // One for each touch, and it picks its own colour. A portal that is there already stays.
            guard !strokeWarped, !level[column, row].isWarp, let next = level.nextWarp, model.paint(next, column, row) else { return false }
            strokeWarped = true
            return true
        case .tile(let tile):
            // Leave room for big pieces when he drags along.
            let width = tile == .loop ? 5 : tile == .cannon ? 2 : 1
            for near in 1..<max(width, 1) where level[column - near, row] == tile || level[column + near, row] == tile { return false }
            return model.paint(tile, column, row)
        }
    }
}

private extension RideEvent {
    var turnsHimOver: Bool {
        switch self {
        case .flip, .bird, .hopOff: return true
        default: return false
        }
    }
}
