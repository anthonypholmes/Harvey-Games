import SwiftUI

extension Color {
    static let ink = Color(cgColor: CartArt.ink)
    static let go = Color(cgColor: .hex(0x21B455))
    static let build = Color(cgColor: .hex(0x1277E8))
    static let starGold = Color(cgColor: .hex(0xC27C00))
    static let panel = Color(cgColor: .hex(0xFFFFFF, 0.94))
}

extension View {
    /// Keeps the system's edge swipes out of the way of a busy thumb, where iPadOS can (16 and newer).
    @ViewBuilder func guardsScreenEdges() -> some View {
        if #available(iOS 16, *) { persistentSystemOverlays(.hidden).defersSystemGestures(on: .all) } else { self }
    }
}

extension Font {
    static func chunky(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy, design: .rounded) }
}

/// A big button with a solid edge underneath that squashes flat when pressed.
struct ChunkyStyle: ButtonStyle {
    var color = Color.panel
    var text = Color.ink

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: 18, style: .continuous)
        configuration.label
            .foregroundStyle(text)
            .background(shape.fill(color))
            .background(shape.fill(Color.ink).offset(y: configuration.isPressed ? 0 : 5))
            .overlay(shape.stroke(Color.ink, lineWidth: 3))
            .offset(y: configuration.isPressed ? 4 : 0)
            .contentShape(shape)
    }
}

/// Scrolls along the track for as long as it is held.
struct ScrollArrow: View {
    let symbol: String
    let label: String
    var size = CGSize(width: 58, height: 92)
    let onHold: (Bool) -> Void
    @State private var held = false

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size.height / 3 + 2, weight: .black))
            .foregroundStyle(.white)
            .frame(width: size.width, height: size.height)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(held ? Color.ink : Color.build))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.ink, lineWidth: 3))
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { _ in if !held { held = true; onHold(true) } }
                .onEnded { _ in release() })
            .onDisappear(perform: release)
            .accessibilityLabel(label)
            .accessibilityAddTraits(.isButton)
    }

    private func release() {
        held = false
        onHold(false)
    }
}
