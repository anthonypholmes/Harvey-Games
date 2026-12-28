import CoreGraphics

/// Everything in the garage.
///
/// To add something, add one entry to the right list below: a name, a price in stars, and how to draw it.
/// It then shows up in the garage by itself. Never change an `id` once he might own it.
/// Drawing uses the cart's own square; see CartArt.
protocol GarageItem {
    static var kind: GarageKind { get }
    var id: String { get }
    var name: String { get }
    var price: Int { get }
}

extension GarageItem {
    /// How the garage remembers it. The kind keeps a "stars" hat apart from a "stars" trail.
    var key: String { "\(Self.kind.rawValue)/\(id)" }
}

extension Garage {
    func has(_ item: any GarageItem) -> Bool { item.price == 0 || owned.contains(item.key) }
}

enum GarageKind: String, CaseIterable {
    case cart, face, hat, trail

    var name: String {
        switch self {
        case .cart: return "Carts"
        case .face: return "Faces"
        case .hat: return "Hats"
        case .trail: return "Trails"
        }
    }

    /// Everything on the shelf, with the carts he paints himself first.
    func shelf(_ garage: Garage) -> [any GarageItem] {
        guard self == .cart else { return items }
        return Painting.carts.enumerated().map { Cart(id: $1, name: garage.name($1) ?? Painting.standardName($1), painting: garage.painting($1)) } + Cart.all
    }

    /// Everything that comes with the app.
    var items: [any GarageItem] {
        switch self {
        case .cart: return Cart.all
        case .face: return Face.all
        case .hat: return Hat.all
        case .trail: return Trail.all
        }
    }
}

struct Cart: GarageItem {
    static let kind = GarageKind.cart
    let id, name: String
    let price: Int
    let draw: (CGContext) -> Void
}

extension Cart {
    init(id: String, name: String, painting: Painting) {
        self.init(id: id, name: name, price: 0) { c in
            CartArt.blank(c, painting.box)
            // On a layer of its own, so rubbing out doesn't go through the cart.
            c.beginTransparencyLayer(auxiliaryInfo: nil)
            for stroke in painting.strokes { CartArt.draw(stroke, c) }
            c.endTransparencyLayer()
        }
    }

    var isPainted: Bool { Painting.carts.contains(id) }
}

struct Face: GarageItem {
    static let kind = GarageKind.face
    static let twoEyes = [CartArt.Eye(x: 0.47, y: 0.63, radius: 0.135), CartArt.Eye(x: 0.77, y: 0.63, radius: 0.135)]

    let id, name: String
    let price: Int
    var eyes = Face.twoEyes
    var mouth: (CGContext, CartArt.Mouth) -> Void = CartArt.plainMouth
    /// Drawn on top of the eyes: glasses, a moustache, eyebrows.
    var over: (CGContext) -> Void = { _ in }
}

struct Hat: GarageItem {
    static let kind = GarageKind.hat
    let id, name: String
    let price: Int
    /// The top of the cart is at 0.94.
    let draw: (CGContext) -> Void
}

struct Trail: GarageItem {
    static let kind = GarageKind.trail
    let id, name: String
    let price: Int
    /// Pictures to pick from, each drawn in its own 0...1 square.
    let pictures: [(CGContext) -> Void]
    /// Size of each picture, in tiles.
    var size: CGFloat = 0.35
    /// Seconds between pictures.
    var every = 0.07
    /// How far up and down they scatter, and how far they float up, in tiles.
    var scatter: CGFloat = 0.25
    var rise: CGFloat = 0.3
}

/// What the cart has on.
struct Outfit {
    var cart = Cart.all[0]
    var face = Face.all[0]
    var hat = Hat.all[0]
    var trail = Trail.all[0]

    init() {}

    /// Anything the app doesn't know about falls back to the plain one.
    init(_ garage: Garage) {
        for kind in GarageKind.allCases {
            if let id = garage.wearing[kind.rawValue], let item = kind.shelf(garage).first(where: { $0.id == id }) { put(on: item) }
        }
    }

