import CoreGraphics

extension CGColor {
    static func hex(_ value: UInt32, _ alpha: CGFloat = 1) -> CGColor {
        CGColor(srgbRed: CGFloat(value >> 16 & 255) / 255, green: CGFloat(value >> 8 & 255) / 255,
                blue: CGFloat(value & 255) / 255, alpha: alpha)
    }
}

/// Colours for one look. Themes never change how anything behaves.
struct Theme {
    let id: ThemeID
    let name: String
    let skyTop, skyBottom: CGColor
    let far, near: CGColor
    let block, blockShade, blockTop, rail: CGColor
    /// Grid lines, and the ring around each tile, have to show up against the sky.
    let grid: CGColor

    static func of(_ id: ThemeID) -> Theme {
        switch id {
        case .park:
            return Theme(id: id, name: "Day Park", skyTop: .hex(0x4DB5F5), skyBottom: .hex(0xD6F3FF),
                         far: .hex(0x8CCBE8), near: .hex(0x7CCB72),
                         block: .hex(0xB9774A), blockShade: .hex(0x9A5E38), blockTop: .hex(0x4FB548), rail: .hex(0xF4F6FA),
                         grid: .hex(0x0B3A5C, 0.16))
        case .space:
            return Theme(id: id, name: "Space", skyTop: .hex(0x120F33), skyBottom: .hex(0x4B3B8F),
                         far: .hex(0x3A2F78), near: .hex(0x5A4AA3),
                         block: .hex(0x8E8BB8), blockShade: .hex(0x726FA0), blockTop: .hex(0xC9C6EC), rail: .hex(0xFFD35A),
                         grid: .hex(0xFFFFFF, 0.14))
        case .neon:
            return Theme(id: id, name: "Neon", skyTop: .hex(0x0B0820), skyBottom: .hex(0x3B0F55),
                         far: .hex(0x24104A), near: .hex(0x170A33),
                         block: .hex(0x1C1747), blockShade: .hex(0x2FE6F2), blockTop: .hex(0xFF4FC3), rail: .hex(0x2FE6F2),
                         grid: .hex(0x2FE6F2, 0.2))
        case .jungle:
            return Theme(id: id, name: "Jungle", skyTop: .hex(0x1E8F86), skyBottom: .hex(0xE4F2A8),
                         far: .hex(0x5DB48A), near: .hex(0x2F8457),
                         block: .hex(0x7D8A78), blockShade: .hex(0x65725F), blockTop: .hex(0x8BD03E), rail: .hex(0xF2C173),
                         grid: .hex(0x06332A, 0.18))
        }
    }
}
