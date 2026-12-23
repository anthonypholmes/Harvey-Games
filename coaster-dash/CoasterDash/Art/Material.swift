import CoreGraphics

/// How a block is drawn: its face, its topping and the rail along the top.
struct Look {
    let top, rail: CGColor
    /// A bumpy lower edge to the topping, like grass or snow.
    var tufty = false
    /// The face of the block, in a 0...1 square. Neighbours sit edge to edge.
    let draw: (CGContext) -> Void
}

/// What blocks and ramps can be made of. Only for looks: they all ride the same.
///
/// To add one, add an entry to the end of the list with a new number. The numbers are what gets saved,
/// so never change or reuse one.
struct Material {
    let id: Int
    let name: String
    let top: UInt32
    var tufty = false
    let draw: (CGContext) -> Void

    static let all: [Material] = [
        plain(1, "Red", 0xFF4D4D), plain(2, "Orange", 0xFF9A1F), plain(3, "Yellow", 0xFFD93B), plain(4, "Green", 0x3DC45A),
        plain(5, "Blue", 0x2F8CFF), plain(6, "Purple", 0x9A55F0), plain(7, "Pink", 0xFF7AB8), plain(8, "White", 0xF1F3FA),
        plain(9, "Black", 0x3B3A4D),
        Material(id: 10, name: "Grass", top: 0x4FB548, tufty: true) { c in
            face(c, 0xB9774A)
            dots(c, 0x9A5E38, [(0.2, 0.3, 0.07), (0.62, 0.52, 0.09), (0.82, 0.18, 0.06), (0.4, 0.1, 0.05)])
        },
        Material(id: 11, name: "Stone", top: 0xA9B0BF) { c in
            face(c, 0x8C93A6)
            dots(c, 0x757C90, [(0.25, 0.7, 0.12), (0.7, 0.42, 0.15), (0.24, 0.2, 0.09)])
            dots(c, 0xA3AABC, [(0.55, 0.78, 0.06), (0.45, 0.3, 0.05), (0.86, 0.14, 0.05)])
        },
        Material(id: 12, name: "Brick", top: 0xC9CED9) { c in
            face(c, 0xE9D3C4)
            for (row, shift) in [(0, 0), (1, 0.25), (2, 0), (3, 0.25)] as [(CGFloat, CGFloat)] {
                for x in [-0.5, 0, 0.5, 1] as [CGFloat] { c.fill(.hex(0xC8553D), .box(x + shift + 0.02, row * 0.25 + 0.02, 0.46, 0.21)) }
            }
        },
        Material(id: 13, name: "Wood", top: 0xD9A05B) { c in
            face(c, 0xB97A3E)
            for y in [0.25, 0.5, 0.75] as [CGFloat] { c.fill(.hex(0x8C5626), .box(0, y - 0.015, 1, 0.03)) }
            for (x, y) in [(0.1, 0.12), (0.1, 0.62), (0.9, 0.37), (0.9, 0.87)] as [(CGFloat, CGFloat)] { c.fill(.hex(0x6E411B), .oval(x, y, 0.03, 0.03)) }
            c.stroke(.hex(0x9C632F), 0.02, .shape([(0.3, 0.1), (0.75, 0.1)], closed: false))
            c.stroke(.hex(0x9C632F), 0.02, .shape([(0.25, 0.64), (0.6, 0.64)], closed: false))
        },
        Material(id: 14, name: "Sand", top: 0xFFE6A3) { c in
            face(c, 0xF2CD7E)
            dots(c, 0xDBB05D, [(0.2, 0.6, 0.03), (0.5, 0.35, 0.035), (0.8, 0.65, 0.03), (0.3, 0.15, 0.03), (0.75, 0.2, 0.035), (0.55, 0.82, 0.025)])
        },
        Material(id: 15, name: "Snow", top: 0xFFFFFF, tufty: true) { c in
            face(c, 0xBFD9F2)
            dots(c, 0xE6F2FF, [(0.25, 0.45, 0.08), (0.7, 0.3, 0.1), (0.4, 0.14, 0.06)])
        },
        Material(id: 16, name: "Ice", top: 0xDDF8FF) { c in
            face(c, 0x86DBF5)
            for (x, y, l) in [(0.15, 0.2, 0.35), (0.3, 0.15, 0.2), (0.6, 0.4, 0.28)] as [(CGFloat, CGFloat, CGFloat)] {
                c.stroke(.hex(0xE3FAFF), 0.05, .shape([(x, y), (x + l, y + l)], closed: false))
            }
        },
        Material(id: 17, name: "Glass", top: 0xE8FBFF) { c in
            c.fill(.hex(0xBFEFFF, 0.35), .box(0, 0, 1, 1))
            c.stroke(.hex(0xFFFFFF, 0.85), 0.04, .box(0.05, 0.05, 0.9, 0.9, 0.05))
            c.stroke(.hex(0xFFFFFF, 0.7), 0.05, .shape([(0.2, 0.3), (0.5, 0.6)], closed: false))
        },
        Material(id: 18, name: "Gold", top: 0xFFF0A0) { c in
            face(c, 0xFFC928)
            c.fill(.hex(0xE09A00), .box(0, 0, 1, 0.08))
            c.fill(.hex(0xE09A00), .box(0.92, 0, 0.08, 1))
            c.fill(.hex(0xFFE88A), .shape([(0.1, 0.15), (0.3, 0.15), (0.7, 0.85), (0.5, 0.85)]))
        },
        Material(id: 19, name: "Candy", top: 0xFFFFFF, tufty: true) { c in
            face(c, 0xFFFFFF)
            c.saveGState()
            c.clip(to: CGRect(x: 0, y: 0, width: 1, height: 1))
            for i in -1..<2 {
                let x = CGFloat(i)
                c.fill(.hex(0xFF5F8F), .shape([(x, 0), (x + 0.5, 0), (x + 1.5, 1), (x + 1, 1)]))
            }
            c.restoreGState()
        },
        Material(id: 20, name: "Choc", top: 0x9A6240) { c in
            face(c, 0x5E3823)
            for x in [0.05, 0.53] as [CGFloat] {
                for y in [0.05, 0.53] as [CGFloat] {
                    c.fill(.hex(0x7A4B2E), .box(x, y, 0.42, 0.42, 0.05))
                    c.fill(.hex(0x93603D), .box(x + 0.05, y + 0.33, 0.32, 0.04, 0.02))
                }
            }
        },
        Material(id: 21, name: "Robot", top: 0x5FE0FF) { c in
            face(c, 0x5A6680)
            c.fill(.hex(0x6E7B98), .box(0.06, 0.06, 0.88, 0.88, 0.06))
            for x in [0.15, 0.85] as [CGFloat] { for y in [0.15, 0.85] as [CGFloat] { c.fill(.hex(0xC4CDE0), .oval(x, y, 0.045, 0.045)) } }
            c.fill(.hex(0x2B3247), .box(0.28, 0.36, 0.44, 0.22, 0.04))
            for (i, color) in ([0xFF4D4D, 0xFFE14D, 0x3DDC6B] as [UInt32]).enumerated() { c.fill(.hex(color), .oval(0.37 + CGFloat(i) * 0.13, 0.47, 0.04, 0.04)) }
        },
        Material(id: 22, name: "Glow", top: 0xFF4FC3) { c in
            face(c, 0x1C1747)
            c.stroke(.hex(0x2FE6F2, 0.3), 0.1, .box(0.1, 0.1, 0.8, 0.8, 0.1))
            c.stroke(.hex(0x2FE6F2), 0.04, .box(0.1, 0.1, 0.8, 0.8, 0.1))
        },
    ]