    mutating func put(on item: any GarageItem) {
        switch item {
        case let item as Cart: cart = item
        case let item as Face: face = item
        case let item as Hat: hat = item
        case let item as Trail: trail = item
        default: break
        }
    }

    func item(_ kind: GarageKind) -> any GarageItem {
        switch kind {
        case .cart: return cart
        case .face: return face
        case .hat: return hat
        case .trail: return trail
        }
    }
}

private let ink = CartArt.ink
private let white = CGColor.hex(0xFFFFFF)

// MARK: - Carts

extension Cart {
    static let all: [Cart] = [
        Cart(id: "classic", name: "Classic", price: 0) { c in
            CartArt.wheels(c)
            CartArt.box(c, 0xFF4D4D, shine: 0xFF8A7A, skirt: 0xD62F45, stripe: 0xFFD21F)
            CartArt.rivets(c, 0xFFD9C9)
        },
        Cart(id: "racer", name: "Racer", price: 10) { c in
            // Tail fin.
            c.outlined(.hex(0xFFD21F), .shape([(-0.12, 0.98), (0.12, 0.98), (0.2, 0.7), (0, 0.7)]), width: 0.04)
            CartArt.wheels(c, hub: .hex(0xFFD21F))
            CartArt.box(c, 0x2F8CFF, shine: 0x8CC4FF, skirt: 0x1660C9, stripe: 0xFFFFFF)
            c.fill(white, .oval(0.2, 0.62, 0.1, 0.12))
            c.stroke(ink, 0.04, .shape([(0.17, 0.66), (0.21, 0.69), (0.21, 0.55)], closed: false))
        },
        Cart(id: "dino", name: "Dino", price: 20) { c in
            // Tail and back plates.
            c.outlined(.hex(0x4CC257), .shape([(0.12, 0.3), (-0.24, 0.5), (0.12, 0.62)]), width: 0.045)
            for (x, h) in [(0.18, 0.13), (0.4, 0.19), (0.62, 0.16), (0.82, 0.1)] as [(CGFloat, CGFloat)] {
                c.outlined(.hex(0xFF9A1F), .shape([(x - 0.11, 0.9), (x, 0.92 + h), (x + 0.11, 0.9)]), width: 0.04)
            }
            CartArt.wheels(c)
            CartArt.box(c, 0x5AD465, shine: 0xA9F0A6, skirt: 0xFFE9A8, stripe: 0x36A648)
            for (x, y) in [(0.17, 0.72), (0.26, 0.55), (0.15, 0.47)] as [(CGFloat, CGFloat)] { c.fill(.hex(0x36A648), .oval(x, y, 0.045, 0.04)) }
        },
        Cart(id: "rocket", name: "Rocket", price: 25) { c in
            // Flame, then fins, then the body in front.
            c.fill(.hex(0xFF7A1F), .shape([(0.05, 0.42), (-0.27, 0.58), (0.05, 0.74)]))
            c.fill(.hex(0xFFE14D), .shape([(0.05, 0.49), (-0.14, 0.58), (0.05, 0.67)]))
            for (y, tip) in [(0.86, 1.04), (0.34, 0.2)] as [(CGFloat, CGFloat)] {
                c.outlined(.hex(0xFF4D4D), .shape([(0.3, y), (-0.08, tip), (0.06, (y + 0.6) / 2)]), width: 0.04)
            }
            c.outlined(.hex(0xFF4D4D), .shape([(0.9, 0.86), (1.2, 0.58), (0.9, 0.3)]), width: 0.045)
            CartArt.wheels(c)
            CartArt.box(c, 0xE6EBF5, shine: 0xFFFFFF, skirt: 0xAEB8CC, stripe: 0x2F8CFF)
            c.outlined(.hex(0x8FE3FF), .oval(0.2, 0.62, 0.075, 0.075), width: 0.03)
        },
        Cart(id: "monster", name: "Monster", price: 30) { c in
            for (x, lean) in [(0.2, -0.1), (0.8, 0.1)] as [(CGFloat, CGFloat)] {
                c.outlined(.hex(0xFFF1C9), .shape([(x - 0.08, 0.88), (x + lean, 1.16), (x + 0.08, 0.88)]), width: 0.04)
            }
            CartArt.wheels(c)
            // Shaggy fur: a ring of points around the box.
            let fur = CGMutablePath()
            for i in 0..<44 {
                let angle = CGFloat(i) / 44 * 2 * .pi, reach: CGFloat = i % 2 == 0 ? 1.07 : 0.93
                let corner = 0.46 / pow(pow(abs(cos(angle)), 5) + pow(abs(sin(angle)), 5), 0.2)
                let point = CGPoint(x: 0.5 + cos(angle) * corner * reach, y: 0.57 + sin(angle) * corner * reach * 0.84)
                if i == 0 { fur.move(to: point) } else { fur.addLine(to: point) }
            }
            fur.closeSubpath()
            c.outlined(.hex(0xA64DFF), fur, width: 0.04)
            for (x, y) in [(0.16, 0.75), (0.24, 0.5), (0.14, 0.36), (0.86, 0.32), (0.42, 0.28)] as [(CGFloat, CGFloat)] { c.fill(.hex(0xFF8FE0), .oval(x, y, 0.05, 0.05)) }
        },
        Cart(id: "watermelon", name: "Melon", price: 35) { c in
            CartArt.wheels(c, hub: .hex(0x3DBB52))
            CartArt.box(c, 0xFF5A6E, shine: 0xFF98A4, skirt: 0x2E9A45, stripe: 0xE9FFD6)
            for (x, y) in [(0.16, 0.75), (0.24, 0.58), (0.14, 0.46), (0.33, 0.79), (0.36, 0.44), (0.62, 0.8), (0.88, 0.78), (0.87, 0.45)] as [(CGFloat, CGFloat)] {
                c.fill(ink, .oval(x, y, 0.02, 0.034))
            }
        },
        Cart(id: "gold", name: "Gold", price: 50) { c in
            CartArt.wheels(c, hub: .hex(0xFFE88A))
            CartArt.box(c, 0xFFC928, shine: 0xFFF6C2, skirt: 0xE09A00, stripe: 0xFFF0A0)
            c.saveGState()
            c.addPath(.box(0.06, 0.37, 0.88, 0.57, 0.14))
            c.clip()
            c.fill(.hex(0xFFFFFF, 0.4), .shape([(0.12, 0.3), (0.24, 0.3), (0.5, 1), (0.38, 1)]))
            c.restoreGState()
            for (x, y, r) in [(0.98, 0.95, 0.13), (0.03, 0.82, 0.09)] as [(CGFloat, CGFloat, CGFloat)] { c.outlined(white, .star(x, y, r, inner: 0.4), width: 0.025) }
            for (x, gem) in [(0.17, 0xFF4D4D), (0.5, 0x2F8CFF), (0.83, 0x3DDC6B)] as [(CGFloat, UInt32)] { c.outlined(.hex(gem), .oval(x, 0.255, 0.032, 0.032), width: 0.014) }
        },
    ]
}

