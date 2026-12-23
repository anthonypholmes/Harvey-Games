import SwiftUI

extension Color {
    static let ink = Color(cgColor: CartArt.ink)
    static let go = Color(cgColor: .hex(0x21B455))
    static let build = Color(cgColor: .hex(0x1277E8))
    static let panel = Color(cgColor: .hex(0xFFFFFF, 0.94))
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
    let onHold: (Bool) -> Void
    @State private var held = false

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: 30, weight: .black))
            .foregroundStyle(.white)
            .frame(width: 58, height: 92)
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