    private static let byID = Dictionary(uniqueKeysWithValues: all.map { ($0.id, $0) })

    /// Number 0, or one this version doesn't know, is whatever the theme's ground is made of.
    static func look(_ id: Int, _ theme: Theme) -> Look {
        guard let material = byID[id] else { return theme.look }
        return Look(top: .hex(material.top), rail: theme.rail, tufty: material.tufty, draw: material.draw)
    }

    /// For the little track pictures.
    static func color(_ id: Int, _ theme: Theme) -> CGColor {
        byID[id].map { .hex($0.top) } ?? theme.blockTop
    }

    private static func plain(_ id: Int, _ name: String, _ color: UInt32) -> Material {
        Material(id: id, name: name, top: color) { c in
            face(c, color)
            c.fill(.hex(0x000000, 0.14), .box(0, 0, 1, 0.09))
            c.fill(.hex(0x000000, 0.14), .box(0.91, 0, 0.09, 1))
            c.fill(.hex(0xFFFFFF, 0.3), .box(0, 0.09, 0.07, 0.91))
        }
    }

    private static func face(_ c: CGContext, _ color: UInt32) { c.fill(.hex(color), .box(0, 0, 1, 1)) }

    private static func dots(_ c: CGContext, _ color: UInt32, _ places: [(CGFloat, CGFloat, CGFloat)]) {
        for (x, y, r) in places { c.fill(.hex(color), .oval(x, y, r * 1.2, r)) }
    }
}

extension Theme {
    /// The theme's own ground.
    var look: Look {
        Look(top: blockTop, rail: rail, tufty: id == .park || id == .jungle) { c in
            c.fill(block, .box(0, 0, 1, 1))
            switch id {
            case .park:
                for (x, y, r) in [(0.2, 0.3, 0.06), (0.62, 0.52, 0.08), (0.82, 0.18, 0.05), (0.4, 0.1, 0.04)] as [(CGFloat, CGFloat, CGFloat)] {
                    c.fill(blockShade, .oval(x, y, r * 1.3, r))
                }
            case .space:
                for (x, y, r) in [(0.28, 0.34, 0.13), (0.72, 0.6, 0.09), (0.76, 0.16, 0.07)] as [(CGFloat, CGFloat, CGFloat)] {
                    c.fill(blockShade, .oval(x, y, r, r * 0.8))
                }
            case .neon:
                c.stroke(blockShade.copy(alpha: 0.25)!, 0.09, .box(0.08, 0.08, 0.84, 0.84, 0.1))
                c.stroke(blockShade.copy(alpha: 0.9)!, 0.03, .box(0.08, 0.08, 0.84, 0.84, 0.1))
            case .jungle:
                c.stroke(blockShade, 0.04, .shape([(0, 0.5), (1, 0.5)], closed: false))
                c.stroke(blockShade, 0.04, .shape([(0.35, 0.5), (0.35, 0)], closed: false))
                c.stroke(blockShade, 0.04, .shape([(0.7, 0.5), (0.7, 1)], closed: false))
            }
        }
    }
}