// MARK: - Faces

extension Face {
    static let all: [Face] = [
        Face(id: "happy", name: "Happy", price: 0),
        Face(id: "cyclops", name: "One Eye", price: 8, eyes: [CartArt.Eye(x: 0.62, y: 0.65, radius: 0.2)], mouth: { c, mouth in
            if mouth == .wow { return CartArt.plainMouth(c, mouth) }
            c.stroke(ink, 0.045, .curve((0.5, 0.43), (0.62, 0.33), (0.74, 0.43)))
        }),
        Face(id: "silly", name: "Silly", price: 10, eyes: [CartArt.Eye(x: 0.46, y: 0.64, radius: 0.165), CartArt.Eye(x: 0.79, y: 0.66, radius: 0.105)], mouth: { c, _ in
            c.outlined(.hex(0xFF7A9C), .box(0.62, 0.3, 0.12, 0.16, 0.06), width: 0.025)
            c.stroke(ink, 0.045, .curve((0.48, 0.47), (0.62, 0.4), (0.78, 0.5)))
        }),
        Face(id: "teeth", name: "Chompy", price: 12, mouth: { c, mouth in
            let low: CGFloat = mouth == .wow ? 0.33 : 0.38
            c.fill(ink, .box(0.44, low, 0.36, 0.49 - low, 0.03))
            for i in 0..<4 {
                let x = 0.46 + CGFloat(i) * 0.082
                c.fill(white, .shape([(x, 0.48), (x + 0.075, 0.48), (x + 0.0375, 0.41)]))
            }
        }, over: { c in
            c.stroke(ink, 0.05, .shape([(0.34, 0.82), (0.56, 0.74)], closed: false))
            c.stroke(ink, 0.05, .shape([(0.9, 0.82), (0.68, 0.74)], closed: false))
        }),
        Face(id: "moustache", name: "Whiskers", price: 15, mouth: { c, mouth in
            if mouth == .wow { c.fill(ink, .oval(0.62, 0.39, 0.05, 0.045)) }
        }, over: { c in
            let half = CGMutablePath()
            half.move(to: CGPoint(x: 0.62, y: 0.52))
            half.addCurve(to: CGPoint(x: 0.93, y: 0.52), control1: CGPoint(x: 0.72, y: 0.56), control2: CGPoint(x: 0.82, y: 0.4))
            half.addCurve(to: CGPoint(x: 0.62, y: 0.46), control1: CGPoint(x: 0.88, y: 0.34), control2: CGPoint(x: 0.68, y: 0.38))
            half.closeSubpath()
            c.fill(.hex(0x5A3420), half)
            c.saveGState()
            c.translateBy(x: 1.24, y: 0)
            c.scaleBy(x: -1, y: 1)
            c.fill(.hex(0x5A3420), half)
            c.restoreGState()
        }),
        Face(id: "shades", name: "Cool", price: 18, mouth: { c, mouth in
            if mouth == .wow { return CartArt.plainMouth(c, mouth) }
            c.stroke(ink, 0.045, .curve((0.52, 0.42), (0.68, 0.38), (0.76, 0.48)))
        }, over: { c in
            c.stroke(ink, 0.05, .shape([(0.08, 0.7), (0.95, 0.7)], closed: false))
            for x in [0.31, 0.64] as [CGFloat] {
                c.outlined(.hex(0x1E1B3A), .box(x, 0.52, 0.29, 0.21, 0.08), width: 0.025)
                c.stroke(.hex(0x7FD8FF), 0.035, .shape([(x + 0.07, 0.6), (x + 0.14, 0.68)], closed: false))
            }
        }),
    ]
}

// MARK: - Hats

extension Hat {
    static let all: [Hat] = [
        Hat(id: "none", name: "No hat", price: 0) { _ in },
        Hat(id: "party", name: "Party", price: 8) { c in
            c.outlined(.hex(0xFF5FB0), .shape([(0.28, 0.92), (0.5, 1.44), (0.72, 0.92)]), width: 0.04)
            for (x, y, color) in [(0.42, 1.0, 0xFFE14D), (0.58, 1.02, 0x5FE0FF), (0.5, 1.18, 0xFFE14D)] as [(CGFloat, CGFloat, UInt32)] { c.fill(.hex(color), .oval(x, y, 0.04, 0.04)) }
            c.outlined(.hex(0xFFE14D), .oval(0.5, 1.46, 0.07, 0.07), width: 0.03)
        },
        Hat(id: "propeller", name: "Whirly", price: 12) { c in
            c.outlined(.hex(0x2F8CFF), .arch(0.24, 0.92, 0.52, 0.28), width: 0.04)
            c.fill(.hex(0xFFD21F), .arch(0.4, 0.92, 0.2, 0.28))
            c.stroke(ink, 0.05, .shape([(0.5, 1.2), (0.5, 1.32)], closed: false))
            c.outlined(.hex(0xFF4D4D), .oval(0.31, 1.34, 0.18, 0.05), width: 0.03)
            c.outlined(.hex(0x3DDC6B), .oval(0.69, 1.34, 0.18, 0.05), width: 0.03)
            c.fill(ink, .oval(0.5, 1.34, 0.045, 0.045))
        },
        Hat(id: "cowboy", name: "Cowboy", price: 15) { c in
            let brim = CGMutablePath()
            brim.move(to: CGPoint(x: -0.06, y: 1.08))
            brim.addQuadCurve(to: CGPoint(x: 1.06, y: 1.08), control: CGPoint(x: 0.5, y: 0.78))
            brim.addQuadCurve(to: CGPoint(x: -0.06, y: 1.08), control: CGPoint(x: 0.5, y: 0.98))
            c.outlined(.hex(0xB9773F), .shape([(0.24, 0.96), (0.3, 1.34), (0.42, 1.38), (0.5, 1.32), (0.58, 1.38), (0.7, 1.34), (0.76, 0.96)]), width: 0.04)
            c.fill(.hex(0xFF4D4D), .shape([(0.25, 1.0), (0.265, 1.09), (0.735, 1.09), (0.75, 1.0)]))
            c.outlined(.hex(0xD08E50), brim, width: 0.04)
        },
        Hat(id: "pirate", name: "Pirate", price: 20) { c in
            let hat = CGMutablePath()
            hat.move(to: CGPoint(x: 0, y: 0.98))
            hat.addQuadCurve(to: CGPoint(x: 0.5, y: 1.42), control: CGPoint(x: 0.14, y: 1.36))
            hat.addQuadCurve(to: CGPoint(x: 1, y: 0.98), control: CGPoint(x: 0.86, y: 1.36))
            hat.addQuadCurve(to: CGPoint(x: 0, y: 0.98), control: CGPoint(x: 0.5, y: 0.86))
            c.outlined(.hex(0x3A3358), hat, line: .hex(0xFFD21F), width: 0.035)
            for (a, b) in [((0.36, 1.0), (0.64, 1.1)), ((0.36, 1.1), (0.64, 1.0))] as [((CGFloat, CGFloat), (CGFloat, CGFloat))] { c.stroke(white, 0.035, .shape([a, b], closed: false)) }
            c.fill(white, .oval(0.5, 1.2, 0.095, 0.085))
            c.fill(white, .box(0.45, 1.09, 0.1, 0.07, 0.02))
            for x in [0.465, 0.535] as [CGFloat] { c.fill(ink, .oval(x, 1.2, 0.024, 0.028)) }
        },
        Hat(id: "wizard", name: "Wizard", price: 25) { c in
            c.outlined(.hex(0x5B3FD6), .shape([(0.2, 0.96), (0.4, 1.42), (0.26, 1.68), (0.6, 1.46), (0.8, 0.96)]), width: 0.04)
            c.outlined(.hex(0x7A5CF0), .oval(0.5, 0.96, 0.5, 0.075), width: 0.04)
            for (x, y, r) in [(0.42, 1.12, 0.07), (0.62, 1.2, 0.055), (0.48, 1.36, 0.05)] as [(CGFloat, CGFloat, CGFloat)] { c.fill(.hex(0xFFE14D), .star(x, y, r)) }
        },
        Hat(id: "crown", name: "Crown", price: 40) { c in
            c.outlined(.hex(0xFFC928), .shape([(0.2, 0.92), (0.14, 1.32), (0.34, 1.14), (0.5, 1.4), (0.66, 1.14), (0.86, 1.32), (0.8, 0.92)]), width: 0.04)
            c.fill(.hex(0xFFF0A0), .box(0.2, 0.94, 0.6, 0.05))
            for (x, y, gem) in [(0.14, 1.33, 0x2F8CFF), (0.5, 1.41, 0xFF4D4D), (0.86, 1.33, 0x2F8CFF), (0.5, 1.07, 0x3DDC6B), (0.33, 1.05, 0xFF4D4D), (0.67, 1.05, 0xFF4D4D)] as [(CGFloat, CGFloat, UInt32)] {
                c.outlined(.hex(gem), .oval(x, y, 0.042, 0.042), width: 0.018)
            }
        },
    ]
}

private extension CGPath {
    /// A dome: flat along the bottom, round on top.
    static func arch(_ x: CGFloat, _ y: CGFloat, _ width: CGFloat, _ height: CGFloat) -> CGPath {
        let path = CGMutablePath()
        path.move(to: CGPoint(x: x, y: y))
        path.addCurve(to: CGPoint(x: x + width, y: y), control1: CGPoint(x: x, y: y + height * 1.33), control2: CGPoint(x: x + width, y: y + height * 1.33))
        path.closeSubpath()
        return path
    }
}

// MARK: - Trails

extension Trail {
    static let all: [Trail] = [
        Trail(id: "none", name: "No trail", price: 0, pictures: []),
        Trail(id: "bubbles", name: "Bubbles", price: 10, pictures: [{ c in
            c.fill(.hex(0xBFEFFF, 0.55), .oval(0.5, 0.5, 0.42, 0.42))
            c.stroke(.hex(0xFFFFFF, 0.95), 0.07, .oval(0.5, 0.5, 0.42, 0.42))
            c.fill(white, .oval(0.36, 0.66, 0.09, 0.07))
        }], size: 0.32, every: 0.09, rise: 0.9),
        Trail(id: "hearts", name: "Hearts", price: 12, pictures: [0xFF4D7A, 0xFF9AC4].map { color in
            { c in c.outlined(.hex(color), .heart(0.5, 0.48, 0.34), line: white, width: 0.05) }
        }, every: 0.09, rise: 0.6),
        Trail(id: "stars", name: "Stars", price: 15, pictures: [0xFFD21F, 0xFFFFFF, 0x7FE0FF].map { color in
            { c in c.outlined(.hex(color), .star(0.5, 0.48, 0.4), line: .hex(0xE08A00, 0.6), width: 0.03) }
        }),
        Trail(id: "fire", name: "Fire", price: 20, pictures: ([0xFF4D1F, 0xFF9A1F, 0xFFE14D] as [UInt32]).map { color in
            { c in
                let flame = CGMutablePath()
                flame.move(to: CGPoint(x: 0.5, y: 0.98))
                flame.addCurve(to: CGPoint(x: 0.5, y: 0.05), control1: CGPoint(x: 1.05, y: 0.45), control2: CGPoint(x: 0.95, y: 0.05))
                flame.addCurve(to: CGPoint(x: 0.5, y: 0.98), control1: CGPoint(x: 0.05, y: 0.05), control2: CGPoint(x: -0.05, y: 0.45))
                c.fill(.hex(color, 0.92), flame)
            }
        }, size: 0.42, every: 0.035, scatter: 0.2, rise: 0.4),
        // Tall strips that sit edge to edge, so they join into one ribbon.
        Trail(id: "rainbow", name: "Rainbow", price: 25, pictures: [{ c in
            for (i, color) in ([0x8A4DFF, 0x2F8CFF, 0x3DDC6B, 0xFFE14D, 0xFF9A1F, 0xFF4D4D] as [UInt32]).enumerated() {
                c.fill(.hex(color), .box(0, CGFloat(i) / 6, 1, 1.0 / 6 + 0.01))
            }
        }], size: 0.62, every: 0.03, scatter: 0, rise: 0),
    ]
}
